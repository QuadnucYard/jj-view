<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { tick } from 'svelte';
import { LruCache } from '../../../utils/lru-cache';
import {
    type ActionPayload,
    type CommitAction,
    type GraphMenuContext,
    type LogViewHostToWebviewMessage,
    LogViewHostToWebviewMessageSchema,
    type LogViewPayload,
    type LogViewToHostMessage,
    LogViewToHostMessageSchema,
} from '../../host/ipc/log-view-schemas';
import type { JjLogEntry, JjWorkspace } from '../../jj-types';
import { type ContextMenuGroup, ContextMenuGroupsSchema } from '../../menu/menu-types';
import { BookmarkPill, TagPill } from '../common/components';
import { useRpcReceiver, useRpcSender } from '../transport/bridge.svelte';
import CommitDragPreview from './components/CommitDragPreview.svelte';
import CommitGraph from './components/CommitGraph.svelte';
import GraphContextMenu from './components/GraphContextMenu.svelte';
import RepositoryToolbar from './components/RepositoryToolbar.svelte';
import { DragManager } from './drag-manager.svelte';
import { findMatchingCommit } from './utils/commit-utils';
import { calculateNextSelection, hasImmutableSelection } from './utils/selection-utils';

interface Props {
    initialState?: LogViewPayload;
}

let { initialState }: Props = $props();

// svelte-ignore state_referenced_locally
let commits = $state<JjLogEntry[]>(initialState?.commits ?? []);
// svelte-ignore state_referenced_locally
let workspaces = $state<JjWorkspace[]>(initialState?.workspaces ?? []);
// svelte-ignore state_referenced_locally
let workspaceName = $state(initialState?.workspaceName);
// svelte-ignore state_referenced_locally
let trunkBookmark = $state(initialState?.trunkBookmark);
// svelte-ignore state_referenced_locally
let graphShowCommitId = $state(initialState?.graphShowCommitId ?? false);
// svelte-ignore state_referenced_locally
let minChangeIdLength = $state(initialState?.minChangeIdLength ?? 1);
// svelte-ignore state_referenced_locally
let theme = $state(initialState?.theme ?? 'default');
// svelte-ignore state_referenced_locally
let graphLabelAlignment = $state(initialState?.graphLabelAlignment ?? 'aligned');
// svelte-ignore state_referenced_locally
let loading = $state(initialState?.loading ?? initialState === undefined);
// svelte-ignore state_referenced_locally
let hasRepository = $state(initialState?.hasRepository ?? true);
// svelte-ignore state_referenced_locally
let errorMessage = $state<string | undefined>(initialState?.errorMessage);
let selectedCommitIds = $state<Set<string>>(new Set());
let rawHighlightQuery = $state<string | undefined>(undefined);
const highlightedCommit = $derived(findMatchingCommit(commits, rawHighlightQuery));
const highlightedCommitId = $derived(highlightedCommit?.change_id);
// svelte-ignore state_referenced_locally
let hiddenActions = $state<Set<CommitAction>>(new Set(initialState?.hiddenActions ?? []));
let repositoryFocus = $state<Extract<LogViewHostToWebviewMessage, { type: 'repositoryFocus' }>['payload']>();
// svelte-ignore state_referenced_locally
let repositoryPath = $state(initialState?.repositoryPath);
// svelte-ignore state_referenced_locally
let graphContextMenuEnabled = $state(initialState?.graphContextMenuEnabled ?? false);
let scrollContainer: HTMLDivElement | undefined;
const scrollPositions = new LruCache<string, number>({ maxEntries: 50 });
let pendingScrollRestore = false;

function scrollToCommit(changeId: string) {
    if (typeof document === 'undefined') {
        return;
    }
    const escaped = CSS.escape(changeId);
    const element = document.querySelector<HTMLElement>(`.commit-row[data-change-id="${escaped}"]`);
    if (element) {
        element.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
}

const sender = useRpcSender<LogViewToHostMessage>(LogViewToHostMessageSchema);

let overlayWidth = $state(0);
let overlayHeight = $state(0);
let viewportWidth = $state(0);
let viewportHeight = $state(0);

const overlayPos = $derived.by(() => {
    const item = dragManager.activeDragItem;
    if (!item || !overlayHeight) {
        return undefined;
    }
    const gap = 8;
    const { x, y } = dragManager.pointerPos;
    const maxLeft = viewportWidth - overlayWidth - gap;
    if (item.type !== 'commit') {
        return {
            left: Math.max(gap, Math.min(x - 10, maxLeft)),
            top: Math.max(gap, Math.min(y - 11, viewportHeight - overlayHeight - gap)),
        };
    }
    const target = dragManager.dropTargetBounds;
    const left = Math.max(gap, Math.min(x + gap, maxLeft));
    const below = (target?.bottom ?? y) + gap;
    if (below + overlayHeight <= viewportHeight - gap) {
        return { left, top: below };
    }
    const above = (target?.top ?? y) - overlayHeight - gap;
    if (above >= gap) {
        return { left, top: above };
    }
    return undefined;
});

const dragManager = new DragManager((item, target, modifier) => {
    if (item.type === 'tag') {
        const sourceCommit = commits.find((commit) =>
            commit.tags?.some((tag) => tag.name === item.name && !tag.remote),
        );
        if (!sourceCommit || sourceCommit.change_id === target.changeId) {
            return;
        }
        void sender.moveTag({ tag: item.name, targetChangeId: target.changeId });
        return;
    }

    if (item.type === 'bookmark') {
        const bookmarkName = item.name;
        const targetChangeId = target.changeId;

        const sourceCommit = commits.find((c) => c.bookmarks?.some((b) => b.name === bookmarkName && !b.remote));
        if (!sourceCommit || sourceCommit.change_id === targetChangeId) {
            return;
        }

        commits = commits.map((commit) => {
            let newBookmarks = commit.bookmarks || [];
            if (newBookmarks.some((b) => b.name === bookmarkName && !b.remote)) {
                newBookmarks = newBookmarks.filter((b) => b.name !== bookmarkName || b.remote);
            }
            if (commit.change_id === targetChangeId) {
                newBookmarks = [...newBookmarks, { name: bookmarkName }];
            }
            return { ...commit, bookmarks: newBookmarks };
        });

        void sender.moveBookmark({ bookmark: bookmarkName, targetChangeId });
        return;
    }

    if (item.type === 'commit') {
        const sourceChangeId = item.changeId;
        const targetChangeId = target.changeId;
        if (!targetChangeId || sourceChangeId === targetChangeId) {
            return;
        }

        const message = modifier.buildMessagePayload(sourceChangeId, targetChangeId);
        if (message.type === 'rebaseCommit') {
            void sender.rebaseCommit(message.payload);
        } else if (message.type === 'squashCommit') {
            void sender.squashCommit(message.payload);
        } else if (message.type === 'duplicateCommit') {
            void sender.duplicateCommit(message.payload);
        } else if (message.type === 'mergeCommit') {
            void sender.mergeCommit(message.payload);
        }
    }
});

$effect(() => {
    if (!dragManager.isDragging) {
        return;
    }
    document.body.style.userSelect = 'none';
    return () => {
        document.body.style.userSelect = '';
    };
});

const receiver = useRpcReceiver<LogViewHostToWebviewMessage>(LogViewHostToWebviewMessageSchema, {
    repositoryFocus: (state) => {
        repositoryFocus = state;
    },
    update: ({
        commits: newCommits,
        workspaces: newWorkspaces,
        workspaceName: newWorkspaceName,
        trunkBookmark: newTrunkBookmark,
        minChangeIdLength: minLen,
        theme: th,
        graphLabelAlignment: align,
        graphShowCommitId: showCommitId,
        hiddenActions: hidden,
        repositoryPath: nextPath,
        graphContextMenuEnabled: contextMenuEnabled,
        selectedCommitIds: selection,
        loading: isLoading,
        hasRepository: hasRepo,
        errorMessage: errMsg,
    }) => {
        graphContextMenuEnabled = contextMenuEnabled ?? false;
        if (nextPath !== repositoryPath) {
            if (repositoryPath && scrollContainer) {
                scrollPositions.set(repositoryPath, scrollContainer.scrollTop);
            }
            repositoryPath = nextPath;
            pendingScrollRestore = true;
            rawHighlightQuery = undefined;
        }
        if (selection) {
            selectedCommitIds = new Set(selection);
        }
        commits = newCommits;
        workspaces = newWorkspaces ?? [];
        workspaceName = newWorkspaceName;
        trunkBookmark = newTrunkBookmark;
        hasRepository = hasRepo ?? true;
        errorMessage = errMsg;
        if (minLen !== undefined) {
            minChangeIdLength = minLen;
        }
        if (th !== undefined) {
            theme = th;
        }
        if (align !== undefined) {
            graphLabelAlignment = align;
        }
        if (showCommitId !== undefined) {
            graphShowCommitId = showCommitId;
        }
        if (hidden !== undefined) {
            hiddenActions = new Set(hidden);
        }
        loading = isLoading ?? false;
        if (pendingScrollRestore && !loading) {
            pendingScrollRestore = false;
            const restorePath = repositoryPath;
            void tick().then(() => {
                if (scrollContainer && repositoryPath === restorePath) {
                    scrollContainer.scrollTop = restorePath ? (scrollPositions.get(restorePath) ?? 0) : 0;
                }
            });
        }

        if (!loading && selectedCommitIds.size > 0) {
            const validIds = Array.from(selectedCommitIds).filter((id) =>
                newCommits.some((c: JjLogEntry) => c.change_id === id),
            );

            if (validIds.length !== selectedCommitIds.size) {
                const newIds = new Set(validIds);
                selectedCommitIds = newIds;
                const hasImmutable = hasImmutableSelection(newIds, newCommits);
                void sender.selectionChange({
                    commitIds: validIds,
                    hasImmutableSelection: hasImmutable,
                });
            }
        }
    },
    updateHiddenActions: ({ hiddenActions: hidden }) => {
        hiddenActions = new Set(hidden);
    },
    panelClosed: ({ changeId }) => {
        if (selectedCommitIds.has(changeId) && selectedCommitIds.size === 1) {
            selectedCommitIds = new Set();
            void sender.selectionChange({
                commitIds: [],
                hasImmutableSelection: false,
            });
        }
    },
    setSelection: ({ ids }) => {
        // Host-driven selections are authoritative updates, not new user input.
        selectedCommitIds = new Set(ids);
    },
    setHighlight: ({ changeId }) => {
        rawHighlightQuery = changeId;
    },
});
const menuSender = useRpcSender<LogViewToHostMessage>(LogViewToHostMessageSchema, { receiver });

async function resolveGraphMenu(context: GraphMenuContext): Promise<readonly ContextMenuGroup[]> {
    const result = ContextMenuGroupsSchema.safeParse(await menuSender.getContextMenu({ context }));
    return result.success ? result.data : [];
}

function selectGraphMenuCommand(command: string, context: GraphMenuContext): void {
    void sender.runContextMenuCommand({ command, context });
}

$effect(() => {
    if (highlightedCommitId) {
        scrollToCommit(highlightedCommitId);
    }
});

$effect(() => {
    void sender.webviewLoaded();
});

function handleGraphAction(action: string, payload: ActionPayload) {
    if (action === 'select') {
        const multiSelect = payload.multiSelect ?? false;
        const newSelection =
            payload.preview === false
                ? new Set([payload.changeId])
                : calculateNextSelection(selectedCommitIds, payload.changeId, multiSelect);
        selectedCommitIds = newSelection;

        const commitIds = Array.from(newSelection);
        const hasImmutable = hasImmutableSelection(newSelection, commits);

        void sender.selectionChange({
            commitIds,
            hasImmutableSelection: hasImmutable,
        });

        if (newSelection.has(payload.changeId)) {
            void sender.getDetails(payload);
        }
        return;
    }

    if (action === 'showComments') {
        void sender.showComments({ changeId: payload.changeId });
        return;
    }

    if (action === 'new') {
        void sender.new();
        return;
    }
    if (action === 'newChild') {
        void sender.newChild(payload);
        return;
    }
    if (action === 'edit') {
        void sender.edit(payload);
        return;
    }
    if (action === 'describe') {
        void sender.describe(payload);
        return;
    }
    if (action === 'squash') {
        void sender.squash(payload);
        return;
    }
    if (action === 'abandon') {
        void sender.abandon(payload);
        return;
    }
    if (action === 'undo') {
        void sender.undo();
        return;
    }
    if (action === 'redo') {
        void sender.redo();
        return;
    }
    if (action === 'upload') {
        void sender.upload(payload);
        return;
    }
    if (action === 'compareWithUploaded') {
        void sender.compareWithUploaded(payload);
        return;
    }
    if (action === 'openCodeForge' && payload.url) {
        void sender.openCodeForge({ url: payload.url });
    }
}
</script>

<svelte:window
    bind:innerWidth={viewportWidth}
    bind:innerHeight={viewportHeight}
    onresize={dragManager.updateDropTarget}
    onkeydown={(e) => {
        dragManager.handleKeyDown(e);
        if (e.key === 'Escape' && !e.defaultPrevented) {
            if (dragManager.cancelDrag() || e.repeat) {
                return;
            }
            selectedCommitIds = new Set();
            void sender.selectionChange({
                commitIds: [],
                hasImmutableSelection: false,
            });
        }
    }}
    onkeyup={(e) => dragManager.handleKeyUp(e)}
    onblur={() => dragManager.handleWindowBlur()}
/>

{#if graphContextMenuEnabled && repositoryPath}
    {#key repositoryPath}
        <GraphContextMenu {repositoryPath} resolveMenu={resolveGraphMenu} selectCommand={selectGraphMenuCommand} />
    {/key}
{/if}

<div class="log-view" data-vscode-context={JSON.stringify({ graphRepositoryPath: repositoryPath })}>
{#if repositoryFocus}
    <RepositoryToolbar
        state={repositoryFocus}
        workspaces={workspaces.filter((workspace) => workspace.path && !workspace.missing)}
        {workspaceName}
        {graphShowCommitId}
        onSetGraphShowCommitId={(enabled) => { void sender.setGraphShowCommitId({ enabled }); }}
        onShowRepository={(path) => { void sender.showRepository({ path }); }}
        onShowWorkspace={(repositoryPath, name) => { void sender.showWorkspace({ repositoryPath, name }); }}
        onSetFollowEditor={(enabled) => { void sender.setFollowEditor({ enabled }); }}
    />
{/if}
{#if loading}
    <div class="loading-state" role="status" aria-live="polite">
        Loading changes...
    </div>
{:else if !hasRepository}
    <div class="status-scroll-container">
        <div class="log-status-state log-no-repo-state" data-testid="log-no-repo-state" role="status">
            <span class="codicon codicon-repo log-status-icon" aria-hidden="true"></span>
            <p class="log-status-title">No Jujutsu repository found in this workspace.</p>
        </div>
    </div>
{:else if errorMessage && commits.length === 0}
    <div class="status-scroll-container">
        <div class="log-status-state log-error-state" data-testid="log-error-state" role="alert">
            <span class="codicon codicon-error log-status-icon" aria-hidden="true"></span>
            <p class="log-status-title">Unable to load Jujutsu log</p>
            <p class="log-status-detail">{errorMessage}</p>
        </div>
    </div>
{:else}
    <div
        class="app-container theme-{theme}"
        style="--commit-left-padding: 6px;"
    >
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="scroll-container"
            bind:this={scrollContainer}
            onscroll={dragManager.updateDropTarget}
            onclick={(e) => {
                if (e.target === e.currentTarget) {
                    selectedCommitIds = new Set();
                    void sender.selectionChange({
                        commitIds: [],
                        hasImmutableSelection: false,
                    });
                }
            }}
        >
            <CommitGraph
                {commits}
                {workspaces}
                {trunkBookmark}
                onAction={handleGraphAction}
                {selectedCommitIds}
                {highlightedCommitId}
                {minChangeIdLength}
                {graphLabelAlignment}
                {graphShowCommitId}
                {theme}
                {hiddenActions}
                {dragManager}
            />
        </div>

        <!-- Floating Drag Preview Overlay -->
        {#if dragManager.activeDragItem}
            <div
                bind:offsetWidth={overlayWidth}
                bind:offsetHeight={overlayHeight}
                class="drag-preview-overlay"
                style:left={overlayPos ? `${overlayPos.left}px` : '0px'}
                style:top={overlayPos ? `${overlayPos.top}px` : '0px'}
                style:visibility={overlayPos ? undefined : 'hidden'}
            >
                {#if dragManager.activeDragItem.type === 'bookmark'}
                    <div class="bookmark-preview-wrapper">
                        <BookmarkPill
                            bookmark={{ name: dragManager.activeDragItem.name }}
                            syncedRemotes={dragManager.activeDragItem.syncedRemotes}
                            trunk={dragManager.activeDragItem.trunk}
                        />
                    </div>
                {:else if dragManager.activeDragItem.type === 'tag'}
                    <div class="bookmark-preview-wrapper">
                        <TagPill tag={{ name: dragManager.activeDragItem.name }} />
                    </div>
                {:else if dragManager.activeDragItem.type === 'commit'}
                    <CommitDragPreview
                        commit={dragManager.activeDragItem}
                        activeModifier={dragManager.activeModifier}
                        {minChangeIdLength}
                    />
                {/if}
            </div>
        {/if}
    </div>
{/if}

</div>

<style>
    .log-view {
        display: flex;
        flex-direction: column;
        height: 100%;
        overflow: hidden;
    }
    .loading-state {
        padding: 20px;
        color: var(--vscode-descriptionForeground);
    }

    .status-scroll-container {
        flex: 1 1 0;
        min-height: 0;
        height: 100%;
        overflow-y: auto;
        overflow-x: hidden;
    }

    .log-status-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 20px 16px;
        margin: 0;
        text-align: center;
        color: var(--vscode-descriptionForeground);
        font-family: var(--vscode-font-family);
        font-size: var(--vscode-font-size);
        line-height: 1.4;
    }

    .log-status-icon.codicon {
        font-size: 24px;
        color: var(--vscode-icon-foreground, var(--vscode-descriptionForeground));
        opacity: 0.85;
    }

    .log-status-title {
        margin: 0;
        color: var(--vscode-descriptionForeground);
        font-size: var(--vscode-font-size);
    }

    .log-error-state .log-status-icon.codicon {
        color: var(--vscode-errorForeground, var(--vscode-descriptionForeground));
        opacity: 1;
    }

    .log-error-state .log-status-title {
        color: var(--vscode-errorForeground, var(--vscode-descriptionForeground));
        font-weight: 600;
    }

    .log-status-detail {
        margin: 0;
        max-width: 100%;
        color: var(--vscode-descriptionForeground);
        font-size: 12px;
        overflow-wrap: anywhere;
        word-break: break-word;
    }

    .app-container {
        display: flex;
        flex-direction: column;
        flex: 1 1 0;
        height: 100%;
        width: 100%;
        min-height: 0;
        overflow: hidden;
    }

    .scroll-container {
        flex: 1 1 0;
        min-height: 0;
        height: 100%;
        overflow: auto;
        min-height: 0;
    }

    .drag-preview-overlay {
        position: fixed;
        width: max-content;
        max-width: calc(100vw - 16px);
        pointer-events: none;
        z-index: 10000;
        will-change: left, top;
    }

    .bookmark-preview-wrapper {
        display: flex;
        cursor: grabbing;
        opacity: 1;
        box-shadow: 0 4px 8px color-mix(in srgb, var(--vscode-widget-shadow, var(--vscode-foreground)) 20%, transparent);
    }
</style>
