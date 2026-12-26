/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'node:path';
import * as vscode from 'vscode';
import { isIgnoreConfigFile } from '../../core/change-detection-manager';
import { DiffTabCleaner } from '../../core/diff-tab-cleaner';
import { JjContextKey, ScmContextValue } from '../../core/jj-context-keys';
import { JjDecorationModel } from '../../core/jj-decoration-model';
import { buildRevisionCommitIdMap } from '../../core/jj-edit-fs-service';
import type { JjRepository } from '../../core/jj-repository';
import type { JjRepositoryManager } from '../../core/jj-repository-manager';
import type { JjService } from '../../core/jj-service';
import type { JjStatusEntry } from '../../core/jj-types';
import { t } from '../../core/l10n';
import { ScmModel, type ScmSnapshotUpdate } from '../../core/scm-model';
import { createJjResourceState, formatScmDiffTitle, type JjResourceState } from '../../core/scm-resource-state';
import { getRepoRelativePath, toAbsoluteEditorUri, Uri } from '../../core/uri-utils';
import type { LoggerChannel } from '../../utils/output-channel';
import {
    createWorkspaceEditorPathResolver,
    getWorkspaceRelativeEditorPath,
    withEditorFilePath,
} from '../workspace-editor-path';
import { VsCodeDecorationProvider } from './vscode-decoration-provider';
import type { VsCodeEditFsProvider } from './vscode-edit-fs-provider';
import type { VsCodeViewFsProvider } from './vscode-view-fs-provider';

export class VsCodeScmProvider implements vscode.Disposable {
    private _disposed = false;
    private readonly disposables: vscode.Disposable[] = [];
    private readonly _sourceControl: vscode.SourceControl;
    private readonly _scmRootUri: Uri;
    private readonly _workingCopyGroup: vscode.SourceControlResourceGroup;
    private readonly _parentGroups: vscode.SourceControlResourceGroup[] = [];
    private readonly _conflictGroup: vscode.SourceControlResourceGroup;
    private _lastKnownDescription = '';
    private _lastKnownChangeId = '';
    private _snapshotRender = 0;
    private _lastWorkingCopyStatusSignature: string | undefined;
    private readonly _diffTabCleaner: DiffTabCleaner;

    public readonly scmModel: ScmModel;
    public readonly decorationProvider: VsCodeDecorationProvider;
    public readonly ready: Promise<void>;

    get parentMutable(): boolean {
        return this.scmModel.parentMutable;
    }

    get hasChild(): boolean {
        return this.scmModel.hasChild;
    }

    get jj(): JjService {
        return this.repo.jj;
    }

    public ownsGroup(group: unknown): boolean {
        return (
            group === this._workingCopyGroup ||
            group === this._conflictGroup ||
            this._parentGroups.some((parent) => parent === group)
        );
    }

    public getResourceGroupStates(resource: unknown): readonly vscode.SourceControlResourceState[] | undefined {
        return [this._workingCopyGroup, this._conflictGroup, ...this._parentGroups].find((group) =>
            group.resourceStates.some((state) => state === resource),
        )?.resourceStates;
    }

    get onDidChangeStatus(): vscode.Event<void> {
        return (listener, thisArgs, disposables) => {
            const disposable = this.scmModel.onDidChangeStatus(() => listener.call(thisArgs));
            if (disposables) {
                disposables.push(disposable);
            }
            return disposable;
        };
    }

    get sourceControl(): vscode.SourceControl {
        return this._sourceControl;
    }

    constructor(
        public readonly context: vscode.ExtensionContext,
        public readonly repo: JjRepository,
        public readonly outputChannel: LoggerChannel,
        public readonly repositoryManager: JjRepositoryManager,
        public readonly viewFileSystemProvider?: VsCodeViewFsProvider,
        public readonly editProvider?: VsCodeEditFsProvider,
        public readonly isFocused: () => boolean = () => true,
        scmModel?: ScmModel,
        label?: string,
        private readonly workspaceName?: string,
    ) {
        this.scmModel = scmModel ?? new ScmModel(repo, outputChannel);
        this.disposables.push(this.scmModel);

        const workspaceRoot = repo.rootUri.fsPath;
        const folderName = path.basename(workspaceRoot);
        // Keep virtual tree paths relative to the repository. With no SCM root,
        // VS Code builds its tree from '/', while quick diff can serve disk URIs.
        this._scmRootUri = Uri.from({ scheme: 'jj-scm', path: '/' });
        this._sourceControl = vscode.scm.createSourceControl(
            `jj-${workspaceRoot}`,
            label ?? t('Jujutsu ({0})', folderName),
        );
        const decorationModel = new JjDecorationModel(this.jj, workspaceRoot);
        this.decorationProvider = new VsCodeDecorationProvider(decorationModel);

        const belongsToRepo = (uri: Uri) => {
            return this.repositoryManager.getRepositoryForUri(uri) === this.repo;
        };
        this._diffTabCleaner = new DiffTabCleaner(
            this.jj,
            belongsToRepo,
            this.repositoryManager.host,
            this.outputChannel,
        );

        this._conflictGroup = this._sourceControl.createResourceGroup(
            ScmContextValue.ConflictGroup,
            t('Merge Conflicts'),
        );
        this._conflictGroup.hideWhenEmpty = true;
        this._workingCopyGroup = this._sourceControl.createResourceGroup(
            ScmContextValue.WorkingCopyGroup,
            t('Working Copy'),
        );
        this._workingCopyGroup.hideWhenEmpty = false;

        this._sourceControl.quickDiffProvider = this;
        this._sourceControl.inputBox.placeholder = t('Describe your changes...');
        this._sourceControl.acceptInputCommand = {
            command: 'jj-view.commit',
            title: t('Commit (Ctrl+Enter)'),
            arguments: [this._sourceControl],
        };

        this.disposables.push(this._sourceControl);
        this.disposables.push(this._conflictGroup);
        this.disposables.push(this._workingCopyGroup);
        this.disposables.push(this.decorationProvider);

        this.disposables.push(
            this.scmModel.onDidChangeSnapshot(async (snapshot) => {
                await this.renderSnapshot(snapshot);
            }),
            vscode.workspace.onDidChangeWorkspaceFolders(() => {
                if (this.scmModel.snapshot) {
                    void this.renderSnapshot(this.scmModel.snapshot);
                }
            }),
        );

        const configChangeSub = this.repo.host.config.onDidChangeConfiguration?.((e) => {
            if (e.affectsConfiguration('jj-view.editableMutableDiffs') && this.scmModel.snapshot) {
                void this.renderSnapshot({
                    ...this.scmModel.snapshot,
                    reason: 'editableMutableDiffs config change',
                });
            }
        });
        if (configChangeSub) {
            this.disposables.push(configChangeSub);
        }

        // Initial refresh
        this.ready = this.scmModel.snapshot
            ? this.renderSnapshot(this.scmModel.snapshot)
            : this.refresh({ forceSnapshot: true, reason: 'initialization' });
        this.ready.catch((err) => {
            try {
                this.outputChannel.error(`[VsCodeScmProvider] Initial refresh failed: ${err}`);
            } catch {
                // Ignore channel closed errors
            }
        });
    }

    public async refresh(options: { forceSnapshot?: boolean; reason?: string } = {}): Promise<void> {
        await this.scmModel.refresh(options);
    }

    public handleSelectionChange(commitIds: string[]): void {
        this.scmModel.handleSelectionChange(commitIds);
    }

    public getSelectedCommitIds(): string[] {
        return this.scmModel.getSelectedCommitIds();
    }

    public get inputBoxValue(): string {
        return this._sourceControl.inputBox.value;
    }

    private async renderSnapshot(snapshot: ScmSnapshotUpdate): Promise<void> {
        if (this._disposed) {
            return;
        }
        const render = ++this._snapshotRender;
        const resolveEditorPath = await createWorkspaceEditorPathResolver();
        if (this._disposed || render !== this._snapshotRender) {
            return;
        }

        const openDiffOnClick = this.repo.host.config.get<boolean>('openDiffOnClick', true) ?? true;
        const editableMutableDiffs = this.repo.host.config.get<boolean>('editableMutableDiffs', true) ?? true;
        const currentEntry = snapshot.currentEntry;

        if (currentEntry) {
            const desc = snapshot.description;
            const changeId = currentEntry.change_id;
            const reasons = snapshot.reason?.split(', ') ?? [];
            const describedWorkingCopy = reasons.some(
                (r) => r === 'after describe' || r === `after describe:${changeId}`,
            );

            if (
                this._lastKnownChangeId !== changeId ||
                desc !== this._lastKnownDescription ||
                describedWorkingCopy ||
                this._sourceControl.inputBox.value === this._lastKnownDescription
            ) {
                this._sourceControl.inputBox.value = desc;
                this._lastKnownDescription = desc;
                this._lastKnownChangeId = changeId;
            }
        }

        if (this.isFocused()) {
            await this.repo.host.commands.setContextKey(JjContextKey.ParentMutable, snapshot.parentMutable);
            await this.repo.host.commands.setContextKey(JjContextKey.HasChild, snapshot.hasChild);
        }
        if (this._disposed || render !== this._snapshotRender) {
            return;
        }

        const decorationMap = new Map<string, JjStatusEntry>();

        this._workingCopyGroup.label = this.workspaceName
            ? `${snapshot.workingCopyLabel} · ${this.workspaceName}`
            : snapshot.workingCopyLabel;
        this._workingCopyGroup.contextValue = snapshot.workingCopyContextValue;

        const platform = this.jj.system.platform;
        this._workingCopyGroup.resourceStates = snapshot.workingCopyChanges.map((c) => {
            const state = this.toResourceState(c, currentEntry?.change_id || '@', resolveEditorPath, {
                squashable: snapshot.parentMutable,
                canSquashIntoAncestor: snapshot.canSquashIntoAncestor,
                multipleAncestors: snapshot.ancestors.length > 1,
                openDiffOnClick,
                hasChild: snapshot.hasChild,
                mutableCommit: !(currentEntry?.is_immutable ?? false),
            });
            decorationMap.set(state.resourceUri.toString(), c);
            decorationMap.set(getRepoRelativePath(state.resourceUri, this.jj.workspaceRoot, platform), c);
            return state;
        });

        this._conflictGroup.resourceStates = snapshot.conflictedPaths.map((cPath) => {
            const entry: JjStatusEntry = { path: cPath, status: 'modified', conflicted: true };
            const state = this.toResourceState(entry, currentEntry?.change_id || '@', resolveEditorPath, {
                openDiffOnClick,
                inConflictGroup: true,
                mutableCommit: !(currentEntry?.is_immutable ?? false),
            });
            decorationMap.set(state.resourceUri.toString(), entry);
            decorationMap.set(getRepoRelativePath(state.resourceUri, this.jj.workspaceRoot, platform), entry);
            return state;
        });

        while (this._parentGroups.length > snapshot.ancestors.length) {
            const group = this._parentGroups.pop();
            group?.dispose();
        }

        for (let i = 0; i < snapshot.ancestors.length; i++) {
            const ancestor = snapshot.ancestors[i];
            // Native folder menus receive the group ID but no group or resource capability flags.
            const groupId = ancestor.isMutable ? `ancestor-${i}` : `ancestor-immutable-${i}`;
            if (this._parentGroups[i] && this._parentGroups[i].id !== groupId) {
                // Recreate the tail to retain ancestor order when a row changes mutability.
                for (const stale of this._parentGroups.splice(i)) {
                    stale.dispose();
                }
            }
            let group: vscode.SourceControlResourceGroup;

            if (i < this._parentGroups.length) {
                group = this._parentGroups[i];
                group.label = ancestor.label;
                group.contextValue = ancestor.contextValue;
            } else {
                group = this._sourceControl.createResourceGroup(groupId, ancestor.label);
                group.hideWhenEmpty = false;
                group.contextValue = ancestor.contextValue;
                this._parentGroups.push(group);
            }

            const remainingAncestors = snapshot.ancestors.length - 1 - i;
            group.resourceStates = ancestor.changes.map((c: JjStatusEntry) => {
                const state = this.toResourceState(c, ancestor.entry.change_id, resolveEditorPath, {
                    editable: ancestor.isMutable && editableMutableDiffs,
                    squashable: ancestor.canSquash,
                    canSquashIntoAncestor: ancestor.canSquashIntoAncestor,
                    multipleAncestors: remainingAncestors > 0,
                    openDiffOnClick,
                    mutableCommit: ancestor.isMutable,
                });
                decorationMap.set(state.resourceUri.toString(), c);
                if (state.rightUri && state.rightUri.toString() !== state.resourceUri.toString()) {
                    decorationMap.set(state.rightUri.toString(), c);
                }
                return state;
            });
        }

        const wcChangeKeys = snapshot.workingCopyChanges
            .map((c) => JSON.stringify([c.path, c.oldPath ?? '', c.status, Boolean(c.conflicted)]))
            .sort();
        const conflictKeys = [...snapshot.conflictedPaths].sort();
        const nextSignature = JSON.stringify([wcChangeKeys, conflictKeys]);
        const hasIgnoreFileChange = snapshot.workingCopyChanges.some((c) => isIgnoreConfigFile(c.path, platform));
        const skipTrackedRevalidation =
            snapshot.reason === 'file saved' &&
            this._lastWorkingCopyStatusSignature !== undefined &&
            nextSignature === this._lastWorkingCopyStatusSignature &&
            !hasIgnoreFileChange;
        this._lastWorkingCopyStatusSignature = nextSignature;

        this.decorationProvider.updateScmAndTrackedStatus(decorationMap, { skipTrackedRevalidation });
        this._sourceControl.count = snapshot.workingCopyCount;

        this.viewFileSystemProvider?.invalidateCache();
        this.editProvider?.invalidateCache({
            repoRoot: this.repo.rootUri.fsPath,
            revisionCommitIds: buildRevisionCommitIdMap(snapshot),
        });
        // Setting an already-present provider does not notify VS Code's quick
        // diff service. Renew it even when SCM rows have not changed (for
        // example, after rewriting the parent with the same file statuses).
        this._sourceControl.quickDiffProvider = undefined;
        this._sourceControl.quickDiffProvider = this;

        await this._diffTabCleaner.refreshDiffEditors(snapshot);
    }

    private toResourceState(
        entry: JjStatusEntry,
        revision: string,
        resolveEditorPath: (uri: Uri) => Uri,
        options: Parameters<typeof createJjResourceState>[3],
    ): JjResourceState {
        // SCM identities live under a virtual root. VS Code's tree auto-reveal compares
        // paths without checking schemes or revisions; disk/editor URIs must therefore
        // resolve outside this tree while SCM entries retain normal relative file labels.
        const root = this.jj.workspaceRoot;
        const resourceUri = Uri.joinPath(this._scmRootUri, entry.path).with({
            fragment: new URLSearchParams({ root, 'jj-revision': revision, relative: '1' }).toString(),
        });
        const workingCopyChangeId = this.scmModel.currentEntry?.change_id;
        const state = createJjResourceState(entry, revision, root, {
            ...options,
            resourceUri,
            workingCopyChangeId,
            platform: this.jj.system.platform,
        });
        const leftUri = state.leftUri && resolveEditorPath(state.leftUri);
        const rightUri = state.rightUri && resolveEditorPath(state.rightUri);
        const workspacePath = rightUri && getWorkspaceRelativeEditorPath(rightUri);
        const diffTitle = workspacePath
            ? formatScmDiffTitle(workspacePath, revision, workingCopyChangeId)
            : state.diffTitle;
        return {
            ...state,
            leftUri,
            rightUri,
            diffTitle,
            command:
                state.command?.command === 'vscode.diff'
                    ? { ...state.command, arguments: [leftUri, rightUri, diffTitle] }
                    : state.command,
        };
    }

    async provideOriginalResource(uri: Uri): Promise<Uri | undefined> {
        // The SCM registration is unscoped so its virtual tree does not exclude
        // disk editors from quick diff. Scope requests here, including nested repos.
        if (uri.scheme !== 'file' || this.repositoryManager.getRepositoryForUri(uri) !== this.repo) {
            return undefined;
        }
        const originalUri = await this.scmModel.getOriginalResourceUri(uri);
        if (!originalUri) {
            return undefined;
        }
        const platform = this.jj.system.platform;
        const root = this.jj.workspaceRoot;
        if (getRepoRelativePath(originalUri, root, platform) === getRepoRelativePath(uri, root, platform)) {
            return withEditorFilePath(originalUri, uri);
        }
        return toAbsoluteEditorUri(originalUri);
    }

    dispose(): void {
        this._disposed = true;
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables.length = 0;
    }
}
