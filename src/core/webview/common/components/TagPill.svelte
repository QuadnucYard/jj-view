<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { JjTag } from '../../../jj-types';
import type { PillAge } from '../utils/pill-age';
import BasePill from './BasePill.svelte';

interface Props {
    tag: JjTag;
    style?: string;
    syncedRemotes?: readonly string[];
    age?: PillAge;
    /** Planned shortening; the full name stays in the tooltip. */
    plannedLabel?: { text: string; remote?: string };
}

let { tag, style = '', syncedRemotes = [], age, plannedLabel }: Props = $props();

const displayName = $derived(tag.remote ? `${tag.name}@${tag.remote}` : tag.name);
const title = $derived(
    syncedRemotes.length > 0
        ? `${displayName}\nRemote tags: ${syncedRemotes.map((remote) => `${tag.name}@${remote}`).join(', ')}`
        : displayName,
);
const remoteSeparator = $derived(displayName.indexOf('@'));
const namePart = $derived(remoteSeparator === -1 ? displayName : displayName.slice(0, remoteSeparator));
const remotePart = $derived(remoteSeparator === -1 ? '' : displayName.slice(remoteSeparator));
// The layout planner decides where a name shortens; without a plan the name
// renders whole and CSS clips the tail.
const plannedText = $derived(plannedLabel?.text ?? namePart);
const plannedRemote = $derived(plannedLabel ? (plannedLabel.remote ?? '') : remotePart);
// Icon-only chips keep their kind, status and chrome but drop the name.
const showLabel = $derived(plannedLabel ? Boolean(plannedLabel.text || plannedLabel.remote) : true);
/* Tag identity is green; existence, not age, changes its chrome. */
const accent = $derived('var(--vscode-charts-green, var(--vscode-foreground))');
</script>

<span
    class="tag-wrapper"
    data-ref-name={displayName}
    data-vscode-context={JSON.stringify({
        webviewSection: 'jj.tag',
        tagName: tag.name,
        isRemoteTag: !!tag.remote,
        preventDefaultContextMenuItems: true,
    })}
>
    <BasePill
        className={tag.remote ? 'remote' : ''}
        copyName={displayName}
        {title}
        {age}
        style="--pill-accent: {accent}; {style}"
    >
        <span aria-hidden="true" class="codicon codicon-tag"></span>
        {#if showLabel}
            <span class="pill-label">
                {plannedText}{#if plannedRemote}<span class="pill-remote">{plannedRemote}</span>{/if}
            </span>
        {/if}
    </BasePill>
</span>

<style>
    .tag-wrapper {
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }
</style>
