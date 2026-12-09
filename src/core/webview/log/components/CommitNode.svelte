<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { isRootCommit } from '../../../../utils/jj-utils';
import type { ActionPayload, CommitAction } from '../../../host/ipc/log-view-schemas';
import type { JjBookmark, JjLogEntry, JjWorkspace } from '../../../jj-types';
import { t } from '../../../l10n';
import { BookmarkPill, IconButton, TagPill, WorkspacePill } from '../../common/components';
import { getPillAge } from '../../common/utils/pill-age';
import { getRefBadges, getTrunkBadge } from '../../common/utils/ref-badges';
import type { DragManager } from '../drag-manager.svelte';
import { type BookmarkCounterparts, getGraphBookmarkBadges } from '../utils/bookmark-badges';
import { formatCommitTooltip } from '../utils/commit-tooltip';
import { computeCommitActions } from '../utils/commit-utils';
import {
    computePillBudget,
    type MeasureText,
    type PillItemSpec,
    type PillPlanEntry,
    planPills,
} from '../utils/pill-layout';
import DraggableBookmark from './DraggableBookmark.svelte';
import DraggableTag from './DraggableTag.svelte';

interface Props {
    commit: JjLogEntry;
    bookmarkCounterparts?: ReadonlyMap<string, BookmarkCounterparts>;
    trunkBookmarks?: readonly JjBookmark[];
    now: number;
    workspacesByName?: ReadonlyMap<string, JjWorkspace>;
    /** Workspace the graph is showing; its chip reads as the current one. */
    currentWorkspaceName?: string;
    onClick: (modifiers: { multiSelect: boolean; preview?: boolean }) => void;
    onAction: (action: string, payload: ActionPayload) => void;
    isSelected?: boolean;
    isHighlighted?: boolean;
    selectionCount: number;
    hasImmutableSelection: boolean;
    idDisplayLength: number;
    commitIdDisplayLength: number;
    graphShowCommitId?: boolean;
    hiddenActions?: Set<CommitAction>;
    dragManager: DragManager;
    descendantCount?: number;
}

let {
    commit,
    bookmarkCounterparts,
    trunkBookmarks,
    now,
    workspacesByName,
    currentWorkspaceName,
    onClick,
    onAction,
    isSelected = false,
    isHighlighted = false,
    selectionCount,
    hasImmutableSelection,
    idDisplayLength,
    commitIdDisplayLength,
    graphShowCommitId = false,
    hiddenActions = new Set(),
    dragManager,
    descendantCount = 0,
}: Props = $props();

let isHovered = $state(false);

const isImmutable = $derived(commit.is_immutable || false);
const isRoot = $derived(isRootCommit(commit));
const isCurrentWorkingCopy = $derived(commit.is_current_working_copy);
const isConflict = $derived(commit.conflict);
const isEmpty = $derived(commit.is_empty);
const codeForgeChange = $derived(commit.codeForgeChange);

function formatCommentButtonTitle(unresolved: number, drafts: number): string {
    if (drafts <= 0) {
        return unresolved === 1
            ? t('{0} Unresolved Comment (Click to view)', unresolved)
            : t('{0} Unresolved Comments (Click to view)', unresolved);
    }
    if (unresolved === 1) {
        return drafts === 1
            ? t('{0} Unresolved Comment ({1} draft note) (Click to view)', unresolved, drafts)
            : t('{0} Unresolved Comment ({1} draft notes) (Click to view)', unresolved, drafts);
    }
    return drafts === 1
        ? t('{0} Unresolved Comments ({1} draft note) (Click to view)', unresolved, drafts)
        : t('{0} Unresolved Comments ({1} draft notes) (Click to view)', unresolved, drafts);
}

const commentButtonState = $derived.by(() => {
    if (!codeForgeChange) {
        return undefined;
    }
    const unresolved = Math.max(0, codeForgeChange.unresolvedComments || 0);
    const drafts = Math.max(0, codeForgeChange.draftComments || 0);
    const responses = Math.max(0, codeForgeChange.draftResponses || 0);
    const addressed = Math.max(0, codeForgeChange.addressedThreads ?? responses);

    if (unresolved === 0 && drafts === 0 && responses === 0) {
        return undefined;
    }

    if (unresolved === 0) {
        const totalDrafts = drafts + responses;
        return {
            icon: 'codicon-edit',
            badge: `${totalDrafts}`,
            title:
                totalDrafts === 1
                    ? t('{0} Draft Comment (Click to view)', totalDrafts)
                    : t('{0} Draft Comments (Click to view)', totalDrafts),
            allDrafted: true,
        };
    }

    if (addressed >= unresolved) {
        return {
            icon: 'codicon-comment-discussion',
            badge: `${unresolved} ✎`,
            title:
                unresolved === 1
                    ? t('{0} Unresolved Comment (Addressed in draft) (Click to view)', unresolved)
                    : t('{0} Unresolved Comments (All addressed in draft) (Click to view)', unresolved),
            allDrafted: true,
        };
    }

    if (addressed > 0) {
        return {
            icon: 'codicon-comment-discussion',
            badge: `${unresolved} (${addressed}✎)`,
            title:
                unresolved === 1
                    ? t('{0} Unresolved Comment ({1} addressed in draft) (Click to view)', unresolved, addressed)
                    : t('{0} Unresolved Comments ({1} addressed in draft) (Click to view)', unresolved, addressed),
            allDrafted: false,
        };
    }

    return {
        icon: 'codicon-comment-discussion',
        badge: `${unresolved}`,
        title: formatCommentButtonTitle(unresolved, drafts),
        allDrafted: false,
    };
});

const actionsInfo = $derived(
    computeCommitActions(commit, hiddenActions, isSelected, selectionCount, hasImmutableSelection),
);
const visibleActions = $derived(actionsInfo.visibleActions);
const vscodeContext = $derived(actionsInfo.vscodeContext);

const isOver = $derived(dragManager.activeDropTarget?.changeId === commit.change_id);
const isDraggingThis = $derived(
    dragManager.activeDragItem?.type === 'commit' && dragManager.activeDragItem.changeId === commit.change_id,
);

// Background color computation
const backgroundColor = $derived.by(() => {
    if (isSelected) {
        if (isConflict) {
            return 'color-mix(in srgb, var(--vscode-list-inactiveSelectionBackground), var(--vscode-charts-red) 20%)';
        }
        return 'var(--vscode-list-inactiveSelectionBackground)';
    }
    if (isHovered || isOver || isHighlighted) {
        if (isConflict) {
            return 'color-mix(in srgb, transparent, var(--vscode-charts-red) 20%)';
        }
        if (commit.is_divergent) {
            return 'color-mix(in srgb, transparent, var(--vscode-charts-purple) 20%)';
        }
        return 'var(--vscode-list-hoverBackground)';
    }
    if (isConflict) {
        return 'color-mix(in srgb, transparent, var(--vscode-charts-red) 10%)';
    }
    if (commit.is_divergent) {
        return 'color-mix(in srgb, transparent, var(--vscode-charts-purple) 10%)';
    }
    return undefined;
});

const isValidDropTarget = $derived(isOver && !isDraggingThis);
const dropColor = $derived(dragManager.activeModifier?.accentColor || 'var(--vscode-list-activeSelectionForeground)');
const isInsertAfter = $derived(dragManager.activeModifier?.id.startsWith('insert-after') ?? false);
const isInsertBefore = $derived(dragManager.activeModifier?.id.startsWith('insert-before') ?? false);
const isInsertModifier = $derived(isInsertAfter || isInsertBefore);

// Outline computation for drop target
const outline = $derived.by(() => {
    if (isValidDropTarget && dragManager.activeDragItem?.type === 'commit') {
        if (isInsertModifier) {
            return undefined;
        }
        return `2px dashed ${dropColor}`;
    }
    return undefined;
});

const textOpacity = $derived(isDraggingThis ? 0.5 : 1);
const fontStyle = $derived(isImmutable ? 'italic' : 'normal');

const descriptionFull = $derived.by(() => {
    if (isRoot) {
        return 'root()';
    }
    const desc = commit.description.trim() || t('(no description)');
    if (isEmpty) {
        return `${t('(empty)')} ${desc}`;
    }
    return desc;
});
const descriptionFirstLine = $derived(descriptionFull.split('\n')[0]);
const commitTooltip = $derived(formatCommitTooltip(commit));
const pillAge = $derived(getPillAge(commit.committer.timestamp, now));

// Change ID parts
const [idPart, offsetPart] = $derived(commit.change_id.split('/'));
const shortId = $derived(commit.change_id_shortest);
const hasShortId = $derived(shortId && idPart.startsWith(shortId));

const tagBadges = $derived(getRefBadges(commit.tags));

const activeTag = $derived(dragManager.activeDragItem?.type === 'tag' ? dragManager.activeDragItem.name : null);

const activeBookmark = $derived(dragManager.activeDragItem?.type === 'bookmark' ? dragManager.activeDragItem : null);
const bookmarkDropName = $derived(
    isOver && activeBookmark && !commit.bookmarks?.some((ref) => ref.name === activeBookmark.name && !ref.remote)
        ? activeBookmark.name
        : undefined,
);
const commitBookmarkBadges = $derived(getGraphBookmarkBadges(commit.bookmarks, bookmarkCounterparts));
const bookmarkBadges = $derived(
    bookmarkDropName
        ? getGraphBookmarkBadges([...(commit.bookmarks ?? []), { name: bookmarkDropName }], bookmarkCounterparts)
        : commitBookmarkBadges,
);
const trunkBadge = $derived(trunkBookmarks ? getTrunkBadge(commitBookmarkBadges, trunkBookmarks) : undefined);
// The trunk() revision is marked independently of any trunk bookmark it carries.
const isTrunkRevision = $derived(trunkBookmarks !== undefined);

type BookmarkBadge = (typeof bookmarkBadges)[number];
type TagBadge = (typeof tagBadges)[number];

/*
 * Reference chips are one ordered list, so display order and the space
 * allocation can be reasoned about independently:
 *   display order  workspace -> trunk -> bookmark -> tag
 *   rank           who survives when the row cannot hold every chip
 */
interface WorkspaceItem {
    type: 'workspace';
    key: string;
    rank: number;
    order: number;
    name: string;
    workspace: string;
    path?: string;
    stale?: boolean;
    missing?: boolean;
    current: boolean;
}
interface BookmarkItem {
    type: 'bookmark';
    key: string;
    rank: number;
    order: number;
    name: string;
    badge: BookmarkBadge;
    trunk?: TrunkPill;
}
interface TagItem {
    type: 'tag';
    key: string;
    rank: number;
    order: number;
    name: string;
    badge: TagBadge;
}
type PillItem = WorkspaceItem | BookmarkItem | TagItem;

function pillDisplayName(item: PillItem): string {
    if (item.type === 'workspace') {
        return `${item.name}@`;
    }
    const ref = item.badge.ref;
    return ref.remote ? `${ref.name}@${ref.remote}` : ref.name;
}

const pillItems = $derived.by<PillItem[]>(() => {
    const items: PillItem[] = [];
    for (const workspace of commit.working_copies ?? []) {
        const info = workspacesByName?.get(workspace);
        const current = workspace === currentWorkspaceName;
        const anomaly = Boolean(info?.stale || info?.missing);
        items.push({
            type: 'workspace',
            key: `workspace:${workspace}`,
            rank: current ? 0 : anomaly ? 1 : 3,
            order: 0,
            name: workspace,
            workspace,
            path: info?.path,
            stale: info?.stale,
            missing: info?.missing,
            current,
        });
    }
    for (const badge of bookmarkBadges) {
        const isTrunk = trunkBadge?.ref === badge.ref;
        const remoteOnly = Boolean(badge.ref.remote);
        const anomaly = Boolean(badge.ref.conflict || badge.unsyncedRemotes?.length);
        items.push({
            type: 'bookmark',
            key: `bookmark:${badge.ref.name}:${badge.ref.remote ?? ''}`,
            rank: anomaly ? 1 : isTrunk ? 2 : remoteOnly ? 6 : 4,
            order: isTrunk ? 1 : 2,
            name: badge.ref.name,
            badge,
            trunk: isTrunk ? trunkBadge?.trunk : undefined,
        });
    }
    for (const badge of tagBadges) {
        items.push({
            type: 'tag',
            key: `tag:${badge.ref.name}:${badge.ref.remote ?? ''}`,
            rank: badge.ref.remote ? 6 : 5,
            order: 3,
            name: badge.ref.name,
            badge,
        });
    }
    return items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
});

/*
 * Text widths are measured once per render from the real font, then the
 * planner decides each chip's level and width. Nothing here touches layout:
 * the browser still owns the final pixels.
 */
let measureContext: CanvasRenderingContext2D | null = null;
/** Fonts are read from the rendered chips so measurement matches the theme. */
let labelFont = $state<string | undefined>();
let remoteFont = $state<string | undefined>();
let subjectFont = $state<string | undefined>();

const measureText: MeasureText = (text, fontPx, weight) => {
    if (typeof document === 'undefined') {
        return text.length * fontPx * 0.55;
    }
    measureContext ??= document.createElement('canvas').getContext('2d');
    if (!measureContext) {
        return text.length * fontPx * 0.55;
    }
    const font = fontPx >= 11 ? labelFont : remoteFont;
    measureContext.font = font ?? `${weight} ${fontPx}px -apple-system, "Segoe UI", sans-serif`;
    return measureContext.measureText(text).width;
};

function fontSpec(style: CSSStyleDeclaration, fallbackWeight: number, fallbackSize: number): string {
    const size = Number.parseFloat(style.fontSize) || fallbackSize;
    const weight = Number.parseFloat(style.fontWeight) || fallbackWeight;
    return `${weight} ${size}px ${style.fontFamily || 'sans-serif'}`;
}

$effect(() => {
    if (typeof document === 'undefined' || (labelFont && subjectFont)) {
        return;
    }
    const label = labelFont ? undefined : document.querySelector('.pills-group .pill-label');
    if (label) {
        const labelStyle = getComputedStyle(label);
        labelFont = fontSpec(labelStyle, 500, 11.5);
        const remote = document.querySelector('.pills-group .pill-remote');
        remoteFont = remote ? fontSpec(getComputedStyle(remote), 500, 10) : `500 10px ${labelStyle.fontFamily}`;
    }
    const subject = subjectFont ? undefined : document.querySelector('.commit-row .commit-desc');
    if (subject) {
        subjectFont = fontSpec(getComputedStyle(subject), 400, 13);
    }
});

/** The remote qualifier the chip will display, merged the way its pill does. */
function pillRemote(item: PillItem): string | undefined {
    if (item.type === 'workspace') {
        return undefined;
    }
    const ref = item.badge.ref;
    if (ref.remote) {
        return ref.remote;
    }
    // Only a shared trunk bookmark shows its remote next to the name; plain
    // local bookmarks keep it in the tooltip, exactly as the pill does.
    if (!item.trunk) {
        return undefined;
    }
    const synced = item.badge.syncedRemotes;
    if (synced.length === 0) {
        return item.trunk.remote;
    }
    return item.trunk.remote ?? (synced.length === 1 ? synced[0] : `{${[...synced].sort().join(',')}}`);
}

function hasPillStatus(item: PillItem): boolean {
    if (item.type === 'workspace') {
        return Boolean(item.stale || item.missing);
    }
    return Boolean(item.badge.ref.conflict || ('unsyncedRemotes' in item.badge && item.badge.unsyncedRemotes?.length));
}

const pillSpecs = $derived.by<PillItemSpec[]>(() =>
    pillItems.map((item) => ({
        key: item.key,
        kind: item.type === 'workspace' ? 'workspace' : item.trunk ? 'trunk' : item.type,
        name: item.type === 'workspace' ? item.name : item.badge.ref.name,
        remote: pillRemote(item),
        rank: item.rank,
        order: item.order,
        status: hasPillStatus(item),
        suffix: item.type === 'workspace' ? '@' : undefined,
    })),
);

/** Width the subject would take if nothing constrained it. */
const subjectNaturalWidth = $derived.by(() => {
    if (!subjectFont || typeof document === 'undefined') {
        return estimateTextFallback(descriptionFirstLine);
    }
    measureContext ??= document.createElement('canvas').getContext('2d');
    if (!measureContext) {
        return estimateTextFallback(descriptionFirstLine);
    }
    measureContext.font = subjectFont.replace(/^\d+/, isCurrentWorkingCopy ? '700' : '400');
    return measureContext.measureText(descriptionFirstLine).width;
});

function estimateTextFallback(text: string): number {
    return text.length * 13 * 0.55;
}

let rowWidth = $state(0);
let overflowOpen = $state(false);

const pillBudget = $derived(computePillBudget(rowWidth, subjectNaturalWidth));
const pillPlan = $derived(planPills(pillSpecs, pillBudget, measureText));
const pillItemsByKey = $derived(new Map(pillItems.map((item) => [item.key, item])));
const pillPlanByKey = $derived(new Map(pillPlan.visible.map((entry) => [entry.key, entry])));
const visiblePills = $derived(
    pillPlan.visible.flatMap((entry) => {
        const item = pillItemsByKey.get(entry.key);
        return item ? [{ item, entry }] : [];
    }),
);
const hiddenPills = $derived(pillItems.filter((item) => !pillPlanByKey.has(item.key)));

// A collapse that empties itself must not leave a panel open.
$effect(() => {
    if (hiddenPills.length === 0) {
        overflowOpen = false;
    }
});
</script>

{#snippet renderPill(item: PillItem, entry?: PillPlanEntry)}
    {@const chipStyle = entry
        ? `--pill-max-width: ${Math.ceil(entry.width) + 2}px`
        : undefined}
    {#if item.type === 'workspace'}
        <WorkspacePill
            workspace={item.workspace}
            path={item.path}
            stale={item.stale}
            missing={item.missing}
            current={item.current}
            age={pillAge}
            plannedLabel={entry?.label}
            style={chipStyle}
        />
    {:else if item.type === 'bookmark'}
        {#if !item.badge.ref.remote && item.badge.ref.name === bookmarkDropName}
            <BookmarkPill
                bookmark={item.badge.ref}
                syncedRemotes={item.badge.syncedRemotes}
                unsyncedRemotes={item.badge.unsyncedRemotes}
                style="opacity: 0.7; background-color: transparent; border-style: dashed;"
            />
        {:else}
            <DraggableBookmark
                bookmark={item.badge.ref}
                syncedRemotes={item.badge.syncedRemotes}
                unsyncedRemotes={item.badge.unsyncedRemotes}
                trunk={item.trunk}
                age={pillAge}
                plannedLabel={entry?.label}
                style={chipStyle}
                {dragManager}
            />
        {/if}
    {:else}
        <DraggableTag
            tag={item.badge.ref}
            syncedRemotes={item.badge.syncedRemotes}
            age={pillAge}
            plannedLabel={entry?.label}
            style={chipStyle}
            {dragManager}
        />
    {/if}
{/snippet}

{#snippet renderBookmarks()}
    {#each bookmarkBadges as badge (JSON.stringify([badge.ref.name, badge.ref.remote ?? null]))}
        {#if !badge.ref.remote && badge.ref.name === bookmarkDropName}
            <BookmarkPill
                bookmark={badge.ref}
                syncedRemotes={badge.syncedRemotes}
                unsyncedRemotes={badge.unsyncedRemotes}
                style="opacity: 0.7; background-color: transparent; border-style: dashed;"
            />
        {:else}
            <DraggableBookmark
                bookmark={badge.ref}
                syncedRemotes={badge.syncedRemotes}
                unsyncedRemotes={badge.unsyncedRemotes}
                trunk={trunkBadge?.ref === badge.ref ? trunkBadge.trunk : undefined}
                age={pillAge}
                {dragManager}
            />
        {/if}
    {/each}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
    class="commit-row"
    class:working-copy={isCurrentWorkingCopy}
    role="option"
    aria-selected={isSelected}
    tabindex="0"
    data-change-id={commit.change_id}
    data-selected={isSelected}
    data-highlighted={isHighlighted}
    data-hovered={isHovered}
    data-vscode-context={JSON.stringify(vscodeContext)}
    style:background-color={backgroundColor}
    style:outline={outline}
    style:opacity={textOpacity}
    use:dragManager.draggable={() =>
        isRoot
            ? null
            : {
                  type: 'commit',
                  changeId: commit.change_id,
                  description: commit.description,
                  change_id_shortest: commit.change_id_shortest,
                  descendantCount,
              }}
    use:dragManager.droppable={() => commit.change_id}
    onclick={(e) => {
        e.stopPropagation();
        const multiSelect = e.ctrlKey || e.metaKey;
        onClick({ multiSelect, preview: e.detail >= 2 ? false : undefined });
    }}
    onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick({ multiSelect: e.ctrlKey || e.metaKey });
        }
    }}
    onmouseenter={() => (isHovered = true)}
    onmouseleave={() => (isHovered = false)}
>
    {#if isValidDropTarget && dragManager.activeDragItem?.type === 'commit'}
        {#if isInsertAfter}
            <div class="drop-indicator-line top" style:--drop-color={dropColor}></div>
        {:else if isInsertBefore}
            <div class="drop-indicator-line bottom" style:--drop-color={dropColor}></div>
        {/if}
    {/if}
    <!-- Left Column: ID and Actions -->
    <span
        class="id-actions-area"
        style:min-width={`${idDisplayLength}ch`}
    >
        <!-- Always render ID to maintain layout stability -->
        <span
            class="commit-id"
            style:color={isImmutable
                ? 'var(--vscode-descriptionForeground)'
                : 'var(--vscode-gitDecoration-addedResourceForeground)'}
        >
            {#if hasShortId && shortId}
                <span style:font-weight="bold">{shortId}</span>
                {#if idPart.length > shortId.length}
                    <span style:opacity="0.6">
                        {idPart.substring(shortId.length, idDisplayLength)}
                    </span>
                {/if}
            {:else}
                {idPart.substring(0, idDisplayLength)}
            {/if}
            {#if offsetPart}
                <span
                    style:color={commit.is_hidden
                        ? 'var(--vscode-descriptionForeground)'
                        : 'var(--vscode-charts-purple)'}
                >
                    /{offsetPart}
                </span>
            {/if}
            {#if isTrunkRevision}
                <span
                    class="trunk-revision-marker"
                    role="img"
                    aria-label={t('Trunk revision')}
                    title={t('Trunk revision')}
                >
                    <span class="codicon codicon-git-branch" aria-hidden="true"></span>
                </span>
            {/if}
        </span>

        {#if graphShowCommitId && commit.commit_id_shortest}
            <span class="git-commit-id" title={`Git commit ID: ${commit.commit_id}`}
                style:min-width={`${commitIdDisplayLength}ch`}>
                <span class="git-commit-prefix" style:font-weight="bold">{commit.commit_id_shortest}</span>
                {#if commit.commit_id.length > commit.commit_id_shortest.length}
                    <span style:opacity="0.6">{commit.commit_id.substring(commit.commit_id_shortest.length, commitIdDisplayLength)}</span>
                {/if}
            </span>
        {/if}

    </span>

    <!-- Right Column: Description, Bookmarks, Code Forge Info -->
    <div class="right-column">
        <!-- Description & Bookmarks -->
        <div class="desc-row" bind:clientWidth={rowWidth}>
            <!-- Reference chips sit between the change ID and the subject. -->
            <!-- Display order follows the graph layout lab: workspace, bookmark, tag. -->
            <span class="pills-group">
                {#each visiblePills as { item, entry } (item.key)}
                    {@render renderPill(item, entry)}
                {/each}

                {#if hiddenPills.length > 0}
                    <button
                        type="button"
                        class="pill-overflow"
                        data-testid="pill-overflow"
                        title={hiddenPills.map(pillDisplayName).join(', ')}
                        data-hidden-refs={hiddenPills.map(pillDisplayName).join('\n')}
                        aria-label={t('Show {0} more references', hiddenPills.length)}
                        aria-expanded={overflowOpen}
                        onclick={(e) => {
                            e.stopPropagation();
                            overflowOpen = !overflowOpen;
                        }}
                        onkeydown={(e) => {
                            if (e.key === 'Escape') {
                                overflowOpen = false;
                            }
                        }}
                    >
                        +{hiddenPills.length}
                    </button>
                {/if}

                {#if overflowOpen && hiddenPills.length > 0}
                    <!-- Expanded references overlay the list; the row never grows. -->
                    <div class="pill-overflow-panel" role="group" aria-label={t('Hidden references')}>
                        {#each hiddenPills as item (item.key)}
                            {@render renderPill(item)}
                        {/each}
                    </div>
                {/if}

                {#if isOver && activeTag && !commit.tags?.some((tag) => tag.name === activeTag && !tag.remote)}
                    <TagPill
                        tag={{ name: activeTag }}
                        style="opacity: 0.7; background-color: transparent; border: 1px dashed var(--vscode-charts-green); box-shadow: inset 0 0 8px var(--vscode-charts-green);"
                    />
                {/if}

                {#if isValidDropTarget && dragManager.activeDragItem?.type === 'commit'}
                    <span
                        class="drop-badge"
                        style:background-color={dragManager.activeModifier?.accentColor || 'var(--vscode-charts-blue)'}
                    >
                        {dragManager.activeModifier?.badgeText || t('Drop here')}
                    </span>
                {/if}
            </span>

            <span class="desc-area">
            <span
                class="commit-desc"
                title={commitTooltip}
                style:font-weight={isCurrentWorkingCopy ? 'bold' : 'normal'}
                style:color={isImmutable
                    ? 'var(--vscode-descriptionForeground)'
                    : isEmpty
                      ? 'var(--vscode-testing-iconPassed)'
                      : !commit.description
                        ? 'var(--vscode-editorWarning-foreground)'
                        : 'inherit'}
                style:font-style={fontStyle}
            >
                {#if commit.is_divergent}
                    <span class="divergent-label">{t('(divergent)')} </span>
                {/if}
                {descriptionFirstLine}
            </span>
            </span>
        </div>

        <!-- Code Forge Info -->
        {#if codeForgeChange}
            <div class="code-forge-row">
                {#if codeForgeChange.status === 'MERGED' || codeForgeChange.status === 'ABANDONED'}
                    <span
                        class="forge-status-badge"
                        data-vscode-context={JSON.stringify({ copyName: codeForgeChange.status, preventDefaultContextMenuItems: true })}
                        style:border-color={codeForgeChange.status === 'MERGED'
                            ? 'var(--vscode-descriptionForeground)'
                            : 'var(--vscode-gitDecoration-ignoredResourceForeground)'}
                        style:color={codeForgeChange.status === 'MERGED'
                            ? 'var(--vscode-descriptionForeground)'
                            : 'var(--vscode-gitDecoration-ignoredResourceForeground)'}
                    >
                        {codeForgeChange.status === 'MERGED' ? t('MERGED') : t('ABANDONED')}
                    </span>
                {/if}

                <!-- CL Link -->
                <a
                    href={codeForgeChange.url}
                    class="cl-link"
                    title={codeForgeChange.url}
                    onclick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onAction('openCodeForge', {
                            changeId: commit.change_id,
                            url: codeForgeChange.url,
                        });
                    }}
                >
                    <span>{codeForgeChange.displayLabel}</span>
                    <span class="codicon codicon-link-external cl-link-icon"></span>
                </a>

                <!-- Sync Status -->
                {#if codeForgeChange.status === 'NEW'}
                    {#if !commit.codeForgeNeedsUpload}
                        <div
                            title={codeForgeChange.parentSynced === false
                                ? t('Parent mismatch (Local parent differs from remote)')
                                : codeForgeChange.synced
                                  ? t('Synced (content matches remote)')
                                  : t('Up to date with remote')}
                            class="sync-icon-container"
                        >
                            <span class="codicon codicon-cloud"></span>
                        </div>
                    {:else}
                        {#if codeForgeChange.currentRevision && codeForgeChange.contentSynced === false}
                            <button
                                type="button"
                                onclick={(e) => {
                                    e.stopPropagation();
                                    onAction('compareWithUploaded', { changeId: commit.change_id });
                                }}
                                onkeydown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                                        e.stopPropagation();
                                    }
                                }}
                                title={t('Compare local changes with uploaded revision ({0})', codeForgeChange.displayLabel)}
                                aria-label={t('Compare local changes with uploaded revision ({0})', codeForgeChange.displayLabel)}
                                class="compare-uploaded-button"
                            >
                                <span class="codicon codicon-git-compare" aria-hidden="true"></span>
                            </button>
                        {/if}
                        <button
                            type="button"
                            onclick={(e) => {
                                e.stopPropagation();
                                onAction('upload', { changeId: commit.change_id });
                            }}
                            onkeydown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                                    e.stopPropagation();
                                }
                            }}
                            title={codeForgeChange.parentSynced === false
                                ? t('Parent mismatch (Click to push update)')
                                : t('Local changes need upload (Click to push)')}
                            aria-label={t('Upload changes to {0}', codeForgeChange.providerName)}
                            class="upload-button"
                        >
                            <span class="codicon codicon-cloud-upload"></span>
                        </button>
                    {/if}
                {/if}

                <!-- Comments -->
                {#if commentButtonState}
                    <button
                        type="button"
                        title={commentButtonState.title}
                        aria-label={commentButtonState.title}
                        onclick={(e) => {
                            e.stopPropagation();
                            onAction('showComments', { changeId: commit.change_id });
                        }}
                        onkeydown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                                e.stopPropagation();
                                if (e.key === ' ' || e.key === 'Spacebar') {
                                    e.preventDefault();
                                }
                            }
                        }}
                        class="comments-button"
                        class:all-drafted={commentButtonState.allDrafted}
                    >
                        <span class="codicon {commentButtonState.icon} comments-icon" aria-hidden="true"></span>
                        <span>{commentButtonState.badge}</span>
                    </button>
                {/if}

                <!-- Submittable -->
                {#if codeForgeChange.submittable && codeForgeChange.status === 'NEW'}
                    <span title={t('Ready to Submit')} class="submittable-icon">
                        <span class="codicon codicon-check"></span>
                    </span>
                {/if}

                <!-- Right-aligned Bookmarks on second row -->
                <span class="pills-group" style:margin-left="auto">
                    {@render renderBookmarks()}
                </span>
            </div>
        {/if}
    </div>
        <!-- Overlay Actions -->
        {#if isHovered && !dragManager.isDragging && !(selectionCount > 1)}
            <div
                class="hover-actions"
                data-vscode-context={JSON.stringify({
                    webviewSection: 'commitActions',
                    'jj.newChildVisible': visibleActions.newChild,
                    'jj.editVisible': visibleActions.edit,
                    'jj.squashVisible': visibleActions.squash,
                    'jj.abandonVisible': visibleActions.abandon,
                    'jj.describeVisible': visibleActions.describe,
                    preventDefaultContextMenuItems: true,
                })}
                style:background={isSelected
                    ? 'linear-gradient(var(--vscode-list-inactiveSelectionBackground), var(--vscode-list-inactiveSelectionBackground)), var(--vscode-sideBar-background)'
                    : isConflict
                      ? 'linear-gradient(color-mix(in srgb, transparent, var(--vscode-charts-red) 20%), color-mix(in srgb, transparent, var(--vscode-charts-red) 20%)), var(--vscode-sideBar-background)'
                      : 'linear-gradient(var(--vscode-list-hoverBackground), var(--vscode-list-hoverBackground)), var(--vscode-sideBar-background)'}
            >
                {#if visibleActions.describe}
                    <IconButton
                        title={t('Describe')}
                        icon="codicon-edit"
                        onClick={(e) => { e.stopPropagation(); onAction('describe', { changeId: commit.change_id }); }}
                        contextData={{ webviewSection: 'commitAction', 'jj.actionId': 'describe', actionTitle: 'Describe' }}
                    />
                {/if}
                {#if visibleActions.newChild}
                    <IconButton
                        title={t('New Child')}
                        icon="codicon-plus"
                        onClick={(e) => {
                            e.stopPropagation();
                            onAction('newChild', { changeId: commit.change_id });
                        }}
                        contextData={{
                            webviewSection: 'commitAction',
                            'jj.actionId': 'newChild',
                            actionTitle: t('New Child'),
                        }}
                    />
                {/if}

                {#if visibleActions.edit}
                    <IconButton
                        title={t('Edit Commit')}
                        icon="codicon-sign-in"
                        onClick={(e) => {
                            e.stopPropagation();
                            onAction('edit', { changeId: commit.change_id });
                        }}
                        contextData={{
                            webviewSection: 'commitAction',
                            'jj.actionId': 'edit',
                            actionTitle: t('Edit'),
                        }}
                    />
                {/if}

                {#if visibleActions.squash}
                    <IconButton
                        title={t('Squash')}
                        icon="codicon-arrow-down"
                        onClick={(e) => {
                            e.stopPropagation();
                            onAction('squash', { changeId: commit.change_id });
                        }}
                        contextData={{
                            webviewSection: 'commitAction',
                            'jj.actionId': 'squash',
                            actionTitle: t('Squash'),
                        }}
                    />
                {/if}

                {#if visibleActions.abandon}
                    <IconButton
                        title={t('Abandon')}
                        icon="codicon-trash"
                        onClick={(e) => {
                            e.stopPropagation();
                            onAction('abandon', { changeId: commit.change_id });
                        }}
                        contextData={{
                            webviewSection: 'commitAction',
                            'jj.actionId': 'abandon',
                            actionTitle: t('Abandon'),
                        }}
                    />
                {/if}
            </div>
        {/if}
</div>

<style>
    .commit-row {
        user-select: none;
        position: relative;
        min-height: 28px;
        height: auto;
        display: flex;
        align-items: stretch;
        flex-direction: row;
        justify-content: flex-start;
        padding-bottom: 0;
        cursor: default;
        width: 100%;
        outline-offset: -2px;
        touch-action: none;
        min-width: 0;
        padding-left: 6px;
        padding-top: 0;
    }

    .drop-indicator-line {
        position: absolute;
        left: 0;
        right: 0;
        height: 2px;
        background-color: var(--drop-color);
        z-index: 10;
        pointer-events: none;
    }

    .drop-indicator-line.top {
        top: -1px;
    }

    .drop-indicator-line.bottom {
        bottom: -1px;
    }

    .drop-indicator-line::before {
        content: '';
        position: absolute;
        left: 0;
        top: -3px;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: var(--drop-color);
    }

    .id-actions-area {
        margin-right: 8px;
        flex-shrink: 0;
        width: auto;
        position: relative;
        display: flex;
        align-items: center;
        height: 28px;
    }

    .git-commit-id {
        display: flex;
        align-items: center;
        font-family: monospace;
        color: var(--vscode-charts-blue);
        flex-shrink: 0;
        margin-left: 8px;
    }

    .commit-id {
        display: flex;
        align-items: center;
        opacity: 1;
        font-family: monospace;
    }

    /* The trunk() target is a revision role, independent of trunk bookmarks. */
    .trunk-revision-marker {
        display: inline-flex;
        align-items: center;
        margin-left: 4px;
        color: var(--vscode-charts-purple, var(--vscode-descriptionForeground));
        font-size: 12px;
    }

    /*
     * Actions overlay the tail of the row: never the reference chips that sit
     * ahead of the subject, and never where the pointer rests on the subject.
     */
    .hover-actions {
        position: absolute;
        right: 8px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        padding-left: 20px;
        mask-image: linear-gradient(to left, black 60%, transparent 100%);
        -webkit-mask-image: linear-gradient(to left, black 60%, transparent 100%);
        z-index: 1;
        height: 100%;
        padding-left: 0;
    }

    .right-column {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
        justify-content: center;
    }

    .desc-row {
        display: flex;
        align-items: center;
        height: 28px;
        line-height: 28px;
        width: 100%;
    }

    /*
     * The subject and its hover actions share one box: the actions overlay the
     * subject, never the reference chips that sit before it.
     */
    .desc-area {
        position: relative;
        display: flex;
        align-items: center;
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
    }

    .commit-desc {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1 1 auto;
        min-width: 0;
    }

    .divergent-label {
        color: var(--vscode-charts-purple);
        margin-right: 4px;
    }

    /*
     * Reference chips keep their intrinsic width and are never split down the
     * middle; the description yields space first (graph layout lab: a chip is
     * either fully readable or clipped whole at the pane edge).
     */
    .pills-group {
        position: relative;
        display: flex;
        margin-right: 8px;
        flex: 0 0 auto;
        gap: 4px;
        align-items: center;
        line-height: normal;
        min-width: 0;
    }

    .pills-group > :global(*) {
        flex-shrink: 0;
    }

    /* The overflow counter is neutral: it says nothing about any reference. */
    .pill-overflow {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        height: 22px;
        min-width: 28px;
        padding: 0 5px;
        border: 1px solid var(--vscode-panel-border, var(--vscode-sideBarSectionHeader-border, transparent));
        border-radius: 5px;
        background: none;
        color: var(--vscode-descriptionForeground);
        font: inherit;
        font-size: 11px;
        line-height: 1;
        cursor: pointer;
    }

    .pill-overflow:hover {
        color: var(--vscode-foreground);
        border-color: var(--vscode-foreground);
    }

    .pill-overflow:focus-visible {
        outline: 1px solid var(--vscode-focusBorder);
        outline-offset: 1px;
    }

    /* Expanded references overlay the list: the row height never changes. */
    .pill-overflow-panel {
        position: absolute;
        top: calc(100% + 2px);
        left: 0;
        z-index: 20;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        width: max-content;
        max-width: min(360px, 90vw);
        padding: 6px;
        border: 1px solid var(--vscode-panel-border, var(--vscode-sideBarSectionHeader-border, transparent));
        border-radius: 6px;
        background: var(--vscode-sideBar-background, var(--vscode-editor-background));
        box-shadow: 0 4px 12px var(--vscode-widget-shadow, rgb(0 0 0 / 0.25));
    }

    .drop-badge {
        color: var(--vscode-editor-background);
        font-size: 0.8em;
        font-weight: bold;
        padding: 1px 6px;
        border-radius: 3px;
        margin-left: 8px;
        white-space: nowrap;
    }

    .code-forge-row {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: -2px;
        overflow: hidden;
        height: 22px;
    }

    .forge-status-badge {
        border: 1px solid;
        background-color: transparent;
        padding: 0 4px;
        border-radius: 3px;
        font-weight: normal;
        font-size: inherit;
        display: inline-flex;
        align-items: center;
        opacity: 0.9;
        height: 16px;
        line-height: 14px;
    }

    .cl-link {
        color: var(--vscode-textLink-foreground);
        text-decoration: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 3px;
    }

    .cl-link-icon {
        font-size: 10px;
    }

    .sync-icon-container {
        display: flex;
        align-items: center;
        justify-content: center;
        margin-left: 4px;
        color: var(--vscode-descriptionForeground);
        cursor: default;
        width: 14px;
        height: 14px;
    }

    .compare-uploaded-button,
    .upload-button {
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-left: 4px;
        color: color-mix(
            in srgb,
            var(--vscode-charts-orange, var(--vscode-editorWarning-foreground)) 55%,
            var(--vscode-foreground)
        );
        background: none;
        border: none;
        border-radius: 4px;
        padding: 0;
        width: 14px;
        height: 14px;
    }

    .compare-uploaded-button:hover,
    .upload-button:hover {
        background: var(--vscode-toolbar-hoverBackground);
        opacity: 0.9;
    }

    .compare-uploaded-button:focus-visible,
    .upload-button:focus-visible {
        outline: 1px solid var(--vscode-focusBorder);
        outline-offset: 1px;
    }

    .comments-button {
        display: flex;
        align-items: center;
        gap: 3px;
        color: var(--vscode-problemsWarningIcon-foreground, var(--vscode-editorWarning-foreground));
        margin-left: 4px;
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .comments-button:focus-visible {
        outline: 1px solid var(--vscode-focusBorder);
        outline-offset: 1px;
    }

    .comments-button.all-drafted {
        color: var(--vscode-editorInfo-foreground, var(--vscode-charts-blue));
    }

    .comments-icon {
        font-size: 11px;
    }

    .submittable-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--vscode-testing-iconPassed);
        margin-left: 4px;
        width: 12px;
        height: 12px;
    }
</style>
