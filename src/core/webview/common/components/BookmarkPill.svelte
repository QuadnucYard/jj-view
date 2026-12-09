<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { JjBookmark } from '../../../jj-types';
import { t } from '../../../l10n';
import type { PillAge } from '../utils/pill-age';
import type { TrunkPill } from '../utils/ref-badges';
import BasePill from './BasePill.svelte';

interface Props {
    bookmark: JjBookmark;
    style?: string;
    syncedRemotes?: readonly string[];
    unsyncedRemotes?: readonly string[];
    age?: PillAge;
    trunk?: TrunkPill;
    /** Planned shortening; the full name stays in the tooltip and context id. */
    plannedLabel?: { text: string; remote?: string };
}

let { bookmark, style = '', syncedRemotes = [], unsyncedRemotes, age, trunk, plannedLabel }: Props = $props();

const isRemote = $derived(!!bookmark.remote);
const isShared = $derived(!isRemote && syncedRemotes.length > 0);
const isUnsynced = $derived(!!unsyncedRemotes?.length);
const syncStatus = $derived.by(() => {
    if (unsyncedRemotes === undefined) {
        return undefined;
    }
    if (isUnsynced) {
        return 'Local and remote bookmarks unsynced';
    }
    if (isShared) {
        return 'Local and remote bookmarks synced';
    }
    return isRemote ? 'Remote only' : 'Local only';
});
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
// Any remote counterpart, tracked or not, means the chip carries its outline.
const pillClass = $derived([isRemote ? 'remote' : '', isShared || isUnsynced ? 'both' : ''].filter(Boolean).join(' '));
// The remote qualifier is a secondary channel: smaller and dimmer than the name.
const remoteSeparator = $derived(label.indexOf('@'));
const namePart = $derived(remoteSeparator === -1 ? label : label.slice(0, remoteSeparator));
const remotePart = $derived(remoteSeparator === -1 ? '' : label.slice(remoteSeparator));
// The layout planner decides where a name shortens; without a plan (details
// pane, drag preview) the name renders whole and CSS clips the tail.
const plannedText = $derived(plannedLabel?.text ?? namePart);
const plannedRemote = $derived(plannedLabel ? (plannedLabel.remote ?? '') : remotePart);
// Icon-only chips keep their kind, status and chrome but drop the name.
const showLabel = $derived(plannedLabel ? Boolean(plannedLabel.text || plannedLabel.remote) : true);
const bookmarkTitle = $derived.by(() => {
    if (isRemote) {
        return [
            `Remote bookmark: ${displayName}`,
            isUnsynced ? `Local bookmark: ${bookmark.name}` : undefined,
            syncStatus,
        ]
            .filter(Boolean)
            .join('\n');
    }
    const matching = syncedRemotes.filter((remote) => !unsyncedRemotes?.includes(remote));
    const remoteNames = matching.map((remote) => `${bookmark.name}@${remote}`).join(', ');
    const unsyncedNames = unsyncedRemotes?.map((remote) => `${bookmark.name}@${remote}`).join(', ');
    return [
        `Local bookmark: ${displayName}`,
        remoteNames ? `Remote bookmarks: ${remoteNames}` : undefined,
        unsyncedNames ? `Unsynced remote bookmarks: ${unsyncedNames}` : undefined,
        syncStatus,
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
        {#if bookmark.conflict || isUnsynced}
            <!-- Trunk swaps the kind glyph rather than adding a second one. -->
            <span aria-hidden="true" class="codicon {trunk ? 'codicon-git-branch' : 'codicon-bookmark'}"></span>
        {:else}
            <span
                role="img"
                aria-label={trunk ? `${t('Trunk bookmark')}, ${syncStatus ?? 'Local only'}` : syncStatus ?? 'Local only'}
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
        {:else if isUnsynced}
            <span role="img" aria-label={syncStatus} class="pill-status">≠</span>
        {/if}
    </BasePill>
</span>

<style>
    .bookmark-wrapper {
        /* Bookmark identity is blue; sync state rides on the status glyph. */
        --bookmark-accent: var(--vscode-charts-blue, var(--vscode-foreground));
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }

    /*
     * The trunk bookmark is the one reference that changes kind: it is promoted
     * to its own hue. Remote-only chips drop the fill instead (BasePill.remote).
     */
    .bookmark-wrapper.trunk {
        --bookmark-accent: var(--vscode-charts-purple, var(--vscode-foreground));
    }

</style>

