/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { CodeForgeAuthManager } from '../core/code-forge-auth';
import type { CodeForgeProvider } from '../core/code-forge-provider';
import type { CodeForgeProviderFactory } from '../core/code-forge-provider-factory';
import { CodeForgeRegistry } from '../core/code-forge-registry';
import type { CodeForgeService } from '../core/code-forge-service';
import { isSquashInProgress } from '../core/commands/squash-revision';
import { CommentsManager } from '../core/comments-manager';
import { GerritProvider } from '../core/gerrit-provider';
import { GitHubProvider } from '../core/github-provider';
import { GitLabProvider } from '../core/gitlab-provider';
import { JjContextKey } from '../core/jj-context-keys';
import { JjEditFsService } from '../core/jj-edit-fs-service';
import { JjMergeService } from '../core/jj-merge-service';
import { JjProcessTracker } from '../core/jj-process-tracker';
import type { JjRepository } from '../core/jj-repository';
import { JjRepositoryManager } from '../core/jj-repository-manager';
import { JjViewFsService } from '../core/jj-view-fs-service';
import { configureL10n, t } from '../core/l10n';
import { pathJoin } from '../core/path-utils';
import type { ScmModel } from '../core/scm-model';
import { findRepositoryForSquashMsgUri, getSquashStorageDir } from '../core/squash-storage';
import { resolveJjBinary } from '../utils/binary-utils';
import { toError } from '../utils/error-utils';
import { type LoggerChannel, OutputChannel } from '../utils/output-channel';
import { checkGitColocation } from './git-colocation';
import { VsCodeBlameProvider } from './providers/vscode-blame-provider';
import { VsCodeCommentsProvider } from './providers/vscode-comments-provider';
import { VsCodeCommitDetailsEditorProvider } from './providers/vscode-commit-details-editor-provider';
import { VsCodeEditFsProvider } from './providers/vscode-edit-fs-provider';
import { VsCodeLogWebviewProvider } from './providers/vscode-log-webview-provider';
import { VsCodeMergeContentProvider } from './providers/vscode-merge-provider';
import { VsCodeProcessMonitorProvider } from './providers/vscode-process-monitor-provider';
import { VsCodeScmProvider } from './providers/vscode-scm-provider';
import { VsCodeViewFsProvider } from './providers/vscode-view-fs-provider';
import { registerVSCodeCommands } from './register-commands';
import { registerProcessMonitorCommands } from './register-process-monitor-commands';
import { ScmWorkspacePicker } from './scm-workspace-picker';
import { VsCodeCommitDetailsTabLimiter } from './vscode-commit-details-tab-limiter';
import { VsCodeHostEnvironment, VsCodeHostNavigation } from './vscode-host-environment';
import { prewarmWebviewCssCache } from './vscode-webview-html';

export interface Api {
    repositoryManager: JjRepositoryManager;
    scmProviders: Map<string, VsCodeScmProvider>;
    commentsManager: CommentsManager;
    commentsProvider: VsCodeCommentsProvider;
    registerCodeForgeProvider(factory: CodeForgeProviderFactory): vscode.Disposable;
    resetState(): Promise<void>;
}

export async function activate(context: vscode.ExtensionContext): Promise<Api> {
    configureL10n({
        locale: vscode.env.language ?? 'en',
        bundle: vscode.l10n.bundle,
        translator: (message, args) => vscode.l10n.t(message, ...args),
        translatorWithComment: (message, comment, args) =>
            vscode.l10n.t({ message, comment: [comment], args: [...args] }),
    });

    const folders = vscode.workspace.workspaceFolders || [];
    const workspaceRoot = folders.length > 0 ? folders[0].uri.fsPath : '';
    const realOutputChannel = vscode.window.createOutputChannel('JJ View', { log: true });
    const outputChannel = new OutputChannel(realOutputChannel);
    context.subscriptions.push(realOutputChannel);

    const hostEnvironment = new VsCodeHostEnvironment({ context, logger: outputChannel });
    context.subscriptions.push(hostEnvironment);

    prewarmWebviewCssCache(context.extensionUri);

    // Get preferred binary path configuration
    const preferredPath = hostEnvironment.config.get<string>('binaryPath');
    let resolvedBinaryPath: string | undefined;
    try {
        resolvedBinaryPath = await resolveJjBinary(preferredPath, workspaceRoot);
    } catch {
        // Ignore initial error, updateBinaryPath() below will show notification
    }

    // Configure configurations update listener
    const updateBinaryPath = async () => {
        const preferredPath = hostEnvironment.config.get<string>('binaryPath');

        let resolvedPath: string | undefined;
        let errorMessage: string | undefined;

        try {
            resolvedPath = await resolveJjBinary(preferredPath, workspaceRoot);
            if (!resolvedPath) {
                errorMessage = t(
                    "Could not find 'jj' binary. Please ensure 'jj' is installed and in your PATH, or configure its path manually.",
                );
            }
        } catch (e: unknown) {
            errorMessage = t("Invalid 'jj' binary configuration: {0}", toError(e).message);
        }

        if (resolvedPath) {
            repositoryManager.setBinaryPath(resolvedPath);
            outputChannel.info(`[Extension] Using jj binary at: ${resolvedPath}`);
        } else if (errorMessage) {
            showBinaryError(errorMessage);
        }
    };

    const showBinaryError = (message: string) => {
        const configureAction = t('Configure Path');
        hostEnvironment.ui.showErrorMessage(message, configureAction).then((selection) => {
            if (selection === configureAction) {
                hostEnvironment.nav.openSettings('jj-view.binaryPath');
            }
        });
    };

    const setOpenDiffOnClickContext = () => {
        const value = hostEnvironment.config.get<boolean>('openDiffOnClick', true);
        hostEnvironment.commands.setContextKey(JjContextKey.OpenDiffOnClick, value);
    };
    setOpenDiffOnClickContext();

    const codeForgeRegistry = new CodeForgeRegistry();
    context.subscriptions.push(codeForgeRegistry);
    const authManager = new CodeForgeAuthManager(hostEnvironment, outputChannel);
    context.subscriptions.push(authManager);

    context.subscriptions.push(
        codeForgeRegistry.register({
            id: 'github',
            create: (outputChannel, host) => new GitHubProvider(authManager, outputChannel, host),
        }),
    );
    context.subscriptions.push(
        codeForgeRegistry.register({
            id: 'gitlab',
            create: (outputChannel, host) => new GitLabProvider(authManager, outputChannel, host),
        }),
    );
    context.subscriptions.push(
        codeForgeRegistry.register({
            id: 'gerrit',
            create: (outputChannel, host) => new GerritProvider(outputChannel, host),
        }),
    );

    const processTracker = new JjProcessTracker();
    context.subscriptions.push(processTracker);
    const processStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    processStatusBarItem.command = 'jj-view.showProcessMonitor';
    context.subscriptions.push(processStatusBarItem);

    const updateProcessStatusBar = () => {
        const showProcessMonitor = hostEnvironment.config.get<boolean>('showProcessMonitorPanel', false);
        const metrics = processTracker.getMetrics();
        if (showProcessMonitor && metrics.activeCount > 0) {
            processStatusBarItem.text = `$(sync~spin) ${t('JJ: {0} running', metrics.activeCount)}`;
            processStatusBarItem.tooltip = t(
                '{0} JJ process(es) running. Click to open Process Monitor.',
                metrics.activeCount,
            );
            processStatusBarItem.show();
        } else {
            processStatusBarItem.hide();
        }
    };

    context.subscriptions.push(processTracker.onDidChangeProcesses(updateProcessStatusBar));

    registerProcessMonitorCommands(context, processTracker);

    const repositoryManager = new JjRepositoryManager(
        codeForgeRegistry,
        outputChannel,
        hostEnvironment,
        resolvedBinaryPath,
        processTracker,
    );
    context.subscriptions.push(repositoryManager);
    context.subscriptions.push(new VsCodeBlameProvider(repositoryManager, context));

    // Listen to authentication successes from AuthManager and re-detect provider to trigger refresh
    context.subscriptions.push(
        authManager.onDidAuthenticate(() => {
            for (const repo of repositoryManager.repositories) {
                repo.codeForge
                    .detectActiveProvider(true)
                    .then((changed) => {
                        if (!changed) {
                            repo.codeForge.forceRefresh();
                        }
                    })
                    .catch((e: unknown) => {
                        outputChannel.error('Failed to refresh after authentication', toError(e));
                    });
            }
        }),
    );

    const commentsManager = new CommentsManager(repositoryManager, hostEnvironment);
    context.subscriptions.push(commentsManager);
    const commentsProvider = new VsCodeCommentsProvider(commentsManager);
    context.subscriptions.push(commentsProvider);

    if (hostEnvironment.config.onDidChangeConfiguration) {
        context.subscriptions.push(
            hostEnvironment.config.onDidChangeConfiguration(async (e) => {
                if (e.affectsConfiguration('jj-view.showProcessMonitorPanel')) {
                    updateProcessStatusBar();
                }
                if (e.affectsConfiguration('jj-view.binaryPath')) {
                    await updateBinaryPath();
                    await repositoryManager.scanForRepositories();
                }
                if (e.affectsConfiguration('jj-view.openDiffOnClick')) {
                    setOpenDiffOnClickContext();
                    await Promise.all(
                        Array.from(scmProviders.values()).map((scm) =>
                            scm.repo.refresh({ reason: 'openDiffOnClick config change' }),
                        ),
                    );
                }
                if (
                    e.affectsConfiguration('jj-view.autoRepositoryDetection') ||
                    e.affectsConfiguration('jj-view.scanRepositories') ||
                    e.affectsConfiguration('jj-view.ignoredRepositories')
                ) {
                    await repositoryManager.scanForRepositories();
                }
                if (
                    e.affectsConfiguration('jj-view.commit') ||
                    e.affectsConfiguration('jj-view.minChangeIdLength') ||
                    e.affectsConfiguration('jj-view.logTheme')
                ) {
                    await commitDetailsProvider.refresh({ clearCache: false });
                }
            }),
        );
    }

    // Track active provider changes to update context keys
    const updateContextKeys = (provider: CodeForgeProvider | undefined) => {
        hostEnvironment.commands.setContextKey('jj.codeForgeActive', !!provider);
        hostEnvironment.commands.setContextKey('jj.codeForgeProvider', provider?.id);
        hostEnvironment.commands.setContextKey(JjContextKey.CodeForgeUploadModel, provider?.uploadModel);
        const manageable = !!provider?.isAuthManageable;
        hostEnvironment.commands.setContextKey('jj.codeForgeAuthManageable', manageable);
        hostEnvironment.commands.setContextKey('jj.codeForgeTerm', provider?.changeTerm?.toLowerCase() || 'change');
    };
    updateContextKeys(undefined);
    hostEnvironment.commands.setContextKey(JjContextKey.HasRepository, repositoryManager.repositories.length > 0);

    context.subscriptions.push(
        vscode.commands.registerCommand('jj-view.manageAuth', async () => {
            const focused = repositoryManager.focusedRepository;
            const activeProvider = focused?.codeForge.activeProvider;
            if (!activeProvider) {
                vscode.window.showErrorMessage(t('No active code forge provider detected.'));
                return;
            }
            if (!activeProvider.isAuthManageable) {
                vscode.window.showInformationMessage(
                    t('Authentication management is not supported for {0}.', activeProvider.displayName),
                );
                return;
            }

            const providerId = activeProvider.authScopeId ?? activeProvider.id;
            const isSkipped = await authManager.isAuthSkipped(providerId);
            const items: (vscode.QuickPickItem & { execute(): Promise<void> })[] = [];

            if (!(await activeProvider.hasAuth?.())) {
                items.push({
                    label: isSkipped
                        ? `$(pass) ${t('Enable Authentication Prompts')}`
                        : `$(circle-slash) ${t('Disable Authentication Prompts')}`,
                    description: isSkipped
                        ? t('Currently disabled (skipped) for {0}', activeProvider.displayName)
                        : t('Currently enabled for {0}', activeProvider.displayName),
                    execute: async () => {
                        await authManager.setAuthSkipped(providerId, !isSkipped);
                        vscode.window.showInformationMessage(
                            !isSkipped
                                ? t('Authentication prompts for {0} have been disabled.', activeProvider.displayName)
                                : t('Authentication prompts for {0} have been enabled.', activeProvider.displayName),
                        );
                        const focused = repositoryManager.focusedRepository;
                        if (focused) {
                            focused.codeForge.forceRefresh();
                        }
                    },
                });
            }

            for (const item of (await activeProvider.getAuthManageItems?.()) ?? []) {
                items.push({
                    label: item.label,
                    description: item.description,
                    detail: item.detail,
                    execute: () => item.execute(),
                });
            }

            items.push({
                label: `$(refresh) ${t('Reset All Preferences')}`,
                description: t('Reset auth preferences for all code forge providers'),
                execute: async () => {
                    await authManager.resetAllChoices();
                    vscode.window.showInformationMessage(t('Authentication preferences have been reset.'));
                    const focused = repositoryManager.focusedRepository;
                    if (focused) {
                        focused.codeForge.forceRefresh();
                    }
                },
            });

            const choice = await vscode.window.showQuickPick(items, {
                placeHolder: t('Manage Authentication for {0}', activeProvider.displayName),
            });

            if (!choice) {
                return;
            }

            await choice.execute();
        }),
    );

    const viewFsService = new JjViewFsService(repositoryManager);
    const viewFileSystemProvider = new VsCodeViewFsProvider(viewFsService);

    const editFsService = new JjEditFsService(repositoryManager);
    const editFileSystemProvider = new VsCodeEditFsProvider(editFsService);

    // Register FileSystemProvider for read-only access to old file versions (for diffs)
    context.subscriptions.push(
        viewFileSystemProvider,
        vscode.workspace.registerFileSystemProvider('jj-view', viewFileSystemProvider, { isReadonly: true }),
    );

    // Register FileSystemProvider for editable access to mutable revision files
    context.subscriptions.push(
        editFileSystemProvider,
        vscode.workspace.registerFileSystemProvider('jj-edit', editFileSystemProvider),
    );

    // Register ContentProvider for virtual merge output documents
    const onDidChangeMergeEmitter = new vscode.EventEmitter<vscode.Uri>();
    const mergeProviders = new Map<string, VsCodeMergeContentProvider>();
    const getMergeProvider = (repo: JjRepository): VsCodeMergeContentProvider => {
        const repoKey = repo.rootUri.fsPath;
        let provider = mergeProviders.get(repoKey);
        if (!provider) {
            provider = new VsCodeMergeContentProvider(
                new JjMergeService(repo.jj),
                (uri) => repositoryManager.getRepositoryForUri(uri) === repo,
            );
            provider.onDidChange((uri) => onDidChangeMergeEmitter.fire(uri));
            mergeProviders.set(repoKey, provider);
        }
        return provider;
    };
    context.subscriptions.push(
        new vscode.Disposable(() => {
            for (const provider of mergeProviders.values()) {
                provider.dispose();
            }
            mergeProviders.clear();
        }),
    );
    context.subscriptions.push(
        onDidChangeMergeEmitter,
        vscode.workspace.registerTextDocumentContentProvider('jj-merge-output', {
            onDidChange: onDidChangeMergeEmitter.event,
            provideTextDocumentContent(uri) {
                const repo = repositoryManager.getRepositoryForUri(uri);
                if (!repo) {
                    throw new Error(t('Repository not found for URI: {0}', uri.toString()));
                }
                return getMergeProvider(repo).provideTextDocumentContent(uri);
            },
        }),
    );

    // Finalize squash when the SQUASH_MSG tab is closed
    context.subscriptions.push(
        vscode.window.tabGroups.onDidChangeTabs(async (e) => {
            for (const tab of e.closed) {
                if (!(tab.input instanceof vscode.TabInputText)) {
                    continue;
                }
                const matchedRepo = findRepositoryForSquashMsgUri(tab.input.uri, repositoryManager.repositories, {
                    tempDir: hostEnvironment.system.fs.tempDir,
                    platform: hostEnvironment.system.platform,
                });
                if (!matchedRepo) {
                    continue;
                }
                const storageDir = getSquashStorageDir(
                    matchedRepo.rootUri.fsPath,
                    matchedRepo.jj.system.fs.tempDir ?? hostEnvironment.system.fs.tempDir,
                );
                const metaPath = pathJoin([storageDir, 'SQUASH_META.json'], hostEnvironment.system.platform);

                try {
                    await fs.access(metaPath);
                    if (isSquashInProgress(matchedRepo.rootUri.fsPath, hostEnvironment.system.platform)) {
                        continue;
                    }

                    await vscode.commands.executeCommand('jj-view.completeSquashRevision', tab.input.uri);
                } catch {
                    // No pending squash, ignore
                }
            }
        }),
    );

    const scmProviders = new Map<string, VsCodeScmProvider>();
    const activeScmSubscriptions = new Map<string, vscode.Disposable>();
    const scmWorkspacePickers = new Map<string, ScmWorkspacePicker>();

    // Wire up edit provider refresh
    editFileSystemProvider.onDidWrite = (repo) => {
        viewFileSystemProvider.invalidateCache();
        const scm = Array.from(scmProviders.values()).find((provider) => provider.repo === repo);
        scm?.refresh();
    };

    const commitDetailsProvider = new VsCodeCommitDetailsEditorProvider(
        context.extensionUri,
        repositoryManager,
        context,
    );
    context.subscriptions.push(
        commitDetailsProvider,
        vscode.window.registerCustomEditorProvider(VsCodeCommitDetailsEditorProvider.viewType, commitDetailsProvider, {
            webviewOptions: {
                retainContextWhenHidden: true,
            },
        }),
        new VsCodeCommitDetailsTabLimiter(hostEnvironment.config, commitDetailsProvider, outputChannel),
    );

    // Get an initial repo for webview log startup
    const logWebviewProvider = new VsCodeLogWebviewProvider(
        context.extensionUri,
        undefined,
        (ids) => {
            const focused = repositoryManager.focusedRepository;
            if (focused) {
                const scm = scmProviders.get(focused.rootUri.fsPath);
                if (scm && scm.repo === repositoryManager.graphRepository) {
                    scm.handleSelectionChange(ids);
                }
            }
        },
        context,
        outputChannel,
        repositoryManager,
    );
    context.subscriptions.push(
        logWebviewProvider,
        vscode.window.registerWebviewViewProvider(VsCodeLogWebviewProvider.viewType, logWebviewProvider),
    );

    if (hostEnvironment.nav instanceof VsCodeHostNavigation) {
        hostEnvironment.nav.setHighlightDelegate((repoRoot, changeId) => {
            if (logWebviewProvider.repository?.rootUri.toString() === repoRoot.toString()) {
                logWebviewProvider.controller.setHighlightedCommit(changeId);
            }
        });
    }

    const processMonitorProvider = new VsCodeProcessMonitorProvider(context.extensionUri, processTracker, context);
    context.subscriptions.push(
        processMonitorProvider,
        vscode.window.registerWebviewViewProvider(VsCodeProcessMonitorProvider.viewType, processMonitorProvider),
    );

    context.subscriptions.push(
        commitDetailsProvider.onDidClosePanel((changeId) => {
            logWebviewProvider.controller.handlePanelClosed(changeId);
        }),
    );

    function mountScmWorkspace(
        owner: JjRepository,
        repo: JjRepository,
        model?: ScmModel,
        workspaceName?: string,
    ): VsCodeScmProvider {
        const key = owner.rootUri.fsPath;
        activeScmSubscriptions.get(key)?.dispose();
        const mergeProvider = getMergeProvider(repo);
        const repoPrefix = path.basename(repo.rootUri.fsPath);
        const repoOutputChannel = new OutputChannel(realOutputChannel, repoPrefix);
        const scmProvider = new VsCodeScmProvider(
            context,
            repo,
            repoOutputChannel,
            repositoryManager,
            viewFileSystemProvider,
            editFileSystemProvider,
            () => repositoryManager.focusedRepository?.rootUri.fsPath === owner.rootUri.fsPath,
            model,
            workspaceName ? `Jujutsu · ${path.basename(owner.rootUri.fsPath)} · ${workspaceName}` : undefined,
            workspaceName,
        );

        const decorationProvider = vscode.window.registerFileDecorationProvider(scmProvider.decorationProvider);
        const mergeRefreshSub = scmProvider.scmModel.onDidChangeSnapshot(async (snapshot) => {
            try {
                await mergeProvider.refresh(snapshot.conflictedPaths, repo.jj.workspaceRoot);
            } catch (error: unknown) {
                outputChannel.error('[Extension] Failed to refresh merge inputs', toError(error));
            }
        });
        if (model?.snapshot) {
            void mergeProvider
                .refresh(model.snapshot.conflictedPaths, repo.jj.workspaceRoot)
                .catch((error: unknown) => {
                    outputChannel.error('[Extension] Failed to refresh merge inputs', toError(error));
                });
        }
        const composite = vscode.Disposable.from(scmProvider, decorationProvider, mergeRefreshSub);
        scmProviders.set(key, scmProvider);
        activeScmSubscriptions.set(key, composite);
        return scmProvider;
    }

    // SCM selection is independent of graph focus and VS Code workspace folders.
    context.subscriptions.push(
        repositoryManager.onDidOpenRepository((repo) => {
            const scmProvider = mountScmWorkspace(repo, repo);
            const picker = new ScmWorkspacePicker(
                repo,
                repositoryManager,
                scmProvider,
                (selected, model, label) => mountScmWorkspace(repo, selected, model, label),
                outputChannel,
            );
            scmWorkspacePickers.set(repo.rootUri.fsPath, picker);
            context.subscriptions.push(
                repo.onDidStatusChange(() => {
                    commitDetailsProvider.refresh({ clearCache: false, repo }).catch((err) => {
                        outputChannel.error(
                            '[Extension] Failed to refresh commit details on status change',
                            toError(err),
                        );
                    });
                }),
            );
            void picker.restore();

            // Fire and forget: check if we should warn about git colocation
            checkGitColocation(repo.jj).catch((e) => {
                outputChannel.error(`[Extension] Colocation check failed for ${repo.rootUri.fsPath}`, toError(e));
            });
            hostEnvironment.commands.setContextKey(
                JjContextKey.HasRepository,
                repositoryManager.repositories.length > 0,
            );
        }),
        repositoryManager.onDidCloseRepository(async (repo) => {
            scmWorkspacePickers.get(repo.rootUri.fsPath)?.dispose();
            scmWorkspacePickers.delete(repo.rootUri.fsPath);
            const sub = activeScmSubscriptions.get(repo.rootUri.fsPath);
            if (sub) {
                sub.dispose();
                activeScmSubscriptions.delete(repo.rootUri.fsPath);
            }
            scmProviders.delete(repo.rootUri.fsPath);
            mergeProviders.get(repo.rootUri.fsPath)?.dispose();
            mergeProviders.delete(repo.rootUri.fsPath);
            if (
                !repositoryManager.repositories.some((other) =>
                    repositoryManager.isSamePath(other.storePath, repo.storePath),
                )
            ) {
                for (const workspace of await repositoryManager.releaseWorkspaceRepositories(repo)) {
                    mergeProviders.get(workspace.rootUri.fsPath)?.dispose();
                    mergeProviders.delete(workspace.rootUri.fsPath);
                }
            }
            hostEnvironment.commands.setContextKey(
                JjContextKey.HasRepository,
                repositoryManager.repositories.length > 0,
            );
        }),
    );

    let focusedRepoActiveProviderSub: vscode.Disposable | undefined;
    context.subscriptions.push(
        repositoryManager.onDidChangeFocusedRepository((repo) => {
            focusedRepoActiveProviderSub?.dispose();
            if (repo) {
                commitDetailsProvider.refresh({ clearCache: false, repo }).catch((err) => {
                    outputChannel.error('[Extension] Failed to refresh commit details for focused repo', toError(err));
                });
                const scm = scmProviders.get(repo.rootUri.fsPath);
                if (scm) {
                    hostEnvironment.commands.setContextKey(JjContextKey.ParentMutable, scm.parentMutable);
                    hostEnvironment.commands.setContextKey(JjContextKey.HasChild, scm.hasChild);
                }
                focusedRepoActiveProviderSub = repo.codeForge.onDidActiveProviderChange((provider) => {
                    updateContextKeys(provider);
                });
                // Reuse throttled active provider detection when focus changes
                repo.codeForge
                    .detectActiveProvider(false)
                    .then(() => {
                        if (repositoryManager.focusedRepository === repo) {
                            updateContextKeys(repo.codeForge.activeProvider);
                        }
                    })
                    .catch((err: unknown) => {
                        outputChannel.error(
                            '[Extension] Failed to detect active provider for focused repository',
                            toError(err),
                        );
                    });
            } else {
                focusedRepoActiveProviderSub = undefined;
                updateContextKeys(undefined);
                hostEnvironment.commands.setContextKey(JjContextKey.ParentMutable, false);
                hostEnvironment.commands.setContextKey(JjContextKey.HasChild, false);
            }
        }),
        {
            dispose: () => {
                for (const sub of activeScmSubscriptions.values()) {
                    sub.dispose();
                }
                activeScmSubscriptions.clear();
                for (const picker of scmWorkspacePickers.values()) {
                    picker.dispose();
                }
                scmWorkspacePickers.clear();
                scmProviders.clear();
                focusedRepoActiveProviderSub?.dispose();
            },
        },
    );

    registerVSCodeCommands({
        context,
        repositoryManager,
        scmProviders,
        outputChannel,
        commentsManager,
        logWebviewProvider,
        hostEnvironment,
        switchScmWorkspace: async (provider) => {
            const entry = Array.from(scmProviders.entries()).find(([, current]) => current === provider);
            if (entry) {
                await scmWorkspacePickers.get(entry[0])?.pick();
            }
        },
    });

    context.subscriptions.push(
        vscode.window.onDidEndTerminalShellExecution((event) => {
            const focused = repositoryManager.focusedRepository;
            if (focused) {
                const scm = scmProviders.get(focused.rootUri.fsPath);
                if (scm) {
                    handleTerminalExecution(event.execution.commandLine.value, focused.codeForge, outputChannel, scm);
                }
            }
        }),
    );

    // Load cached repositories immediately
    await repositoryManager.restoreCachedRepositories();

    // Trigger initial scan (non-blocking)
    if (!resolvedBinaryPath) {
        updateBinaryPath()
            .then(() => repositoryManager.scanForRepositories())
            .catch((err: unknown) => {
                outputChannel.error('[Extension] Initial repository scan failed', toError(err));
            });
    } else {
        repositoryManager.scanForRepositories().catch((err: unknown) => {
            outputChannel.error('[Extension] Initial repository scan failed', toError(err));
        });
    }

    return {
        repositoryManager,
        scmProviders,
        commentsManager,
        commentsProvider,
        registerCodeForgeProvider: (factory: CodeForgeProviderFactory) => codeForgeRegistry.register(factory),
        resetState: async () => {
            await authManager.resetAllChoices();
            await authManager.clearTrackedSecrets();
            try {
                await authManager.secrets.delete('gitlab_token');
                await authManager.secrets.delete('github_token');
            } catch {}
            for (const key of context.globalState?.keys?.() ?? []) {
                await context.globalState.update(key, undefined);
            }
            for (const key of context.workspaceState?.keys?.() ?? []) {
                await context.workspaceState.update(key, undefined);
            }
            await repositoryManager.clear();
        },
    };
}

/** Checks if a terminal command is a jj upload or push and triggers staggered code forge refreshes. */
export function handleTerminalExecution(
    commandLine: string,
    codeForgeService: CodeForgeService,
    outputChannel: LoggerChannel,
    scmProvider: VsCodeScmProvider,
): boolean {
    const cmd = commandLine.trim();
    if (cmd.startsWith('jj') && (cmd.includes('upload') || cmd.includes('git push'))) {
        outputChannel.info(`[Extension] Detected terminal upload/push: "${cmd}"`);
        codeForgeService.requestRefreshWithBackoffs();
        scmProvider.refresh({ reason: 'terminal upload/push' });
        return true;
    }
    return false;
}

export function deactivate() {}
