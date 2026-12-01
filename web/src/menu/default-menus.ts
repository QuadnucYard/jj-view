/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { contributes } from '../../../package.json';
import { GraphMenuManifestSchema } from '../../../src/core/menu/graph-menu-contributions';
import type { PackageJsonContributes } from '../../../src/core/menu/menu-types';

const graph = GraphMenuManifestSchema.parse({ contributes });

export const DEFAULT_PACKAGE_JSON_CONTRIBUTES: PackageJsonContributes = {
    commands: [
        ...graph.commands,
        { command: 'jj-view.graph.undo', title: 'Undo', category: 'JJ View', icon: '$(discard)' },
        { command: 'jj-view.graph.redo', title: 'Redo', category: 'JJ View', icon: '$(redo)' },
        { command: 'jj-view.graph.abandon', title: 'Abandon', category: 'JJ View', icon: '$(trash)' },
        {
            command: 'jj-view.graph.newMergeChange',
            title: 'New Merge Change',
            category: 'JJ View',
            icon: '$(git-merge)',
        },
        { command: 'jj-view.graph.newBefore', title: 'New Before', category: 'JJ View', icon: '$(arrow-small-down)' },
        {
            command: 'jj-view.graph.workspaceAdd',
            title: 'Add Workspace',
            category: 'JJ View',
            icon: '$(jj-icon-workspace-add)',
        },
        {
            command: 'jj-view.squashSelectionIntoAncestor',
            title: 'Squash Selection into Ancestor...',
            category: 'JJ View',
            icon: '$(jj-icon-squash-into)',
        },
        {
            command: 'jj-view.focusRepository',
            title: 'Show Repository in JJ Log',
            category: 'JJ View',
            icon: '$(eye)',
        },
        {
            command: 'jj-view.setDescription',
            title: 'Set Description',
            category: 'JJ View',
            icon: '$(edit)',
        },
        {
            command: 'jj-view.describePrompt',
            title: 'Set Description (Prompt)',
            category: 'JJ View',
            icon: '$(sparkle)',
        },
        {
            command: 'jj-view.focusDescriptionInput',
            title: 'Focus SCM Description Input',
            category: 'JJ View',
            icon: '$(edit)',
        },
        {
            command: 'jj-view.commit',
            title: 'Commit',
            category: 'JJ View',
            icon: '$(git-commit)',
        },
        {
            command: 'jj-view.commitPrompt',
            title: 'Commit (Prompt)',
            category: 'JJ View',
            icon: '$(sparkle)',
        },
        {
            command: 'jj-view.compareFileWith',
            title: 'Compare File with Revision...',
            category: 'JJ View',
            icon: '$(git-compare)',
        },
        {
            command: 'jj-view.viewFileAtRevision',
            title: 'View File at Revision...',
            category: 'JJ View',
        },
        {
            command: 'jj-view.restoreFileFrom',
            title: 'Restore File from Revision...',
            category: 'JJ View',
        },
        {
            command: 'jj-view.refresh',
            title: 'Refresh',
            category: 'JJ View',
            icon: '$(refresh)',
        },
        {
            command: 'jj-view.restore',
            title: 'Restore',
            category: 'JJ View',
            icon: '$(discard)',
        },
        {
            command: 'jj-view.squashRevisionIntoParent',
            title: 'Squash Revision into Parent',
            category: 'JJ View',
            icon: '$(arrow-down)',
        },
        {
            command: 'jj-view.squashRevisionIntoAncestor',
            title: 'Squash Revision into Ancestor...',
            category: 'JJ View',
            icon: '$(jj-icon-squash-into)',
        },
        {
            command: 'jj-view.openFile',
            title: 'Open File in Working Copy',
            category: 'JJ View',
            icon: '$(go-to-file)',
        },
        {
            command: 'jj-view.enableDiffEditing',
            title: 'Edit Revision File',
            category: 'JJ View',
            icon: '$(edit)',
        },
        {
            command: 'jj-view.disableDiffEditing',
            title: 'Switch Revision File to Read-Only',
            category: 'JJ View',
            icon: '$(lock)',
        },
        {
            command: 'jj-view.openChanges',
            title: 'Open Changes',
            category: 'JJ View',
            icon: '$(diff)',
        },
        {
            command: 'jj-view.copyRelativePath',
            title: 'Copy Relative Path',
            category: 'JJ View',
            icon: '$(copy)',
        },
        {
            command: 'jj-view.pickChange',
            title: 'Pick Change',
            category: 'JJ View',
        },
        {
            command: 'jj-view.undo',
            title: 'Undo',
            category: 'JJ View',
            icon: '$(discard)',
        },
        {
            command: 'jj-view.redo',
            title: 'Redo',
            category: 'JJ View',
            icon: '$(redo)',
        },
        {
            command: 'jj-view.prev',
            title: 'Previous Change',
            category: 'JJ View',
            icon: '$(arrow-down)',
        },
        {
            command: 'jj-view.next',
            title: 'Next Change',
            category: 'JJ View',
            icon: '$(arrow-up)',
        },
        {
            command: 'jj-view.squashSelectionIntoParent',
            title: 'Squash Selection into Parent',
            category: 'JJ View',
            icon: '$(arrow-down)',
        },
        {
            command: 'jj-view.openMergeEditor',
            title: 'Open Merge Editor',
            category: 'JJ View',
            icon: '$(git-merge)',
        },
        {
            command: 'jj-view.completeSquashRevision',
            title: 'Complete Squash Revision',
            category: 'JJ View',
            icon: '$(check)',
        },
        {
            command: 'jj-view.showDetails',
            title: 'Show Details',
            category: 'JJ View',
            icon: '$(list-selection)',
        },
        {
            command: 'jj-view.discardChange',
            title: 'Discard Change',
            category: 'JJ View',
            icon: '$(discard)',
        },
        {
            command: 'jj-view.squashHunkIntoParent',
            title: 'Squash Hunk into Parent',
            category: 'JJ View',
            icon: '$(repo-pull)',
        },
        {
            command: 'jj-view.squashFilesIntoChild',
            title: 'Squash File(s) into Child',
            category: 'JJ View',
            icon: '$(arrow-up)',
        },
        {
            command: 'jj-view.squashFilesIntoParent',
            title: 'Squash File(s) into Parent',
            category: 'JJ View',
            icon: '$(arrow-down)',
        },
        {
            command: 'jj-view.squashFilesIntoAncestor',
            title: 'Squash File(s) into Ancestor...',
            category: 'JJ View',
            icon: '$(jj-icon-squash-into)',
        },
        {
            command: 'jj-view.splitFilesBefore',
            title: 'Split into New Change Before',
            category: 'JJ View',
        },
        {
            command: 'jj-view.splitFilesAfter',
            title: 'Split into New Change After',
            category: 'JJ View',
        },
        {
            command: 'jj-view.sync',
            title: 'Sync',
            category: 'JJ View',
            icon: '$(sync)',
        },
        {
            command: 'jj-view.workspaceAdd',
            title: 'Add Workspace',
            category: 'JJ View',
            icon: '$(jj-icon-workspace-add)',
        },
        {
            command: 'jj-view.showProcessMonitor',
            title: 'Show Process Monitor',
            category: 'JJ View',
        },
        {
            command: 'jj-view.killProcess',
            title: 'Kill Specific JJ Process',
            category: 'JJ View',
        },
        {
            command: 'jj-view.killAllProcesses',
            title: 'Kill All Running JJ Processes',
            category: 'JJ View',
        },
        {
            command: 'jj-view.clearProcessHistory',
            title: 'Clear Process Monitor History',
            category: 'JJ View',
        },
        {
            command: 'jj-view.manageAuth',
            title: 'Manage Code Forge Authentication',
            category: 'JJ View',
            icon: '$(key)',
        },
        {
            command: 'jj-view.addSelectionToChat',
            title: 'Add Selection to Chat',
            category: 'JJ View',
            icon: '$(comment-discussion)',
        },
        {
            command: 'jj-view.showComments',
            title: 'Show Comments',
            category: 'JJ View',
        },
        {
            command: 'jj-view.ackComment',
            title: 'Ack',
            category: 'JJ View',
        },
        {
            command: 'jj-view.doneComment',
            title: 'Done',
            category: 'JJ View',
        },
        {
            command: 'jj-view.replyAndResolveComment',
            title: 'Reply & Resolve',
            category: 'JJ View',
        },
        {
            command: 'jj-view.replyComment',
            title: 'Reply',
            category: 'JJ View',
        },
        {
            command: 'jj-view.resolveCommentThread',
            title: 'Resolve Thread',
            category: 'JJ View',
            icon: '$(check)',
        },
        {
            command: 'jj-view.unresolveCommentThread',
            title: 'Unresolve Thread',
            category: 'JJ View',
            icon: '$(reply)',
        },
        {
            command: 'jj-view.copyUnresolvedComments',
            title: 'Copy Unresolved Comments',
            category: 'JJ View',
            icon: '$(copy)',
        },
        {
            command: 'workbench.action.closeActiveEditor',
            title: 'Close',
        },
        {
            command: 'workbench.action.closeOtherEditors',
            title: 'Close Others',
        },
        {
            command: 'workbench.action.closeEditorsToTheRight',
            title: 'Close to the Right',
        },
        {
            command: 'workbench.action.closeAllEditors',
            title: 'Close All',
        },
        {
            command: 'jj-view.openFileOnRemote',
            title: 'Open File on Remote',
            category: 'JJ View',
            icon: '$(link-external)',
        },
        {
            command: 'jj-view.copyRemoteFileUrl',
            title: 'Copy Remote File Link',
            category: 'JJ View',
            icon: '$(link)',
        },
    ],
    menus: {
        ...graph.menus,
        commandPalette: [
            { command: 'jj-view.copyName', when: 'false' },
            { command: 'jj-view.copyWorkspacePath', when: 'false' },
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
                command: 'jj-view.copyRelativePath',
                group: 'clipboard@1',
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
    },
};
