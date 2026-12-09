<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { t } from '../../../l10n';
import type { PillAge } from '../utils/pill-age';
import BasePill from './BasePill.svelte';

interface Props {
    workspace: string;
    path?: string;
    stale?: boolean;
    /** Whether the recorded checkout directory is gone. */
    missing?: boolean;
    /** Whether this is the workspace the graph is showing. */
    current?: boolean;
    style?: string;
    age?: PillAge;
    /** Planned shortening; the full name stays in the tooltip. */
    plannedLabel?: { text: string };
}

let {
    workspace,
    path,
    stale = false,
    missing = false,
    current = false,
    style = '',
    age,
    plannedLabel,
}: Props = $props();

/* Workspace identity is amber; staleness is a state on top of it, never a hue. */
const accent = $derived('var(--vscode-charts-yellow, var(--vscode-foreground))');
const title = $derived(
    [`${workspace}@${stale ? ' (stale)' : ''}${missing ? ' (missing directory)' : ''}`, path ? `${path}` : undefined]
        .filter(Boolean)
        .join('\n'),
);

let vscodeContext = $derived(
    JSON.stringify({
        webviewSection: 'workspace',
        workspaceName: workspace,
        workspacePath: path,
        workspaceStale: stale,
        workspaceMissing: missing,
        preventDefaultContextMenuItems: true,
    }),
);
</script>

<span
    data-vscode-context={vscodeContext}
    class="workspace-wrapper"
    data-ref-name={workspace}
    class:stale
    class:missing
    class:current
>
    <BasePill
        className={`workspace${missing ? ' missing' : ''}${current ? ' current' : ''}`}
        copyName={workspace}
        {title}
        {age}
        style="--pill-accent: {accent}; {style}"
    >
        <span aria-hidden="true" class="codicon codicon-device-desktop"></span>
        {#if !plannedLabel || plannedLabel.text}
            <span class="pill-label">
                <span class="isolate-dir">{plannedLabel?.text ?? `${workspace}@`}</span>
            </span>
        {/if}
        {#if stale}
            <span role="img" aria-label={t('Stale workspace')} class="pill-status codicon codicon-clock warning"></span>
        {/if}
        {#if missing}
            <span
                role="img"
                aria-label={t('Workspace directory missing')}
                class="pill-status codicon codicon-folder error"
            ></span>
        {/if}
    </BasePill>
</span>

<style>
    .workspace-wrapper {
        display: inline-flex;
        align-items: center;
        min-width: 22px;
        flex-shrink: 1;
    }

    .pill-label {
        direction: rtl;
        text-align: left;
    }

    .isolate-dir {
        direction: ltr;
        unicode-bidi: isolate;
    }
</style>
