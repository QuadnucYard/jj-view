<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { JjBookmark } from '../../../jj-types';
import type { PillAge } from '../utils/pill-age';
import type { TrunkPill } from '../utils/ref-badges';
import BasePill from './BasePill.svelte';

interface Props {
    bookmark: JjBookmark;
    style?: string;
    syncedRemotes?: readonly string[];
    age?: PillAge;
    trunk?: TrunkPill;
}

let { bookmark, style = '', syncedRemotes = [], age, trunk }: Props = $props();

const isRemote = $derived(!!bookmark.remote);
const isShared = $derived(!isRemote && syncedRemotes.length > 0);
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
const icon = $derived(trunk ? 'git-branch' : isRemote ? 'cloud' : isShared ? 'link' : 'bookmark');
const bookmarkTitle = $derived.by(() => {
    if (isRemote) {
        return `Remote bookmark: ${displayName}`;
    }
    const localTitle = `Local bookmark: ${displayName}`;
    if (!isShared) {
        return localTitle;
    }
    const remoteNames = syncedRemotes.map((remote) => `${bookmark.name}@${remote}`).join(', ');
    return `${localTitle}\nRemote bookmarks: ${remoteNames}`;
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
>
    <BasePill
        copyName={displayedTrunkRemote ? label : displayName}
        title={trunk ? `Trunk bookmark\n${bookmarkTitle}` : bookmarkTitle}
        {age}
        style="background-color: color-mix(in srgb, var(--pill-accent) 15%, transparent); color: var(--vscode-foreground); border-color: color-mix(in srgb, var(--pill-accent) 65%, transparent); {style}"
    >
        <span
            role={trunk ? 'img' : undefined}
            aria-label={trunk ? 'Trunk bookmark' : undefined}
            aria-hidden={!trunk}
            class="codicon codicon-{icon}"
        ></span>
        <span class="pill-label">{label}</span>
    </BasePill>
</span>

<style>
    .bookmark-wrapper {
        --pill-accent: var(--vscode-charts-blue, var(--vscode-foreground));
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
</style>

