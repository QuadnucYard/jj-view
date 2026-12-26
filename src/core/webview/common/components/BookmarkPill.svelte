<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { JjBookmark } from '../../../jj-types';
import { t } from '../../../l10n';
import type { BookmarkStatus } from '../utils/bookmark-badges';
import type { PillAge } from '../utils/pill-age';
import type { TrunkPill } from '../utils/ref-badges';
import BasePill from './BasePill.svelte';

interface Props {
    bookmark: JjBookmark;
    style?: string;
    syncedRemotes?: readonly string[];
    status?: BookmarkStatus;
    age?: PillAge;
    trunk?: TrunkPill;
    /** Planned shortening; the full name stays in the tooltip and context id. */
    plannedLabel?: { text: string; remote?: string; showCounts?: boolean };
}

let { bookmark, style = '', syncedRemotes = [], status, age, trunk, plannedLabel }: Props = $props();

const isRemote = $derived(!!bookmark.remote);
const isShared = $derived(!isRemote && syncedRemotes.length > 0);
const marker = $derived(status?.marker);
// Outside a planned graph row, the status can shrink to its arrows. Measure
// the counted form independently so changing the text cannot cause a resize loop.
let statusSpace = $state(0);
let countedWidth = $state(0);
const syncStatus = $derived(
    status
        ? [status.summary, status.description].filter(Boolean).join('\n')
        : isRemote
          ? 'Remote bookmark'
          : 'Local bookmark',
);
const displayName = $derived(isRemote ? `${bookmark.name}@${bookmark.remote}` : bookmark.name);
const displayedTrunkRemote = $derived(
    trunk?.remote ?? (trunk && syncedRemotes.length === 1 ? syncedRemotes[0] : undefined),
);
const label = $derived.by(() => {
    if (!trunk || !isShared) {
        return displayName;
    }
    const remoteLabel = displayedTrunkRemote ?? `{${[...syncedRemotes].sort().join(',')}}`;
    return `${bookmark.name}@${remoteLabel}`;
});
const pillStyle = $derived(`--pill-accent: var(--bookmark-accent); ${style}`);
// Existence classes belong on the chip itself: they own the outline/fill channels.
// Only tracked counterparts add an outline to the local chip.
const pillClass = $derived([isRemote ? 'remote' : '', isShared || marker ? 'both' : ''].filter(Boolean).join(' '));
// The remote qualifier is a secondary channel: smaller and dimmer than the name.
const remoteSeparator = $derived(label.indexOf('@'));
const namePart = $derived(remoteSeparator === -1 ? label : label.slice(0, remoteSeparator));
const remotePart = $derived(remoteSeparator === -1 ? '' : label.slice(remoteSeparator));
// The layout planner decides where a name shortens; without a plan (details
// pane, drag preview) the name renders whole and CSS clips the tail.
const plannedText = $derived(plannedLabel?.text ?? namePart);
// A local trunk can match origin but be ahead of a different remote. Keep
// the qualified identity for copying without attributing the count to origin.
const plannedRemote = $derived(
    plannedLabel ? (plannedLabel.remote ?? '') : trunk && isShared && marker ? '' : remotePart,
);
// Icon-only chips keep their kind, status and chrome but drop the name.
const showLabel = $derived(plannedLabel ? Boolean(plannedLabel.text || plannedLabel.remote) : true);
const bookmarkTitle = $derived.by(() => {
    if (isRemote) {
        return [
            `Remote bookmark: ${displayName}`,
            marker ? `Local bookmark: ${bookmark.name}` : undefined,
            status?.description,
        ]
            .filter(Boolean)
            .join('\n');
    }
    const remoteNames = syncedRemotes.map((remote) => `${bookmark.name}@${remote}`).join(', ');
    return [
        `Local bookmark: ${displayName}`,
        remoteNames && !marker ? `Remote bookmarks: ${remoteNames}` : undefined,
        status?.description,
    ]
        .filter(Boolean)
        .join('\n');
});

let vscodeContext = $derived(
    JSON.stringify({
        webviewSection: 'jj.bookmark',
        bookmarkName: bookmark.name,
        isRemoteBookmark: isRemote,
        preventDefaultContextMenuItems: true,
    }),
);
</script>

<span
    data-vscode-context={vscodeContext}
    data-ref-name={displayName}
    class="bookmark-wrapper"
    class:remote={isRemote}
    class:trunk={Boolean(trunk)}
>
    <BasePill
        className={pillClass}
        copyName={displayedTrunkRemote ? label : displayName}
        title={trunk ? `Trunk bookmark\n${bookmarkTitle}` : bookmarkTitle}
        {age}
        fadeWithAge={trunk === undefined}
        style={pillStyle}
    >
        {#if bookmark.conflict || marker}
            <!-- Trunk swaps the kind glyph rather than adding a second one. -->
            <span aria-hidden="true" class="codicon {trunk ? 'codicon-git-branch' : 'codicon-bookmark'}"></span>
        {:else}
            <span
                role="img"
                aria-label={trunk ? `${t('Trunk bookmark')}, ${syncStatus}` : syncStatus}
                class="codicon {trunk ? 'codicon-git-branch' : 'codicon-bookmark'}"
            ></span>
        {/if}
        {#if showLabel}
            <span class="pill-label">
                {plannedText}{#if plannedRemote}<span class="pill-remote">{plannedRemote}</span>{/if}
            </span>
        {/if}
        {#if bookmark.conflict}
            <span
                role="img"
                aria-label={t('Conflicted bookmark')}
                title={t('Conflicted bookmark')}
                class="pill-status codicon codicon-git-branch-conflicts error"
            ></span>
        {:else if marker?.counted && !plannedLabel}
            <span role="img" aria-label={syncStatus} class="pill-status comparison adaptive" data-compact={marker.compact}>
                <span class="status-space" bind:clientWidth={statusSpace}>
                    <span class="measure" data-text={marker.counted} bind:clientWidth={countedWidth}></span>
                    <span>{countedWidth && statusSpace >= countedWidth ? marker.counted : marker.compact}</span>
                </span>
            </span>
        {:else if marker}
            <span role="img" aria-label={syncStatus} class="pill-status comparison">{plannedLabel?.showCounts ? marker.counted : marker.compact}</span>
        {/if}
    </BasePill>
</span>

<style>
    .bookmark-wrapper {
        /* Local bookmarks keep their accent as their sync status changes. */
        --bookmark-accent: var(--vscode-charts-blue, var(--vscode-foreground));
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }

    /* Remote badges stay unfilled. The branch icon also identifies trunk. */
    .bookmark-wrapper.remote,
    .bookmark-wrapper.trunk {
        --bookmark-accent: var(--vscode-charts-purple, var(--vscode-foreground));
    }

    /* Keep the theme's blue hue but limit its lightness over the tinted fill. */
    @supports (color: hsl(from currentColor h s l)) {
        :global(body.vscode-light) .bookmark-wrapper:not(.remote, .trunk) :global(.bookmark-pill) {
            --pill-foreground-tone: hsl(from var(--pill-accent) h s min(l, 32));
        }
    }

    .bookmark-wrapper .pill-status.comparison {
        color: inherit;
        font-size: 12px;
        font-weight: 600;
    }

    /* Let optional digits yield to the name first. The hidden compact form
       sets the minimum width and the counted form sets the preferred width. */
    .bookmark-wrapper .pill-status.adaptive {
        display: grid;
        flex: 0 10000 auto;
        min-width: min-content;
    }

    .adaptive::before,
    .status-space,
    .status-space > span {
        grid-area: 1 / 1;
    }

    .adaptive::before {
        content: attr(data-compact);
        visibility: hidden;
    }

    .status-space {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        min-width: 0;
        overflow: hidden;
    }

    .measure {
        width: max-content;
        visibility: hidden;
    }

    .measure::before {
        content: attr(data-text);
    }
</style>

