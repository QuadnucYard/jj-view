<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import {
    type CommitDetailsHostToWebviewMessage,
    CommitDetailsHostToWebviewMessageSchema,
    type CommitDetailsPayload,
    CommitDetailsPayloadSchema,
    type CommitDetailsToHostMessage,
    CommitDetailsToHostMessageSchema,
} from '../../host/ipc/commit-details-schemas';
import { t } from '../../l10n';
import { useRpcReceiver, useRpcSender } from '../transport/bridge.svelte';
import CommitDetails from './CommitDetails.svelte';

interface Props {
    initialCommit?: CommitDetailsPayload;
    timestampLocale?: string;
}

let { initialCommit, timestampLocale }: Props = $props();

function getInitialCommit(): CommitDetailsPayload | null {
    if (typeof document === 'undefined') {
        return null;
    }
    const scriptEl = document.getElementById('__INITIAL_STATE__');
    if (!scriptEl?.textContent) {
        return null;
    }
    try {
        const raw: unknown = JSON.parse(scriptEl.textContent);
        const parsed = CommitDetailsPayloadSchema.safeParse(raw);
        if (parsed.success) {
            return parsed.data;
        }
    } catch {
        // Fallback to null on parse failure
    }
    return null;
}

let detailsCommit = $state<CommitDetailsPayload | null>(initialCommit ?? getInitialCommit());
let isRefreshing = $state(false);
let isSwitchingFilesView = $state(false);

$effect(() => {
    if (initialCommit) {
        detailsCommit = initialCommit;
    }
});
const sender = useRpcSender<CommitDetailsToHostMessage>(CommitDetailsToHostMessageSchema);

const receiver = useRpcReceiver<CommitDetailsHostToWebviewMessage>(CommitDetailsHostToWebviewMessageSchema, {
    update: (payload) => {
        detailsCommit = payload;
    },
    changedFilesPresentation: (changedFilesPresentation) => {
        if (detailsCommit) {
            detailsCommit = { ...detailsCommit, changedFilesPresentation };
        }
    },
    saveComplete: ({ description }) => {
        if (detailsCommit) {
            detailsCommit = { ...detailsCommit, description };
        }
    },
    saveFailed: () => {},
    updateDescription: () => {},
});
const preferencesSender = useRpcSender<CommitDetailsToHostMessage>(CommitDetailsToHostMessageSchema, { receiver });

$effect(() => {
    void sender.webviewLoaded();
});
</script>

{#if !detailsCommit}
    <div class="loading-state">
        {t('Loading commit details...')}
    </div>
{:else}
    <CommitDetails
        changeId={detailsCommit.changeId || ''}
        changeIdShortest={detailsCommit.changeIdShortest}
        isDivergent={detailsCommit.isDivergent}
        changeIdOffset={detailsCommit.changeIdOffset}
        commitId={detailsCommit.commitId || ''}
        description={detailsCommit.description || ''}
        unsavedDraft={detailsCommit.unsavedDraft}
        files={detailsCommit.files || []}
        changedFilesPresentation={detailsCommit.changedFilesPresentation}
        {isSwitchingFilesView}
        onSetChangedFilesViewMode={async (mode) => {
            if (isSwitchingFilesView) {
                return;
            }
            isSwitchingFilesView = true;
            try {
                await preferencesSender.setChangedFilesViewMode({ mode });
            } catch {
                // The receiver also rejects outstanding requests when the tab unmounts.
            } finally {
                isSwitchingFilesView = false;
            }
        }}
        onSetChangedFilesFolderCollapsed={(paths, collapsed) => {
            void sender.setChangedFilesFolderCollapsed({ paths, collapsed });
        }}
        isLoadingFiles={detailsCommit.isLoadingFiles ?? false}
        isImmutable={detailsCommit.isImmutable || false}
        isEmpty={detailsCommit.isEmpty}
        isConflict={detailsCommit.isConflict}
        author={detailsCommit.author}
        committer={detailsCommit.committer}
        {timestampLocale}
        bookmarks={detailsCommit.bookmarks}
        repositoryBookmarks={detailsCommit.repositoryBookmarks}
        tags={detailsCommit.tags}
        titleWidthRuler={detailsCommit.titleWidthRuler}
        bodyWidthRuler={detailsCommit.bodyWidthRuler}
        minChangeIdLength={detailsCommit.minChangeIdLength}
        {isRefreshing}
        onRefresh={async () => {
            isRefreshing = true;
            try {
                await sender.refresh();
            } finally {
                isRefreshing = false;
            }
        }}
        codeForgeChange={detailsCommit.codeForgeChange}
        codeForgeNeedsUpload={detailsCommit.codeForgeNeedsUpload}
        descriptionModifiedFromRemote={detailsCommit.descriptionModifiedFromRemote}
        unuploadedFilePaths={detailsCommit.unuploadedFilePaths}
        onSave={(description) => {
            if (detailsCommit?.changeId) {
                void sender.saveDescription({ changeId: detailsCommit.changeId, description });
            }
        }}
        onOpenDiff={(file, isImmutable) => {
            if (detailsCommit?.changeId) {
                void sender.openDiff({ changeId: detailsCommit.changeId, file, isImmutable });
            }
        }}
        onOpenMultiDiff={() => {
            if (detailsCommit?.changeId) {
                void sender.openMultiDiff({ changeId: detailsCommit.changeId });
            }
        }}
        onCompareWithUploaded={() => {
            if (detailsCommit?.changeId) {
                void sender.openCompareWithUploaded({ changeId: detailsCommit.changeId });
            }
        }}
        onDescriptionChange={(description, selectionStart, selectionEnd) => {
            void sender.descriptionChanged({ description, selectionStart, selectionEnd });
        }}
        onSplitFiles={(paths, placement) => {
            if (detailsCommit?.changeId && paths.length > 0) {
                void sender.splitFiles({ changeId: detailsCommit.changeId, paths, placement });
            }
        }}
        onOpenFileOnRemote={(file) => {
            if (detailsCommit?.changeId) {
                void sender.openFileOnRemote({
                    changeId: detailsCommit.changeId,
                    path: file.path,
                    status: file.status,
                });
            }
        }}
        onCopyRemoteFileUrl={(file) => {
            if (detailsCommit?.changeId) {
                void sender.copyRemoteFileUrl({
                    changeId: detailsCommit.changeId,
                    path: file.path,
                    status: file.status,
                });
            }
        }}
        onCopyPath={(path, format) => {
            void sender.copyPath({ path, format });
        }}
    />
{/if}

<style>
    .loading-state {
        padding: 20px;
        color: var(--vscode-descriptionForeground);
    }
</style>

