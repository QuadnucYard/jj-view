<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { onMount } from 'svelte';
import type { ActionPayload, CommitAction } from '../../../host/ipc/log-view-schemas';
import type { JjBookmark, JjLogEntry, JjWorkspace } from '../../../jj-types';
import { t } from '../../../l10n';
import type { TrunkBookmark } from '../../../trunk-bookmark';
import { indexBookmarkCounterparts } from '../../common/utils/bookmark-badges';
import type { DragManager } from '../drag-manager.svelte';
import { computeGraphLayout } from '../graph-compute';
import { isElisionRow } from '../graph-model';
import {
    COMMIT_ROW_PADDING_LEFT,
    LEFT_MARGIN,
    ROW_HEIGHT_ELISION,
    ROW_HEIGHT_EXPANDED,
    ROW_HEIGHT_NORMAL,
} from '../layout-constants';
import {
    computeCompactRowMaxX,
    computeGap,
    computeGraphAreaWidth,
    computeLanePitch,
    computeMaxShortestIdLength,
} from '../layout-utils';
import { computeDescendantCounts } from '../utils/graph-descendants';
import { tokenFrequencies } from '../utils/pill-names';
import { hasImmutableSelection } from '../utils/selection-utils';
import CommitNode from './CommitNode.svelte';
import GraphRail from './GraphRail.svelte';

interface Props {
    commits: JjLogEntry[];
    repositoryBookmarks?: readonly JjBookmark[];
    workspaces?: JjWorkspace[];
    workspaceName?: string;
    trunkBookmark?: TrunkBookmark;
    onAction: (action: string, payload: ActionPayload) => void;
    selectedCommitIds?: Set<string>;
    highlightedCommitId?: string;
    minChangeIdLength: number;
    graphLabelAlignment?: string;
    graphShowCommitId?: boolean;
    theme?: string;
    hiddenActions?: Set<CommitAction>;
    dragManager: DragManager;
    /** Width of the scrolling viewport; the graph column is capped to a share of it. */
    viewWidth?: number;
}

let {
    commits,
    repositoryBookmarks,
    workspaces = [],
    workspaceName,
    trunkBookmark,
    onAction,
    selectedCommitIds = new Set(),
    highlightedCommitId,
    minChangeIdLength,
    graphLabelAlignment = 'aligned',
    graphShowCommitId = false,
    theme = 'default',
    hiddenActions = new Set(),
    dragManager,
    viewWidth = 0,
}: Props = $props();

let now = $state(Date.now());
onMount(() => {
    const timer = setInterval(() => {
        now = Date.now();
    }, 60_000);
    return () => clearInterval(timer);
});

let fontSize = $state(13);
$effect(() => {
    if (typeof document !== 'undefined') {
        const size = parseInt(getComputedStyle(document.body).fontSize, 10);
        if (size && size !== fontSize) {
            fontSize = size;
        }
    }
});

const GAP = $derived(computeGap(fontSize));
const layout = $derived(computeGraphLayout(commits, theme));
const workspacesByName = $derived(new Map(workspaces.map((workspace) => [workspace.name, workspace])));
const bookmarkCounterparts = $derived(
    repositoryBookmarks === undefined ? undefined : indexBookmarkCounterparts(repositoryBookmarks),
);
const displayRows = $derived(layout.rows || commits);
const referenceTokens = $derived(
    tokenFrequencies(
        commits.flatMap((commit) => [
            ...commit.bookmarks.map((ref) => ref.name),
            ...(commit.tags ?? []).map((ref) => ref.name),
            ...(commit.working_copies ?? []),
        ]),
    ),
);
const descendantCounts = $derived(computeDescendantCounts(commits));
const lanePitch = $derived(computeLanePitch(layout.width, viewWidth, LEFT_MARGIN, GAP));

const compactPaddingMap = $derived.by(() => {
    if (graphLabelAlignment !== 'compact') {
        return undefined;
    }
    const map = new Map<number, number>();
    const rowMaxX = computeCompactRowMaxX(layout);
    rowMaxX.forEach((maxX, y) => {
        const padding = computeGraphAreaWidth(maxX + 1, lanePitch, LEFT_MARGIN, GAP);
        map.set(y, padding);
    });
    return map;
});

const rowOffsetsData = $derived.by(() => {
    let currentOffset = 0;
    const offsets: number[] = [];

    for (const row of displayRows) {
        offsets.push(currentOffset);
        let h: number;
        if (isElisionRow(row)) {
            h = ROW_HEIGHT_ELISION;
        } else {
            h = row.codeForgeChange ? ROW_HEIGHT_EXPANDED : ROW_HEIGHT_NORMAL;
        }
        currentOffset += h;
    }

    offsets.push(currentOffset);
    return { rowOffsets: offsets, totalHeight: currentOffset };
});

const maxShortestIdLength = $derived(computeMaxShortestIdLength(commits, minChangeIdLength));
const maxShortestCommitIdLength = $derived(computeMaxShortestIdLength(commits, 1, 'commit_id_shortest'));

const hasImmutable = $derived.by(() => {
    if (!selectedCommitIds || selectedCommitIds.size === 0) {
        return false;
    }
    return hasImmutableSelection(selectedCommitIds, commits);
});

const graphAreaWidth = $derived(computeGraphAreaWidth(layout.width, lanePitch, LEFT_MARGIN, GAP));
</script>

<div class="commit-graph">
    <!-- SVG Graph Overlay -->
    <GraphRail
        nodes={layout.nodes}
        edges={layout.edges}
        terminations={layout.terminations}
        width={layout.width}
        laneWidth={lanePitch}
        height={rowOffsetsData.totalHeight}
        rowOffsets={rowOffsetsData.rowOffsets}
        rows={displayRows}
        selectedNodes={selectedCommitIds}
        highlightedNodeId={highlightedCommitId}
    />

    <!-- Commit List (Text) -->
    <div class="commit-list" role="listbox" aria-label={t('Commit List')}>
        {#each displayRows as row, i (isElisionRow(row) ? `elision-${i}` : row.commit_id)}
            {@const isLastRow = i === displayRows.length - 1}
            {#if isElisionRow(row)}
                {@const graphOffset = compactPaddingMap?.get(i) ?? graphAreaWidth}
                {@const paddingLeft = graphOffset + COMMIT_ROW_PADDING_LEFT}
                <div
                    role="presentation"
                    class="elision-row"
                    style:padding-left={`${paddingLeft}px`}
                >
                    {#if !isLastRow}
                        <div class="elision-divider"></div>
                    {/if}
                </div>
            {:else}
                {@const isSelected = selectedCommitIds.has(row.change_id)}
                {@const isHighlighted = row.change_id === highlightedCommitId}
                {@const height = row.codeForgeChange ? ROW_HEIGHT_EXPANDED : ROW_HEIGHT_NORMAL}
                {@const paddingLeft = compactPaddingMap?.get(i) ?? graphAreaWidth}
                <div
                    role="presentation"
                    class="commit-row-container"
                    style:height={`${height}px`}
                    style:padding-left={`${paddingLeft}px`}
                >
                    <CommitNode
                        commit={row}
                        {bookmarkCounterparts}
                        {referenceTokens}
                        trunkBookmarks={trunkBookmark?.commitId === row.commit_id ? trunkBookmark.bookmarks : undefined}
                        {now}
                        {workspacesByName}
                        currentWorkspaceName={workspaceName}
                        onClick={(modifiers) =>
                            onAction('select', {
                                changeId: row.change_id,
                                changeIdShortest: row.change_id_shortest,
                                isDivergent: row.is_divergent,
                                changeIdOffset: row.change_id_offset,
                                ...modifiers,
                            })
                        }
                        {onAction}
                        {isSelected}
                        {isHighlighted}
                        selectionCount={selectedCommitIds.size}
                        hasImmutableSelection={hasImmutable}
                        idDisplayLength={maxShortestIdLength}
                        commitIdDisplayLength={maxShortestCommitIdLength}
                        {graphShowCommitId}
                        {hiddenActions}
                        {dragManager}
                        descendantCount={descendantCounts.get(row.change_id) ?? 0}
                    />
                </div>
            {/if}
        {/each}
    </div>
</div>

<style>
    .commit-graph {
        position: relative;
        padding-bottom: 20px;
    }

    .commit-list {
        position: relative;
        z-index: 1;
    }

    .elision-row {
        height: 10px;
        display: flex;
        align-items: center;
    }

    .elision-divider {
        flex-grow: 1;
        height: 4px;
        background: linear-gradient(to right, var(--vscode-descriptionForeground) 0%, transparent 80%);
        opacity: 0.1;
        margin-right: 20px;
        border-radius: 2px;
    }

    .commit-row-container {
        display: flex;
        white-space: nowrap;
        overflow: visible;
        align-items: flex-start;
    }
</style>

