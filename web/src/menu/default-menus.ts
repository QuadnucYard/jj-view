/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { t } from '../../../src/core/l10n';
import { resolveManifestCommandTitle } from '../l10n/locale-loader';
import type { PackageJsonContributes, RawCommandContribution } from './menu-types';

function manifestCmd(command: string, nlsKey: string, icon?: string, category = 'JJ View'): RawCommandContribution {
    const placeholder = `%${nlsKey}%`;
    return {
        command,
        get title(): string {
            return resolveManifestCommandTitle(placeholder);
        },
        category,
        ...(icon ? { icon } : {}),
    };
}

export const DEFAULT_PACKAGE_JSON_CONTRIBUTES: PackageJsonContributes = {
    commands: [
        manifestCmd('jj-view.graph.newChild', 'command.graph.newChild.title', '$(plus)'),
        manifestCmd('jj-view.graph.squashIntoParent', 'command.graph.squashIntoParent.title', '$(arrow-down)'),
        manifestCmd(
            'jj-view.graph.squashIntoAncestor',
            'command.graph.squashIntoAncestor.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd(
            'jj-view.graph.squashDescendants',
            'command.graph.squashDescendants.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd('jj-view.graph.undo', 'command.undo.title', '$(discard)'),
        manifestCmd('jj-view.graph.redo', 'command.redo.title', '$(redo)'),
        manifestCmd('jj-view.graph.abandon', 'command.abandon.title', '$(trash)'),
        manifestCmd('jj-view.graph.newMergeChange', 'command.newMergeChange.title', '$(git-merge)'),
        manifestCmd('jj-view.graph.newBefore', 'command.newBefore.title', '$(arrow-small-down)'),
        manifestCmd('jj-view.graph.workspaceAdd', 'command.workspaceAdd.title', '$(jj-icon-workspace-add)'),
        manifestCmd('jj-view.describe', 'command.describe.title', '$(edit)'),
        manifestCmd('jj-view.squashDescendants', 'command.squashDescendants.title', '$(jj-icon-squash-into)'),
        manifestCmd('jj-view.abandonDescendants', 'command.abandonDescendants.title', '$(trash)'),
        manifestCmd(
            'jj-view.squashSelectionIntoAncestor',
            'command.squashSelectionIntoAncestor.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd('jj-view.hideCommitAction.describe', 'command.hideCommitAction.describe.title'),
        manifestCmd('jj-view.toggleCommitAction.describe.on', 'command.toggleCommitAction.describe.on.title'),
        manifestCmd('jj-view.toggleCommitAction.describe.off', 'command.toggleCommitAction.describe.off.title'),
        manifestCmd('jj-view.copyPath', 'command.copyPath.title', '$(copy)'),
        manifestCmd('jj-view.copyRelativePath', 'command.copyRelativePath.title', '$(copy)'),
        manifestCmd('jj-view.copyName', 'command.copyName.title', '$(copy)'),
        manifestCmd('jj-view.copyWorkspacePath', 'command.copyWorkspacePath.title', '$(copy)'),
        manifestCmd('jj-view.revert', 'command.revert.title'),
        manifestCmd('jj-view.createTag', 'command.createTag.title', '$(tag)'),
        manifestCmd('jj-view.pushRef', 'command.pushRef.title', '$(cloud-upload)'),
        manifestCmd('jj-view.pushRefToRemote', 'command.pushRefToRemote.title', '$(cloud-upload)'),
        manifestCmd('jj-view.renameBookmark', 'command.renameBookmark.title', '$(edit)'),
        manifestCmd('jj-view.forgetRef', 'command.forgetRef.title', '$(close)'),
        manifestCmd('jj-view.deleteTag', 'command.deleteTag.title', '$(trash)'),
        manifestCmd('jj-view.workspaceRefresh', 'command.workspaceRefresh.title', '$(refresh)'),
        manifestCmd('jj-view.workspaceUpdateStale', 'command.workspaceUpdateStale.title', '$(warning)'),
        manifestCmd('jj-view.focusRepository', 'command.focusRepository.title', '$(eye)'),
        manifestCmd('jj-view.newMergeChange', 'command.newMergeChange.title', '$(git-merge)'),
        manifestCmd('jj-view.new', 'command.new.title', '$(plus)'),
        manifestCmd('jj-view.setDescription', 'command.setDescription.title', '$(edit)'),
        manifestCmd('jj-view.describePrompt', 'command.describePrompt.title', '$(sparkle)'),
        manifestCmd('jj-view.focusDescriptionInput', 'command.focusDescriptionInput.title', '$(edit)'),
        manifestCmd('jj-view.commit', 'command.commit.title', '$(git-commit)'),
        manifestCmd('jj-view.commitPrompt', 'command.commitPrompt.title', '$(sparkle)'),
        manifestCmd('jj-view.compareWithWorkingCopy', 'command.compareWithWorkingCopy.title', '$(git-compare)'),
        manifestCmd('jj-view.compareFileWith', 'command.compareFileWith.title', '$(git-compare)'),
        manifestCmd('jj-view.viewFileAtRevision', 'command.viewFileAtRevision.title'),
        manifestCmd('jj-view.restoreFileFrom', 'command.restoreFileFrom.title'),
        manifestCmd('jj-view.refresh', 'command.refresh.title', '$(refresh)'),
        manifestCmd('jj-view.restore', 'command.restore.title', '$(discard)'),
        manifestCmd('jj-view.squashRevisionIntoParent', 'command.squashRevisionIntoParent.title', '$(arrow-down)'),
        manifestCmd(
            'jj-view.squashRevisionIntoParentKeepMessage',
            'command.squashRevisionIntoParentKeepMessage.title',
            '$(arrow-down)',
        ),
        manifestCmd(
            'jj-view.squashRevisionIntoAncestor',
            'command.squashRevisionIntoAncestor.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd(
            'jj-view.squashRevisionIntoAncestorKeepMessage',
            'command.squashRevisionIntoAncestorKeepMessage.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd('jj-view.openFile', 'command.openFile.title', '$(go-to-file)'),
        manifestCmd('jj-view.enableDiffEditing', 'command.enableDiffEditing.title', '$(edit)'),
        manifestCmd('jj-view.disableDiffEditing', 'command.disableDiffEditing.title', '$(lock)'),
        manifestCmd('jj-view.openChanges', 'command.openChanges.title', '$(diff)'),
        manifestCmd('jj-view.pickChange', 'command.pickChange.title'),
        manifestCmd('jj-view.undo', 'command.undo.title', '$(discard)'),
        manifestCmd('jj-view.redo', 'command.redo.title', '$(redo)'),
        manifestCmd('jj-view.prev', 'command.prev.title', '$(arrow-down)'),
        manifestCmd('jj-view.next', 'command.next.title', '$(arrow-up)'),
        manifestCmd('jj-view.duplicate', 'command.duplicate.title', '$(copy)'),
        manifestCmd('jj-view.abandon', 'command.abandon.title', '$(trash)'),
        manifestCmd('jj-view.edit', 'command.edit.title', '$(sign-in)'),
        manifestCmd('jj-view.newBefore', 'command.newBefore.title', '$(arrow-small-down)'),
        manifestCmd('jj-view.newAfter', 'command.newAfter.title', '$(arrow-small-up)'),
        manifestCmd('jj-view.squashSelectionIntoParent', 'command.squashSelectionIntoParent.title', '$(arrow-down)'),
        manifestCmd('jj-view.openMergeEditor', 'command.openMergeEditor.title', '$(git-merge)'),
        manifestCmd('jj-view.completeSquashRevision', 'command.completeSquashRevision.title', '$(check)'),
        manifestCmd('jj-view.rebaseOntoSelected', 'command.rebaseOntoSelected.title', '$(git-merge)'),
        manifestCmd('jj-view.simplifyParents', 'command.simplifyParents.title'),
        manifestCmd('jj-view.showDetails', 'command.showDetails.title', '$(list-selection)'),
        manifestCmd('jj-view.discardChange', 'command.discardChange.title', '$(discard)'),
        manifestCmd('jj-view.squashHunkIntoParent', 'command.squashHunkIntoParent.title', '$(repo-pull)'),
        manifestCmd('jj-view.squashFilesIntoChild', 'command.squashFilesIntoChild.title', '$(arrow-up)'),
        manifestCmd('jj-view.squashFilesIntoParent', 'command.squashFilesIntoParent.title', '$(arrow-down)'),
        manifestCmd(
            'jj-view.squashFilesIntoAncestor',
            'command.squashFilesIntoAncestor.title',
            '$(jj-icon-squash-into)',
        ),
        manifestCmd('jj-view.splitFilesBefore', 'command.splitFilesBefore.title'),
        manifestCmd('jj-view.splitFilesAfter', 'command.splitFilesAfter.title'),
        manifestCmd('jj-view.setBookmark', 'command.setBookmark.title', '$(bookmark)'),
        manifestCmd('jj-view.advanceBookmark', 'command.advanceBookmark.title', '$(bookmark)'),
        manifestCmd('jj-view.advanceBookmarkAndUpload', 'command.advanceBookmarkAndUpload.title', '$(cloud-upload)'),
        manifestCmd('jj-view.upload', 'command.upload.title', '$(cloud-upload)'),
        manifestCmd('jj-view.uploadStack', 'command.uploadStack.title', '$(cloud-upload)'),
        manifestCmd('jj-view.sync', 'command.sync.title', '$(sync)'),
        manifestCmd('jj-view.deleteBookmark', 'command.deleteBookmark.title', '$(trash)'),
        manifestCmd('jj-view.absorb', 'command.absorb.title', '$(magnet)'),
        manifestCmd('jj-view.showMultiFileDiff', 'command.showMultiFileDiff.title', '$(diff-multiple)'),
        manifestCmd('jj-view.compareWithUploaded', 'command.compareWithUploaded.title', '$(diff)'),
        manifestCmd('jj-view.workspaceAdd', 'command.workspaceAdd.title', '$(jj-icon-workspace-add)'),
        manifestCmd('jj-view.workspaceForget', 'command.workspaceForget.title', '$(close)'),
        manifestCmd('jj-view.workspaceDelete', 'command.workspaceDelete.title', '$(trash)'),
        manifestCmd('jj-view.workspaceOpenInCurrentWindow', 'command.workspaceOpenInCurrentWindow.title', '$(window)'),
        manifestCmd('jj-view.workspaceOpenInNewWindow', 'command.workspaceOpenInNewWindow.title', '$(empty-window)'),
        manifestCmd('jj-view.hideCommitAction.newChild', 'command.hideCommitAction.newChild.title'),
        manifestCmd('jj-view.hideCommitAction.edit', 'command.hideCommitAction.edit.title'),
        manifestCmd('jj-view.hideCommitAction.squash', 'command.hideCommitAction.squash.title'),
        manifestCmd('jj-view.showProcessMonitor', 'command.showProcessMonitor.title'),
        manifestCmd('jj-view.killProcess', 'command.killProcess.title'),
        manifestCmd('jj-view.killAllProcesses', 'command.killAllProcesses.title'),
        manifestCmd('jj-view.clearProcessHistory', 'command.clearProcessHistory.title'),
        manifestCmd('jj-view.hideCommitAction.abandon', 'command.hideCommitAction.abandon.title'),
        manifestCmd('jj-view.toggleCommitAction.newChild.on', 'command.toggleCommitAction.newChild.on.title'),
        manifestCmd('jj-view.toggleCommitAction.newChild.off', 'command.toggleCommitAction.newChild.off.title'),
        manifestCmd('jj-view.toggleCommitAction.edit.on', 'command.toggleCommitAction.edit.on.title'),
        manifestCmd('jj-view.toggleCommitAction.edit.off', 'command.toggleCommitAction.edit.off.title'),
        manifestCmd('jj-view.toggleCommitAction.squash.on', 'command.toggleCommitAction.squash.on.title'),
        manifestCmd('jj-view.toggleCommitAction.squash.off', 'command.toggleCommitAction.squash.off.title'),
        manifestCmd('jj-view.toggleCommitAction.abandon.on', 'command.toggleCommitAction.abandon.on.title'),
        manifestCmd('jj-view.toggleCommitAction.abandon.off', 'command.toggleCommitAction.abandon.off.title'),
        manifestCmd('jj-view.manageAuth', 'command.manageAuth.title', '$(key)'),
        {
            command: 'jj-view.addSelectionToChat',
            get title(): string {
                return t('Add Selection to Chat');
            },
            category: 'JJ View',
            icon: '$(comment-discussion)',
        },
        manifestCmd('jj-view.showComments', 'command.showComments.title'),
        manifestCmd('jj-view.ackComment', 'command.ackComment.title'),
        manifestCmd('jj-view.doneComment', 'command.doneComment.title'),
        manifestCmd('jj-view.replyAndResolveComment', 'command.replyAndResolveComment.title'),
        manifestCmd('jj-view.replyComment', 'command.replyComment.title'),
        manifestCmd('jj-view.resolveCommentThread', 'command.resolveCommentThread.title', '$(check)'),
        manifestCmd('jj-view.unresolveCommentThread', 'command.unresolveCommentThread.title', '$(reply)'),
        manifestCmd('jj-view.copyUnresolvedComments', 'command.copyUnresolvedComments.title', '$(copy)'),
        {
            command: 'workbench.action.closeActiveEditor',
            get title(): string {
                return t('Close');
            },
        },
        {
            command: 'workbench.action.closeOtherEditors',
            get title(): string {
                return t('Close Others');
            },
        },
        {
            command: 'workbench.action.closeEditorsToTheRight',
            get title(): string {
                return t('Close to the Right');
            },
        },
        {
            command: 'workbench.action.closeAllEditors',
            get title(): string {
                return t('Close All');
            },
        },
        manifestCmd('jj-view.openFileOnRemote', 'command.openFileOnRemote.title', '$(link-external)'),
        manifestCmd('jj-view.copyRemoteFileUrl', 'command.copyRemoteFileUrl.title', '$(link)'),
    ],
    menus: {
        commandPalette: [
            { command: 'jj-view.copyName', when: 'false' },
            { command: 'jj-view.copyWorkspacePath', when: 'false' },
            { command: 'jj-view.graph.newChild', when: 'false' },
            { command: 'jj-view.graph.squashIntoParent', when: 'false' },
            { command: 'jj-view.graph.squashIntoAncestor', when: 'false' },
            { command: 'jj-view.graph.squashDescendants', when: 'false' },
            { command: 'jj-view.graph.undo', when: 'false' },
            { command: 'jj-view.graph.redo', when: 'false' },
            { command: 'jj-view.graph.abandon', when: 'false' },
            { command: 'jj-view.graph.newMergeChange', when: 'false' },
            { command: 'jj-view.graph.newBefore', when: 'false' },
            { command: 'jj-view.graph.workspaceAdd', when: 'false' },
            {
                command: 'jj-view.pushRef',
                when: 'false',
            },
            {
                command: 'jj-view.pushRefToRemote',
                when: 'false',
            },
            {
                command: 'jj-view.renameBookmark',
                when: 'false',
            },
            {
                command: 'jj-view.forgetRef',
                when: 'false',
            },
            {
                command: 'jj-view.copyPath',
                when: 'false',
            },
            {
                command: 'jj-view.copyRelativePath',
                when: 'false',
            },
            {
                command: 'jj-view.revert',
                when: 'false',
            },
            {
                command: 'jj-view.hideCommitAction.describe',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.describe.on',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.describe.off',
                when: 'false',
            },
            {
                command: 'jj-view.enableDiffEditing',
                when: "resourceScheme == 'jj-view'",
            },
            {
                command: 'jj-view.disableDiffEditing',
                when: "resourceScheme == 'jj-edit'",
            },
            {
                command: 'jj-view.uploadStack',
                when: "!config.jj-view.alwaysUploadStack && jj.codeForgeProvider != 'gerrit' && jj.codeForgeUploadModel != 'revision'",
            },
            {
                command: 'jj-view.killProcess',
                when: 'false',
            },
            {
                command: 'jj-view.killAllProcesses',
                when: 'false',
            },
            {
                command: 'jj-view.clearProcessHistory',
                when: 'false',
            },
            {
                command: 'jj-view.showComments',
                when: 'false',
            },
            {
                command: 'jj-view.ackComment',
                when: 'false',
            },
            {
                command: 'jj-view.doneComment',
                when: 'false',
            },
            {
                command: 'jj-view.replyAndResolveComment',
                when: 'false',
            },
            {
                command: 'jj-view.replyComment',
                when: 'false',
            },
            {
                command: 'jj-view.resolveCommentThread',
                when: 'false',
            },
            {
                command: 'jj-view.unresolveCommentThread',
                when: 'false',
            },
            {
                command: 'jj-view.copyUnresolvedComments',
                when: 'false',
            },
            {
                command: 'jj-view.squashHunkIntoParent',
                when: 'false',
            },
            {
                command: 'jj-view.squashSelectionIntoParent',
                when: 'false',
            },
            {
                command: 'jj-view.squashFilesIntoParent',
                when: 'false',
            },
            {
                command: 'jj-view.squashFilesIntoAncestor',
                when: 'false',
            },
            {
                command: 'jj-view.squashFilesIntoChild',
                when: 'false',
            },
            {
                command: 'jj-view.splitFilesBefore',
                when: 'false',
            },
            {
                command: 'jj-view.splitFilesAfter',
                when: 'false',
            },
            {
                command: 'jj-view.completeSquashRevision',
                when: 'false',
            },
            {
                command: 'jj-view.openMergeEditor',
                when: 'false',
            },
            {
                command: 'jj-view.pickChange',
                when: 'false',
            },
            {
                command: 'jj-view.hideCommitAction.newChild',
                when: 'false',
            },
            {
                command: 'jj-view.hideCommitAction.edit',
                when: 'false',
            },
            {
                command: 'jj-view.hideCommitAction.squash',
                when: 'false',
            },
            {
                command: 'jj-view.hideCommitAction.abandon',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.newChild.on',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.newChild.off',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.edit.on',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.edit.off',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.squash.on',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.squash.off',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.abandon.on',
                when: 'false',
            },
            {
                command: 'jj-view.toggleCommitAction.abandon.off',
                when: 'false',
            },
            {
                command: 'jj-view.addSelectionToChat',
                when: 'ag.isSidecar',
            },
            {
                command: 'jj-view.openFileOnRemote',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
            {
                command: 'jj-view.copyRemoteFileUrl',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
        ],
        'view/title': [
            {
                command: 'jj-view.graph.undo',
                group: 'navigation@1',
                when: 'view == jj-view.logView',
            },
            {
                command: 'jj-view.graph.redo',
                group: 'navigation@2',
                when: 'view == jj-view.logView',
            },
            {
                command: 'jj-view.graph.abandon',
                group: 'navigation@3',
                when: 'view == jj-view.logView && jj.selection.allowAbandon',
            },
            {
                command: 'jj-view.graph.newMergeChange',
                group: 'navigation@4',
                when: 'view == jj-view.logView && jj.selection.allowMerge',
            },
            {
                command: 'jj-view.graph.newBefore',
                group: 'navigation@5',
                when: 'view == jj-view.logView && jj.selection.allowNewBefore',
            },
            {
                command: 'jj-view.graph.workspaceAdd',
                group: 'navigation@10',
                when: 'view == jj-view.logView',
            },
            {
                command: 'jj-view.sync',
                group: 'navigation@11',
                when: 'view == jj-view.logView',
            },
            {
                command: 'jj-view.copyUnresolvedComments',
                group: 'navigation',
                when: 'view == workbench.panel.comments && jj.codeForgeActive && config.jj-view.codeForge.enableComments',
            },
        ],
        'scm/title': [
            {
                command: 'jj-view.focusRepository',
                group: 'navigation@0',
                when: 'scmProvider =~ /^jj/ && scm.providerCount > 1',
            },
            {
                command: 'jj-view.new',
                group: 'navigation@1',
            },
            {
                command: 'jj-view.setDescription',
                group: 'navigation@2',
            },
            {
                command: 'jj-view.commit',
                group: 'navigation@3',
            },
            {
                command: 'jj-view.refresh',
                group: 'navigation@10',
            },
            {
                command: 'jj-view.manageAuth',
                group: 'navigation@0',
                when: 'jj.codeForgeAuthManageable',
            },
        ],
        'scm/resourceGroup/context': [
            {
                command: 'jj-view.abandonDescendants',
                group: 'inline@3',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowAbandon\\b/',
            },
            {
                command: 'jj-view.describe',
                group: 'inline@8',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowDescribe\\b/',
            },
            {
                command: 'jj-view.absorb',
                group: 'inline',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowAbsorb\\b/',
            },
            {
                command: 'jj-view.showMultiFileDiff',
                group: 'inline@1',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowShowMultiFileDiff\\b/',
            },
            {
                command: 'jj-view.abandon',
                group: 'inline@2',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowAbandon\\b/',
            },
            {
                command: 'jj-view.squashRevisionIntoAncestor',
                group: 'inline@4',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowSquash\\b/',
            },
            {
                command: 'jj-view.squashRevisionIntoParent',
                group: 'inline@5',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowSquash\\b/',
            },
            {
                command: 'jj-view.showDetails',
                group: 'inline@6',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowShowDetails\\b/',
            },
            {
                command: 'jj-view.edit',
                group: 'inline@7',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowEdit\\b/',
            },
            {
                command: 'jj-view.squashRevisionIntoParentKeepMessage',
                group: '1_modification@1',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowSquash\\b/',
            },
            {
                command: 'jj-view.squashRevisionIntoAncestorKeepMessage',
                group: '1_modification@2',
                when: 'scmResourceGroupState =~ /\\bjj\\.group\\.allowSquash\\b/',
            },
        ],
        'scm/resourceState/context': [
            {
                command: 'jj-view.copyPath',
                group: 'clipboard@1',
                when: 'scmResourceState =~ /\\bjj\\.resource\\./',
            },
            {
                command: 'jj-view.copyRelativePath',
                group: 'clipboard@2',
                when: 'scmResourceState =~ /\\bjj\\.resource\\./',
            },
            {
                command: 'jj-view.openFile',
                group: 'inline@1',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowOpen\\b/ && jj.openDiffOnClick || scmResourceState =~ /\\bjj\\.resource\\.allowOpenMergeEditor\\b/',
            },
            {
                command: 'jj-view.openChanges',
                group: 'inline@1',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowOpen\\b/ && !jj.openDiffOnClick || scmResourceState =~ /\\bjj\\.resource\\.allowOpenMergeEditor\\b/',
            },
            {
                command: 'jj-view.restore',
                group: 'inline@2',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowRestore\\b/',
            },
            {
                command: 'jj-view.squashFilesIntoAncestor',
                group: 'inline@3',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowSquashIntoAncestor\\b/',
            },
            {
                command: 'jj-view.squashFilesIntoParent',
                group: 'inline@4',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowSquashIntoParent\\b/',
            },
            {
                command: 'jj-view.squashFilesIntoChild',
                group: 'inline@5',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowSquashIntoChild\\b/',
            },
            {
                command: 'jj-view.splitFilesBefore',
                group: '1_modification@1',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowSplit\\b/',
            },
            {
                command: 'jj-view.splitFilesAfter',
                group: '1_modification@2',
                when: 'scmResourceState =~ /\\bjj\\.resource\\.allowSplit\\b/',
            },
            {
                command: 'jj-view.openFileOnRemote',
                group: '7_remote@1',
                when: 'scmResourceState =~ /\\bjj\\.resource\\./',
            },
            {
                command: 'jj-view.copyRemoteFileUrl',
                group: '7_remote@2',
                when: 'scmResourceState =~ /\\bjj\\.resource\\./',
            },
        ],
        'webview/context': [
            {
                command: 'jj-view.copyName',
                when: 'copyName',
                group: 'clipboard@1',
            },
            {
                command: 'jj-view.copyWorkspacePath',
                when: "webviewSection == 'workspace' && workspacePath",
                group: 'clipboard@2',
            },
            {
                command: 'jj-view.hideCommitAction.describe',
                when: "webviewSection == 'commitAction' && jj.actionId == 'describe' && jj.describeVisible",
                group: '9_visibility_1_hide',
            },
            {
                command: 'jj-view.toggleCommitAction.describe.on',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && jj.commitActionVisible.describe",
                group: '9_visibility_2_toggle@5',
            },
            {
                command: 'jj-view.toggleCommitAction.describe.off',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && !jj.commitActionVisible.describe",
                group: '9_visibility_2_toggle@5',
            },
            {
                command: 'jj-view.workspaceRefresh',
                when: "webviewSection == 'workspace'",
                group: '0_refresh@1',
            },
            {
                command: 'jj-view.workspaceUpdateStale',
                when: "webviewSection == 'workspace' && workspaceStale",
                group: '0_refresh@0',
            },
            {
                command: 'jj-view.workspaceForget',
                when: "webviewSection == 'workspace'",
                group: '1_workspace@1',
            },
            {
                command: 'jj-view.workspaceDelete',
                when: "webviewSection == 'workspace'",
                group: '1_workspace@2',
            },
            {
                command: 'jj-view.workspaceOpenInCurrentWindow',
                when: "webviewSection == 'workspace'",
                group: '2_workspace@1',
            },
            {
                command: 'jj-view.workspaceOpenInNewWindow',
                when: "webviewSection == 'workspace'",
                group: '2_workspace@2',
            },
            {
                command: 'jj-view.showMultiFileDiff',
                when: "webviewSection == 'commit' && !jj.isRoot",
                group: '1_inspect@10',
            },
            {
                command: 'jj-view.compareWithWorkingCopy',
                when: "webviewSection == 'commit' && !jj.isCurrentWorkingCopy",
                group: '1_inspect@20',
            },
            {
                command: 'jj-view.compareWithUploaded',
                when: "webviewSection == 'commit' && jj.canCompareWithUploaded",
                group: '1_inspect@30',
            },
            {
                command: 'jj-view.edit',
                when: "webviewSection == 'commit' && jj.canEdit",
                group: '2_edit@10',
            },
            {
                command: 'jj-view.describe',
                when: "webviewSection == 'commit' && jj.canDescribe",
                group: '2_edit@20',
            },
            {
                command: 'jj-view.graph.newChild',
                when: "webviewSection == 'commit' && jj.canNewChild",
                group: '3_create@10',
            },
            {
                command: 'jj-view.newBefore',
                when: "webviewSection == 'commit' && jj.canNewBefore",
                group: '3_create@20',
            },
            {
                command: 'jj-view.newAfter',
                when: "webviewSection == 'commit' && jj.canNewAfter",
                group: '3_create@30',
            },
            {
                command: 'jj-view.newMergeChange',
                when: "webviewSection == 'commit' && jj.canMerge",
                group: '3_create@40',
            },
            {
                command: 'jj-view.duplicate',
                when: "webviewSection == 'commit' && jj.canDuplicate",
                group: '3_create@50',
            },
            {
                command: 'jj-view.revert',
                when: "webviewSection == 'commit' && jj.canRevert",
                group: '3_create@60',
            },
            {
                command: 'jj-view.graph.squashIntoParent',
                when: "webviewSection == 'commit' && jj.canSquash",
                group: '4_rewrite@10',
            },
            {
                command: 'jj-view.graph.squashIntoAncestor',
                when: "webviewSection == 'commit' && jj.canSquash",
                group: '4_rewrite@20',
            },
            {
                command: 'jj-view.graph.squashDescendants',
                when: "webviewSection == 'commit' && jj.canSquashDescendants",
                group: '4_rewrite@30',
            },
            {
                command: 'jj-view.absorb',
                when: "webviewSection == 'commit' && jj.canAbsorb",
                group: '4_rewrite@40',
            },
            {
                command: 'jj-view.rebaseOntoSelected',
                when: "webviewSection == 'commit' && jj.canRebaseOnto",
                group: '4_rewrite@50',
            },
            {
                command: 'jj-view.simplifyParents',
                when: "webviewSection == 'commit' && jj.canSimplifyParents",
                group: '4_rewrite@60',
            },
            {
                command: 'jj-view.createTag',
                when: "webviewSection == 'commit'",
                group: '5_publish@10',
            },
            {
                command: 'jj-view.setBookmark',
                when: "webviewSection == 'commit'",
                group: '5_publish@20',
            },
            {
                command: 'jj-view.advanceBookmark',
                when: "webviewSection == 'commit'",
                group: '5_publish@30',
            },
            {
                command: 'jj-view.advanceBookmarkAndUpload',
                when: "webviewSection == 'commit' && jj.canUpload",
                group: '5_publish@40',
            },
            {
                command: 'jj-view.upload',
                when: "webviewSection == 'commit' && jj.canUpload",
                group: '5_publish@50',
            },
            {
                command: 'jj-view.uploadStack',
                when: "webviewSection == 'commit' && jj.canUpload && !config.jj-view.alwaysUploadStack && jj.codeForgeProvider != 'gerrit' && jj.codeForgeUploadModel != 'revision'",
                group: '5_publish@60',
            },
            {
                command: 'jj-view.abandon',
                when: "webviewSection == 'commit' && jj.canAbandon",
                group: '6_abandon@10',
            },
            {
                command: 'jj-view.abandonDescendants',
                when: "webviewSection == 'commit' && jj.canAbandonDescendants",
                group: '6_abandon@20',
            },
            {
                command: 'jj-view.pushRef',
                when: "(webviewSection == 'jj.bookmark' && !isRemoteBookmark) || (webviewSection == 'jj.tag' && !isRemoteTag)",
                group: '2_push@1',
            },
            {
                command: 'jj-view.pushRefToRemote',
                when: "(webviewSection == 'jj.bookmark' && !isRemoteBookmark) || (webviewSection == 'jj.tag' && !isRemoteTag)",
                group: '2_push@2',
            },
            {
                command: 'jj-view.renameBookmark',
                when: "webviewSection == 'jj.bookmark' && !isRemoteBookmark",
                group: '3_ref@1',
            },
            {
                command: 'jj-view.forgetRef',
                when: "(webviewSection == 'jj.bookmark' && !isRemoteBookmark) || (webviewSection == 'jj.tag' && !isRemoteTag)",
                group: '3_ref@2',
            },
            {
                command: 'jj-view.deleteTag',
                when: "webviewSection == 'jj.tag' && !isRemoteTag",
                group: '3_ref@3',
            },
            {
                command: 'jj-view.deleteBookmark',
                when: "webviewSection == 'jj.bookmark' && !isRemoteBookmark",
                group: '3_ref@3',
            },
            {
                command: 'jj-view.hideCommitAction.newChild',
                when: "webviewSection == 'commitAction' && jj.actionId == 'newChild' && jj.newChildVisible",
                group: '9_visibility_1_hide',
            },
            {
                command: 'jj-view.hideCommitAction.edit',
                when: "webviewSection == 'commitAction' && jj.actionId == 'edit' && jj.editVisible",
                group: '9_visibility_1_hide',
            },
            {
                command: 'jj-view.hideCommitAction.squash',
                when: "webviewSection == 'commitAction' && jj.actionId == 'squash' && jj.squashVisible",
                group: '9_visibility_1_hide',
            },
            {
                command: 'jj-view.hideCommitAction.abandon',
                when: "webviewSection == 'commitAction' && jj.actionId == 'abandon' && jj.abandonVisible",
                group: '9_visibility_1_hide',
            },
            {
                command: 'jj-view.toggleCommitAction.newChild.on',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && jj.commitActionVisible.newChild",
                group: '9_visibility_2_toggle@1',
            },
            {
                command: 'jj-view.toggleCommitAction.newChild.off',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && !jj.commitActionVisible.newChild",
                group: '9_visibility_2_toggle@1',
            },
            {
                command: 'jj-view.toggleCommitAction.edit.on',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && jj.commitActionVisible.edit",
                group: '9_visibility_2_toggle@2',
            },
            {
                command: 'jj-view.toggleCommitAction.edit.off',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && !jj.commitActionVisible.edit",
                group: '9_visibility_2_toggle@2',
            },
            {
                command: 'jj-view.toggleCommitAction.squash.on',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && jj.commitActionVisible.squash",
                group: '9_visibility_2_toggle@3',
            },
            {
                command: 'jj-view.toggleCommitAction.squash.off',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && !jj.commitActionVisible.squash",
                group: '9_visibility_2_toggle@3',
            },
            {
                command: 'jj-view.toggleCommitAction.abandon.on',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && jj.commitActionVisible.abandon",
                group: '9_visibility_2_toggle@4',
            },
            {
                command: 'jj-view.toggleCommitAction.abandon.off',
                when: "(webviewSection == 'commitAction' || webviewSection == 'commitActions') && !jj.commitActionVisible.abandon",
                group: '9_visibility_2_toggle@4',
            },
        ],
        'editor/title': [
            {
                command: 'jj-view.completeSquashRevision',
                group: 'navigation',
                when: "resourceFilename == 'SQUASH_MSG'",
            },
            {
                command: 'jj-view.enableDiffEditing',
                group: 'navigation',
                when: "resourceScheme == 'jj-view'",
            },
            {
                command: 'jj-view.disableDiffEditing',
                group: 'navigation',
                when: "resourceScheme == 'jj-edit'",
            },
            {
                command: 'jj-view.openFile',
                group: 'navigation',
                when: "resourceScheme == 'jj-view' || resourceScheme == 'jj-edit'",
            },
        ],
        'editor/title/context': [
            {
                command: 'workbench.action.closeActiveEditor',
                group: '1_close@1',
            },
            {
                command: 'workbench.action.closeOtherEditors',
                group: '1_close@2',
            },
            {
                command: 'workbench.action.closeEditorsToTheRight',
                group: '1_close@3',
            },
            {
                command: 'workbench.action.closeAllEditors',
                group: '1_close@4',
            },
            {
                command: 'jj-view.compareFileWith',
                group: 'jj-view@1',
                when: "resourceScheme == 'file'",
            },
            {
                command: 'jj-view.enableDiffEditing',
                group: 'jj-view@1',
                when: "resourceScheme == 'jj-view'",
            },
            {
                command: 'jj-view.disableDiffEditing',
                group: 'jj-view@1',
                when: "resourceScheme == 'jj-edit'",
            },
            {
                command: 'jj-view.openFile',
                group: 'jj-view@2',
                when: "resourceScheme == 'jj-view' || resourceScheme == 'jj-edit'",
            },
            {
                command: 'jj-view.viewFileAtRevision',
                group: 'jj-view@3',
                when: "resourceScheme == 'file'",
            },
            {
                command: 'jj-view.restoreFileFrom',
                group: 'jj-view@4',
                when: "resourceScheme == 'file'",
            },
        ],
        'editor/context': [
            {
                command: 'jj-view.squashSelectionIntoAncestor',
                group: 'jj-view',
                when: 'isInDiffEditor && jj.parentMutable',
            },
            {
                command: 'jj-view.addSelectionToChat',
                group: 'jj-view@0',
                when: 'ag.isSidecar',
            },
            {
                command: 'jj-view.squashSelectionIntoParent',
                group: 'jj-view@1',
                when: 'isInDiffEditor && jj.parentMutable',
            },
            {
                command: 'jj-view.compareFileWith',
                group: 'jj-view@2',
                when: "resourceScheme == 'file'",
            },
            {
                command: 'jj-view.viewFileAtRevision',
                group: 'jj-view@3',
                when: "resourceScheme == 'file'",
            },
            {
                command: 'jj-view.restoreFileFrom',
                group: 'jj-view@4',
                when: "resourceScheme == 'file'",
            },
            {
                command: 'jj-view.openFileOnRemote',
                group: 'jj-view_remote@1',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
            {
                command: 'jj-view.copyRemoteFileUrl',
                group: 'jj-view_remote@2',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
        ],
        'editor/lineNumber/context': [
            {
                command: 'jj-view.openFileOnRemote',
                group: 'jj-view_remote@1',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
            {
                command: 'jj-view.copyRemoteFileUrl',
                group: 'jj-view_remote@2',
                when: "jj.hasRepository && (resourceScheme == 'file' || resourceScheme == 'jj-view' || resourceScheme == 'jj-edit')",
            },
        ],
    },
};
