<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { JjBookmark } from '../../../jj-types';
import { BookmarkPill } from '../../common/components';
import type { BookmarkStatus } from '../../common/utils/bookmark-badges';
import type { PillAge } from '../../common/utils/pill-age';
import type { TrunkPill } from '../../common/utils/ref-badges';
import type { DragManager } from '../drag-manager.svelte';

interface Props {
    bookmark: JjBookmark;
    dragManager: DragManager;
    syncedRemotes: readonly string[];
    status?: BookmarkStatus;
    age?: PillAge;
    trunk?: TrunkPill;
    plannedLabel?: { text: string; remote?: string; showCounts?: boolean };
    style?: string;
}

let { bookmark, dragManager, syncedRemotes, status, age, trunk, plannedLabel, style }: Props = $props();

const isDragging = $derived(
    !bookmark.remote &&
        dragManager.activeDragItem?.type === 'bookmark' &&
        dragManager.activeDragItem.name === bookmark.name,
);
</script>

<span
    class="bookmark-drag-wrapper"
    class:draggable-bookmark={!bookmark.remote}
    class:is-dragging={isDragging}
    use:dragManager.draggable={() =>
        bookmark.remote ? null : { type: 'bookmark', name: bookmark.name, syncedRemotes, status, trunk }}
>
    <BookmarkPill {bookmark} {syncedRemotes} {status} {age} {trunk} {plannedLabel} {style} />
</span>

<style>
    .bookmark-drag-wrapper {
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }

    .draggable-bookmark {
        cursor: grab;
    }

    .draggable-bookmark.is-dragging {
        cursor: grabbing;
        opacity: 0.3;
        filter: grayscale(100%);
    }
</style>

