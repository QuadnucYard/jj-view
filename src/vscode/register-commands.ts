/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as vscode from 'vscode';
import { MANUAL_REFRESH_REASON } from '../core/code-forge-service';
import { abandonCommand } from '../core/commands/abandon';
import { abandonDescendantsCommand } from '../core/commands/abandon-descendants';
import { absorbCommand } from '../core/commands/absorb';
import { setBookmarkCommand } from '../core/commands/bookmark';
import { advanceBookmarkCommand } from '../core/commands/bookmark-advance';
import { advanceBookmarkAndUploadCommand } from '../core/commands/bookmark-advance-upload';
import { deleteBookmarkCommand } from '../core/commands/bookmark-delete';
import { extractRevision, extractUriFromArgs } from '../core/commands/command-utils';
import {
    ackCommentCommand,
    copyUnresolvedCommentsCommand,
    doneCommentCommand,
    replyAndResolveCommentCommand,
    replyCommentCommand,
    resolveCommentThreadCommand,
    showCommentsCommand,
    unresolveCommentThreadCommand,
} from '../core/commands/comments';
import { commitCommand } from '../core/commands/commit';
import { commitPromptCommand } from '../core/commands/commit-prompt';
import { compareAllFilesWithRevisionCommand } from '../core/commands/compare-all-files-with-revision';
import { compareFileWithRevisionCommand } from '../core/commands/compare-file-with-revision';
import { compareWithUploadedCommand } from '../core/commands/compare-with-uploaded';
import { copyNameCommand, copyWorkspacePathCommand, createCopyBadgePayload } from '../core/commands/copy-badge';
import { copyRelativePathCommand, createCopyRelativePathPayload } from '../core/commands/copy-relative-path';
import { setDescriptionCommand } from '../core/commands/describe';
import { describeDialogCommand } from '../core/commands/describe-dialog';
import { describePromptCommand } from '../core/commands/describe-prompt';
import { showDetailsCommand } from '../core/commands/details';
import { discardChangeCommand } from '../core/commands/discard-change';
import { duplicateCommand } from '../core/commands/duplicate';
import { editCommand } from '../core/commands/edit';
import { forgetRefCommand } from '../core/commands/forget-ref';
import { newMergeChangeCommand } from '../core/commands/merge';
import { openMergeEditorCommand } from '../core/commands/merge-editor';
import { showMultiFileDiffCommand } from '../core/commands/multi-diff';
import { newCommand } from '../core/commands/new';
import { newAfterCommand } from '../core/commands/new-after';
import { newBeforeCommand } from '../core/commands/new-before';
import { nextCommand } from '../core/commands/next';
import { openChangesCommand, openFileCommand } from '../core/commands/open';
import { pickChangeCommand } from '../core/commands/pick-change';
import { prevCommand } from '../core/commands/prev';
import { pushRefCommand, pushRefToRemoteCommand } from '../core/commands/push-ref';
import { rebaseOntoSelectedCommand } from '../core/commands/rebase';
import { redoCommand } from '../core/commands/redo';
import { createRefPillPayload } from '../core/commands/ref-pill-payload';
import { refreshCommand } from '../core/commands/refresh';
import { copyRemoteFileUrlCommand, openFileOnRemoteCommand } from '../core/commands/remote-file-url';
import { renameBookmarkCommand } from '../core/commands/rename-bookmark';
import { restoreCommand } from '../core/commands/restore';
import { restoreFileFromRevisionCommand } from '../core/commands/restore-file-from-revision';
import { revertCommand } from '../core/commands/revert';
import { simplifyParentsCommand } from '../core/commands/simplify-parents';
import { splitFilesAfterCommand, splitFilesBeforeCommand } from '../core/commands/split-files';
import { squashDescendantsCommand } from '../core/commands/squash-descendants';
import {
    squashFilesIntoAncestorCommand,
    squashFilesIntoChildCommand,
    squashFilesIntoParentCommand,
} from '../core/commands/squash-files';
import {
    completeSquashRevisionCommand,
    getSquashEditorScope,
    squashRevisionIntoAncestorCommand,
    squashRevisionIntoAncestorKeepMessageCommand,
    squashRevisionIntoParentCommand,
    squashRevisionIntoParentKeepMessageCommand,
} from '../core/commands/squash-revision';
import {
    squashHunkIntoParentCommand,
    squashSelectionIntoAncestorCommand,
    squashSelectionIntoParentCommand,
} from '../core/commands/squash-selection';
import { syncCommand } from '../core/commands/sync';
import { createTagCommand } from '../core/commands/tag-create';
import { deleteTagCommand } from '../core/commands/tag-delete';
import { createCreateTagPayload, createDeleteTagPayload } from '../core/commands/tag-payload';
import { disableDiffEditingCommand, enableDiffEditingCommand } from '../core/commands/toggle-diff-editable';
import { undoCommand } from '../core/commands/undo';
import { uploadCommand } from '../core/commands/upload';
import { uploadStackCommand } from '../core/commands/upload-stack';
import { viewFileAtRevisionCommand } from '../core/commands/view-file-at-revision';
import { workspaceAddCommand } from '../core/commands/workspace-add';
import { workspaceDeleteCommand } from '../core/commands/workspace-delete';
import { workspaceForgetCommand } from '../core/commands/workspace-forget';
import { workspaceOpenInCurrentWindowCommand, workspaceOpenInNewWindowCommand } from '../core/commands/workspace-open';
import { workspaceRefreshCommand } from '../core/commands/workspace-refresh';
import { workspaceUpdateStaleCommand } from '../core/commands/workspace-update-stale';
import { createWorkspaceNamePayload } from '../core/commands/workspace-utils';
import type { CommentsManager } from '../core/comments-manager';
import type { CommandContext } from '../core/host/command-context';
import {
    extractGraphCommandScope,
    getGraphCommandRepository,
    registerGraphToolbarCommands,
} from '../core/host/graph-command-scope';
import { TOGGLEABLE_COMMIT_ACTIONS } from '../core/host/ipc/log-view-schemas';
import type { JjRepositoryManager } from '../core/jj-repository-manager';
import type { LoggerChannel } from '../utils/output-channel';
import { registerOpenSyncTracking } from './open-sync';
import { createAbandonPayload } from './payloads/abandon.payload';
import { createAbsorbPayload } from './payloads/absorb.payload';
import { createSetBookmarkPayload } from './payloads/bookmark.payload';
import { createAdvanceBookmarkPayload } from './payloads/bookmark-advance.payload';
import { createAdvanceBookmarkAndUploadPayload } from './payloads/bookmark-advance-upload.payload';
import { createDeleteBookmarkPayload } from './payloads/bookmark-delete.payload';
import {
    createAckCommentPayload,
    createDoneCommentPayload,
    createReplyAndResolveCommentPayload,
    createReplyCommentPayload,
    createResolveCommentThreadPayload,
    createShowCommentsPayload,
    createUnresolveCommentThreadPayload,
} from './payloads/comments.payload';
import { createCommitPayload, createCommitPromptPayload } from './payloads/commit.payload';
import { createCompareAllFilesWithRevisionPayload } from './payloads/compare-all-files-with-revision.payload';
import { createCompareFileWithRevisionPayload } from './payloads/compare-file-with-revision.payload';
import { createCompareWithUploadedPayload } from './payloads/compare-with-uploaded.payload';
import { createCompleteSquashRevisionPayload } from './payloads/complete-squash-revision.payload';
import { createDescribePromptPayload, createSetDescriptionPayload } from './payloads/describe.payload';
import { createShowDetailsPayload } from './payloads/details.payload';
import { createDiscardChangePayload } from './payloads/discard-change.payload';
import { createDuplicatePayload } from './payloads/duplicate.payload';
import { createEditPayload } from './payloads/edit.payload';
import { createNewMergeChangePayload } from './payloads/merge.payload';
import { createOpenMergeEditorPayload } from './payloads/merge-editor.payload';
import { createShowMultiFileDiffPayload } from './payloads/multi-diff.payload';
import { createNewPayload } from './payloads/new.payload';
import { createNewAfterPayload } from './payloads/new-after.payload';
import { createNewBeforePayload } from './payloads/new-before.payload';
import { createOpenChangesPayload } from './payloads/open-changes.payload';
import { createOpenFilePayload } from './payloads/open-file.payload';
import { createPickChangePayload } from './payloads/pick-change.payload';
import { createRebaseOntoSelectedPayload } from './payloads/rebase.payload';
import { createRemoteFileUrlPayload } from './payloads/remote-file-url.payload';
import { createRestorePayload } from './payloads/restore.payload';
import { createRestoreFileFromRevisionPayload } from './payloads/restore-file-from-revision.payload';
import { createSimplifyParentsPayload } from './payloads/simplify-parents.payload';
import { createSplitFilesPayload } from './payloads/split-files.payload';
import {
    createSquashFilesIntoAncestorPayload,
    createSquashFilesIntoChildPayload,
    createSquashFilesIntoParentPayload,
} from './payloads/squash-files.payload';
import {
    createSquashRevisionIntoAncestorPayload,
    createSquashRevisionIntoParentPayload,
} from './payloads/squash-revision.payload';
import {
    createSquashHunkIntoParentPayload,
    createSquashSelectionIntoParentPayload,
} from './payloads/squash-selection.payload';
import { createToggleDiffEditablePayload } from './payloads/toggle-diff-editable.payload';
import { createUploadPayload, createUploadStackPayload } from './payloads/upload.payload';
import { createViewFileAtRevisionPayload } from './payloads/view-file-at-revision.payload';
import { createWorkspaceDeletePayload } from './payloads/workspace-delete.payload';
import { createWorkspaceForgetPayload } from './payloads/workspace-forget.payload';
import {
    createWorkspaceOpenInCurrentWindowPayload,
    createWorkspaceOpenInNewWindowPayload,
} from './payloads/workspace-open.payload';
import type { VsCodeLogWebviewProvider } from './providers/vscode-log-webview-provider';
import type { VsCodeScmProvider } from './providers/vscode-scm-provider';
import { resolveScmCommand } from './scm-command-scope';
import { VSCodeCommandContext } from './vscode-command-context';
import { VsCodeHostEnvironment } from './vscode-host-environment';

export interface RegisterCommandsOptions {
    context: vscode.ExtensionContext;
    repositoryManager: JjRepositoryManager;
    scmProviders: Map<string, VsCodeScmProvider>;
    outputChannel: LoggerChannel;
    commentsManager: CommentsManager;
    logWebviewProvider: VsCodeLogWebviewProvider;
    hostEnvironment?: VsCodeHostEnvironment;
    switchScmWorkspace: (provider: VsCodeScmProvider) => Promise<void>;
}

export function registerCommands(options: RegisterCommandsOptions): void {
    const { context, repositoryManager, scmProviders, outputChannel, commentsManager, logWebviewProvider } = options;
    const host = options.hostEnvironment ?? new VsCodeHostEnvironment({ context });
    context.subscriptions.push(registerOpenSyncTracking());
    context.subscriptions.push(
        ...registerGraphToolbarCommands(
            host.commands,
            repositoryManager,
            () => logWebviewProvider.controller.selectedCommitIds,
        ),
    );

    function registerCommandWithPayload<TPayload, TReturn = unknown>(
        commandId: string,
        payloadCreator: (args: unknown[], scm?: VsCodeScmProvider, graphSelection?: readonly string[]) => TPayload,
        handler: (ctx: CommandContext, payload: TPayload) => Promise<TReturn>,
    ): vscode.Disposable {
        return vscode.commands.registerCommand(commandId, async (...args: unknown[]) => {
            const scoped = extractGraphCommandScope(args);
            const editorScope =
                commandId === 'jj-view.completeSquashRevision'
                    ? getSquashEditorScope(
                          repositoryManager.repositories,
                          extractUriFromArgs(scoped.args) ?? host.documents.getActiveDocumentUri?.(),
                          host.system?.fs.tempDir,
                      )
                    : undefined;
            const scopedRepo = scoped.rootUri
                ? getGraphCommandRepository(repositoryManager, scoped.rootUri)
                : editorScope?.repo;
            const resolved =
                scoped.rootUri || editorScope
                    ? scopedRepo && {
                          repo: scopedRepo,
                          scm: Array.from(scmProviders.values()).find((provider) => provider.repo === scopedRepo),
                      }
                    : resolveScmCommand(commandId, scoped.args, repositoryManager, scmProviders, host);
            if (resolved?.repo) {
                const cmdCtx = new VSCodeCommandContext(resolved.repo, host, outputChannel, commentsManager);
                const graphSelection = scoped.rootUri
                    ? logWebviewProvider.controller.repository === resolved.repo
                        ? logWebviewProvider.controller.selectedCommitIds
                        : []
                    : undefined;
                const payload = payloadCreator(scoped.args, resolved.scm, graphSelection);
                return await handler(cmdCtx, payload);
            } else {
                const message = `[Command Error] Failed to resolve repository for command: ${commandId}`;
                outputChannel.error(message);
                await host.ui.showErrorMessage(message);
                return;
            }
        });
    }

    function registerCommandWithSelection<TPayload, TReturn = unknown>(
        commandId: string,
        payloadCreator: (args: unknown[], selection?: Pick<VsCodeScmProvider, 'getSelectedCommitIds'>) => TPayload,
        handler: (ctx: CommandContext, payload: TPayload) => Promise<TReturn>,
    ): vscode.Disposable {
        return registerCommandWithPayload(
            commandId,
            (args, scm, graphSelection) =>
                payloadCreator(args, graphSelection ? { getSelectedCommitIds: () => [...graphSelection] } : scm),
            handler,
        );
    }

    function registerCommand<TReturn = unknown>(
        commandId: string,
        handler: (ctx: CommandContext, ...args: unknown[]) => Promise<TReturn>,
    ): vscode.Disposable {
        return vscode.commands.registerCommand(commandId, async (...args: unknown[]) => {
            const scoped = extractGraphCommandScope(args);
            const graphRepo = scoped.rootUri ? getGraphCommandRepository(repositoryManager, scoped.rootUri) : undefined;
            const resolved = scoped.rootUri
                ? graphRepo && {
                      repo: graphRepo,
                      scm: Array.from(scmProviders.values()).find((provider) => provider.repo === graphRepo),
                  }
                : resolveScmCommand(commandId, scoped.args, repositoryManager, scmProviders, host);
            if (resolved?.repo) {
                const cmdCtx = new VSCodeCommandContext(resolved.repo, host, outputChannel, commentsManager);
                return await handler(cmdCtx, ...scoped.args);
            } else {
                const message = `[Command Error] Failed to resolve repository for command: ${commandId}`;
                outputChannel.error(message);
                await host.ui.showErrorMessage(message);
                return;
            }
        });
    }

    context.subscriptions.push(
        vscode.commands.registerCommand('jj-view.switchScmWorkspace', async (...args: unknown[]) => {
            const resolved = resolveScmCommand(
                'jj-view.switchScmWorkspace',
                args,
                repositoryManager,
                scmProviders,
                host,
            );
            if (resolved?.scm) {
                await options.switchScmWorkspace(resolved.scm);
            }
        }),
        registerCommand('jj-view.focusRepository', async (ctx) => {
            const owner = repositoryManager.repositories.find(
                (repo) => scmProviders.get(repo.rootUri.fsPath)?.repo === ctx.repo,
            );
            await repositoryManager.showRepository(owner ?? ctx.repo);
        }),
        registerCommandWithPayload('jj-view.new', createNewPayload, newCommand),
        registerCommandWithSelection('jj-view.newMergeChange', createNewMergeChangePayload, newMergeChangeCommand),
        registerCommandWithPayload('jj-view.commit', createCommitPayload, commitCommand),
        registerCommandWithPayload('jj-view.commitPrompt', createCommitPromptPayload, commitPromptCommand),
        registerCommandWithPayload('jj-view.describePrompt', createDescribePromptPayload, describePromptCommand),
    );

    // focusDescriptionInput doesn't need repo context — it just focuses the SCM view
    context.subscriptions.push(
        vscode.commands.registerCommand('jj-view.focusDescriptionInput', async () => {
            await host.nav.focusScmInput?.();
        }),
    );

    context.subscriptions.push(
        registerCommandWithPayload('jj-view.showComments', createShowCommentsPayload, showCommentsCommand),
        registerCommandWithPayload('jj-view.ackComment', createAckCommentPayload, ackCommentCommand),
        registerCommandWithPayload('jj-view.doneComment', createDoneCommentPayload, doneCommentCommand),
        registerCommandWithPayload(
            'jj-view.replyAndResolveComment',
            createReplyAndResolveCommentPayload,
            replyAndResolveCommentCommand,
        ),
        registerCommandWithPayload('jj-view.replyComment', createReplyCommentPayload, replyCommentCommand),
        registerCommandWithPayload(
            'jj-view.resolveCommentThread',
            createResolveCommentThreadPayload,
            resolveCommentThreadCommand,
        ),
        registerCommandWithPayload(
            'jj-view.unresolveCommentThread',
            createUnresolveCommentThreadPayload,
            unresolveCommentThreadCommand,
        ),
        registerCommand('jj-view.copyUnresolvedComments', copyUnresolvedCommentsCommand),
    );

    context.subscriptions.push(
        registerCommandWithSelection('jj-view.abandon', createAbandonPayload, abandonCommand),
        registerCommandWithSelection('jj-view.abandonDescendants', createAbandonPayload, abandonDescendantsCommand),
        registerCommandWithSelection('jj-view.squashDescendants', createAbandonPayload, squashDescendantsCommand),
        registerCommandWithPayload('jj-view.restore', createRestorePayload, restoreCommand),
        registerCommandWithPayload(
            'jj-view.squashRevisionIntoParent',
            createSquashRevisionIntoParentPayload,
            squashRevisionIntoParentCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashRevisionIntoParentKeepMessage',
            createSquashRevisionIntoParentPayload,
            squashRevisionIntoParentKeepMessageCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashRevisionIntoAncestor',
            createSquashRevisionIntoAncestorPayload,
            squashRevisionIntoAncestorCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashRevisionIntoAncestorKeepMessage',
            createSquashRevisionIntoAncestorPayload,
            squashRevisionIntoAncestorKeepMessageCommand,
        ),
        registerCommandWithPayload(
            'jj-view.completeSquashRevision',
            createCompleteSquashRevisionPayload,
            completeSquashRevisionCommand,
        ),
        registerCommandWithPayload('jj-view.setDescription', createSetDescriptionPayload, setDescriptionCommand),
        registerCommandWithPayload('jj-view.describe', createEditPayload, describeDialogCommand),
        registerCommandWithPayload(
            'jj-view.squashSelectionIntoParent',
            () => createSquashSelectionIntoParentPayload(vscode.window.activeTextEditor),
            squashSelectionIntoParentCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashSelectionIntoAncestor',
            () => createSquashSelectionIntoParentPayload(vscode.window.activeTextEditor),
            squashSelectionIntoAncestorCommand,
        ),
        registerCommand('jj-view.refresh', refreshCommand),
        registerCommandWithPayload('jj-view.openFile', createOpenFilePayload, openFileCommand),
        registerCommandWithPayload(
            'jj-view.enableDiffEditing',
            createToggleDiffEditablePayload,
            enableDiffEditingCommand,
        ),
        registerCommandWithPayload(
            'jj-view.disableDiffEditing',
            createToggleDiffEditablePayload,
            disableDiffEditingCommand,
        ),
        registerCommandWithPayload('jj-view.openChanges', createOpenChangesPayload, openChangesCommand),
        registerCommandWithPayload('jj-view.copyRelativePath', createCopyRelativePathPayload, copyRelativePathCommand),
        registerCommandWithPayload('jj-view.copyName', createCopyBadgePayload, copyNameCommand),
        registerCommandWithPayload('jj-view.copyWorkspacePath', createCopyBadgePayload, copyWorkspacePathCommand),
        registerCommandWithPayload('jj-view.pickChange', createPickChangePayload, pickChangeCommand),
        registerCommand('jj-view.undo', undoCommand),
        registerCommand('jj-view.redo', redoCommand),
        registerCommand('jj-view.prev', prevCommand),
        registerCommand('jj-view.next', nextCommand),
        registerCommandWithPayload('jj-view.duplicate', createDuplicatePayload, duplicateCommand),
        registerCommandWithPayload('jj-view.revert', extractRevision, revertCommand),
        registerCommandWithPayload('jj-view.edit', createEditPayload, editCommand),
        registerCommandWithSelection('jj-view.newBefore', createNewBeforePayload, newBeforeCommand),
        registerCommandWithSelection('jj-view.newAfter', createNewAfterPayload, newAfterCommand),
        registerCommandWithPayload('jj-view.upload', createUploadPayload, uploadCommand),
        registerCommandWithPayload('jj-view.uploadStack', createUploadStackPayload, uploadStackCommand),
        registerCommand('jj-view.sync', syncCommand),
        registerCommandWithPayload('jj-view.setBookmark', createSetBookmarkPayload, setBookmarkCommand),
        registerCommandWithPayload('jj-view.advanceBookmark', createAdvanceBookmarkPayload, advanceBookmarkCommand),
        registerCommandWithPayload(
            'jj-view.advanceBookmarkAndUpload',
            createAdvanceBookmarkAndUploadPayload,
            advanceBookmarkAndUploadCommand,
        ),
        registerCommandWithPayload('jj-view.deleteBookmark', createDeleteBookmarkPayload, deleteBookmarkCommand),
        registerCommandWithPayload('jj-view.pushRef', createRefPillPayload, pushRefCommand),
        registerCommandWithPayload('jj-view.pushRefToRemote', createRefPillPayload, pushRefToRemoteCommand),
        registerCommandWithPayload('jj-view.renameBookmark', createRefPillPayload, renameBookmarkCommand),
        registerCommandWithPayload('jj-view.forgetRef', createRefPillPayload, forgetRefCommand),
        registerCommandWithPayload('jj-view.createTag', createCreateTagPayload, createTagCommand),
        registerCommandWithPayload('jj-view.deleteTag', createDeleteTagPayload, deleteTagCommand),
        registerCommandWithPayload('jj-view.showDetails', createShowDetailsPayload, showDetailsCommand),
        registerCommandWithPayload('jj-view.openMergeEditor', createOpenMergeEditorPayload, openMergeEditorCommand),
        registerCommandWithPayload('jj-view.absorb', createAbsorbPayload, absorbCommand),
        registerCommandWithPayload(
            'jj-view.showMultiFileDiff',
            createShowMultiFileDiffPayload,
            showMultiFileDiffCommand,
        ),
        registerCommandWithPayload(
            'jj-view.compareWithUploaded',
            createCompareWithUploadedPayload,
            compareWithUploadedCommand,
        ),
        registerCommandWithPayload(
            'jj-view.compareWithWorkingCopy',
            createCompareAllFilesWithRevisionPayload,
            compareAllFilesWithRevisionCommand,
        ),
        registerCommandWithPayload(
            'jj-view.compareFileWith',
            createCompareFileWithRevisionPayload,
            compareFileWithRevisionCommand,
        ),
        registerCommandWithPayload(
            'jj-view.viewFileAtRevision',
            createViewFileAtRevisionPayload,
            viewFileAtRevisionCommand,
        ),
        registerCommandWithPayload(
            'jj-view.restoreFileFrom',
            createRestoreFileFromRevisionPayload,
            restoreFileFromRevisionCommand,
        ),
        registerCommand('jj-view.workspaceAdd', workspaceAddCommand),
        registerCommandWithPayload('jj-view.workspaceRefresh', createWorkspaceNamePayload, workspaceRefreshCommand),
        registerCommandWithPayload(
            'jj-view.workspaceUpdateStale',
            createWorkspaceNamePayload,
            workspaceUpdateStaleCommand,
        ),
        registerCommandWithPayload('jj-view.workspaceForget', createWorkspaceForgetPayload, workspaceForgetCommand),
        registerCommandWithPayload('jj-view.workspaceDelete', createWorkspaceDeletePayload, workspaceDeleteCommand),
        registerCommandWithPayload(
            'jj-view.workspaceOpenInCurrentWindow',
            createWorkspaceOpenInCurrentWindowPayload,
            workspaceOpenInCurrentWindowCommand,
        ),
        registerCommandWithPayload(
            'jj-view.workspaceOpenInNewWindow',
            createWorkspaceOpenInNewWindowPayload,
            workspaceOpenInNewWindowCommand,
        ),
        registerCommandWithPayload('jj-view.discardChange', createDiscardChangePayload, discardChangeCommand),
        registerCommandWithPayload(
            'jj-view.squashHunkIntoParent',
            createSquashHunkIntoParentPayload,
            squashHunkIntoParentCommand,
        ),
        registerCommandWithSelection(
            'jj-view.rebaseOntoSelected',
            createRebaseOntoSelectedPayload,
            rebaseOntoSelectedCommand,
        ),
        registerCommandWithSelection('jj-view.simplifyParents', createSimplifyParentsPayload, simplifyParentsCommand),
        registerCommandWithPayload(
            'jj-view.squashFilesIntoParent',
            createSquashFilesIntoParentPayload,
            squashFilesIntoParentCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashFilesIntoAncestor',
            createSquashFilesIntoAncestorPayload,
            squashFilesIntoAncestorCommand,
        ),
        registerCommandWithPayload(
            'jj-view.squashFilesIntoChild',
            createSquashFilesIntoChildPayload,
            squashFilesIntoChildCommand,
        ),
        registerCommandWithPayload('jj-view.splitFilesBefore', createSplitFilesPayload, splitFilesBeforeCommand),
        registerCommandWithPayload('jj-view.splitFilesAfter', createSplitFilesPayload, splitFilesAfterCommand),
        registerCommandWithPayload('jj-view.openFileOnRemote', createRemoteFileUrlPayload, openFileOnRemoteCommand),
        registerCommandWithPayload('jj-view.copyRemoteFileUrl', createRemoteFileUrlPayload, copyRemoteFileUrlCommand),
    );

    for (const actionId of TOGGLEABLE_COMMIT_ACTIONS) {
        context.subscriptions.push(
            vscode.commands.registerCommand(`jj-view.hideCommitAction.${actionId}`, () =>
                logWebviewProvider.controller.toggleAction(actionId),
            ),
            vscode.commands.registerCommand(`jj-view.toggleCommitAction.${actionId}.on`, () =>
                logWebviewProvider.controller.toggleAction(actionId),
            ),
            vscode.commands.registerCommand(`jj-view.toggleCommitAction.${actionId}.off`, () =>
                logWebviewProvider.controller.toggleAction(actionId),
            ),
        );
    }

    const refreshDisposable = vscode.commands.registerCommand('jj-view.refreshGraph', async () => {
        await logWebviewProvider.controller.refresh(MANUAL_REFRESH_REASON);
    });
    context.subscriptions.push(refreshDisposable);

    const refreshCmd = vscode.commands.registerCommand('jj-view.refreshLog', () =>
        logWebviewProvider.controller.refresh(MANUAL_REFRESH_REASON),
    );
    context.subscriptions.push(refreshCmd);
}

export { registerCommands as registerVSCodeCommands };
