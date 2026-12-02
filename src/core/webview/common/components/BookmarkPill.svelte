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
}

let { bookmark, style = '', syncedRemotes = [], unsyncedRemotes, age, trunk }: Props = $props();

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
const icon = $derived(isUnsynced ? 'warning' : isRemote ? 'cloud' : isShared ? 'link' : 'bookmark');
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
    class="bookmark-wrapper"
    class:remote={isRemote}
    class:shared={isShared}
    class:local-only={syncStatus === 'Local only'}
    class:synced={isShared && !isUnsynced && unsyncedRemotes !== undefined}
    class:unsynced={isUnsynced}
>
    <BasePill
        copyName={displayedTrunkRemote ? label : displayName}
        title={trunk ? `Trunk bookmark\n${bookmarkTitle}` : bookmarkTitle}
        {age}
        style="background-color: var(--bookmark-fill); color: var(--vscode-foreground); border-color: var(--bookmark-border); {style}"
    >
        {#if trunk}
            <span role="img" aria-label={t('Trunk bookmark')} class="codicon codicon-git-branch"></span>
        {/if}
        <span
            role={syncStatus ? 'img' : undefined}
            aria-label={syncStatus}
            aria-hidden={!syncStatus}
            class="codicon codicon-{icon}"
        ></span>
        <span class="pill-label">{label}</span>
    </BasePill>
</span>

<style>
    .bookmark-wrapper {
        --pill-accent: var(--vscode-charts-blue, var(--vscode-foreground));
        --bookmark-fill: color-mix(in srgb, var(--pill-accent) 15%, transparent);
        --bookmark-border: color-mix(in srgb, var(--pill-accent) 65%, transparent);
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }

    .bookmark-wrapper.remote {
        --pill-accent: var(--vscode-charts-purple, var(--vscode-foreground));
    }

    .bookmark-wrapper.shared {
        --pill-accent: var(--vscode-charts-green, var(--vscode-foreground));
    }

    .bookmark-wrapper.local-only {
        --pill-accent: var(--vscode-descriptionForeground, var(--vscode-foreground));
    }

    .bookmark-wrapper.synced {
        --pill-accent: color-mix(
            in srgb,
            var(--vscode-textLink-foreground, var(--vscode-charts-blue, var(--vscode-foreground))) 65%,
            var(--vscode-foreground)
        );
        --bookmark-fill: color-mix(in srgb, var(--pill-accent) 8%, transparent);
        --bookmark-border: var(--pill-accent);
    }

    .bookmark-wrapper.synced .codicon-link {
        color: var(--pill-accent);
    }

    .bookmark-wrapper.unsynced {
        --pill-accent: var(--vscode-charts-orange, var(--vscode-editorWarning-foreground, var(--vscode-foreground)));
    }
</style>

