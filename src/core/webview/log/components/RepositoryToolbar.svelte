<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { LogViewHostToWebviewMessage } from '../../../host/ipc/log-view-schemas';
import type { JjWorkspace } from '../../../jj-types';
import { t } from '../../../l10n';

type FocusState = Extract<LogViewHostToWebviewMessage, { type: 'repositoryFocus' }>['payload'];
let {
    state,
    workspaces,
    workspaceName,
    onShowRepository,
    onShowWorkspace,
    onSetFollowEditor,
    graphShowCommitId,
    onSetGraphShowCommitId,
}: {
    state: FocusState;
    workspaces: JjWorkspace[];
    workspaceName?: string;
    onShowRepository: (path: string) => void;
    onShowWorkspace: (repositoryPath: string, name: string) => void;
    onSetFollowEditor: (enabled: boolean) => void;
    graphShowCommitId: boolean;
    onSetGraphShowCommitId: (enabled: boolean) => void;
} = $props();
const activeWorkspace = $derived(workspaces.find((workspace) => workspace.name === workspaceName));
</script>

<div class="repository-toolbar" role="group" aria-label={t('Graph repository controls')}>
    {#if state.repositories.length > 1}
        <select aria-label={t('Graph repository')} title={state.focusedPath ?? 'Choose a repository'}
            value={state.focusedPath ?? ''} onchange={(event) => onShowRepository(event.currentTarget.value)}>
            {#if !state.focusedPath}<option value="" disabled>Choose a repository</option>{/if}
            {#each state.repositories as repo (repo.path)}
                <option value={repo.path} title={repo.path}>{repo.name}</option>
            {/each}
        </select>
    {:else if state.repositories[0]}
        <span class="location-label" data-testid="graph-repository-label" title={state.repositories[0].path}>{state.repositories[0].name}</span>
    {/if}
    {#if state.focusedPath && workspaces.length > 0}
        <span class="location-separator" aria-hidden="true">/</span>
        {#if workspaces.length > 1}
            <select aria-label={t('Graph workspace')} title={activeWorkspace?.path ?? 'Choose a workspace'}
                value={workspaceName ?? ''} onchange={(event) => {
                    const name = event.currentTarget.value;
                    event.currentTarget.value = workspaceName ?? '';
                    if (state.focusedPath) onShowWorkspace(state.focusedPath, name);
                }}>
                {#if !activeWorkspace}<option value="" disabled>Choose a workspace</option>{/if}
                {#each workspaces as workspace (workspace.name)}
                    <option value={workspace.name} title={workspace.path}>{workspace.name}</option>
                {/each}
            </select>
        {:else}
            <span class="location-label" data-testid="graph-workspace-label" title={workspaces[0].path}>{workspaces[0].name}</span>
        {/if}
    {/if}
    <div class="toolbar-actions">
        <button type="button" aria-label={t('Follow Editor')} aria-pressed={state.followEditor}
            title={t('Switch graph repositories when the active editor belongs to another repository')}
            onclick={() => onSetFollowEditor(!state.followEditor)}>
            <span class="codicon codicon-link" aria-hidden="true"></span>
        </button>
        <button type="button" aria-label={t('Show Git commit IDs')} aria-pressed={graphShowCommitId}
            title={t('Show short Git commit IDs beside change IDs')}
            onclick={() => onSetGraphShowCommitId(!graphShowCommitId)}>
            <span class="codicon codicon-git-commit" aria-hidden="true"></span>
        </button>
    </div>
</div>

<style>
    .repository-toolbar {
        box-sizing: border-box;
        display: flex; flex: none; align-items: center; gap: 6px; height: 35px; padding-inline-start: 8px;
        border-bottom: 1px solid var(--vscode-editorGroupHeader-tabsBorder);
        background: var(--vscode-editorGroupHeader-tabsBackground); color: var(--vscode-foreground);
        font-family: var(--vscode-font-family); font-size: var(--vscode-font-size);
    }
    select {
        min-width: 0; max-width: 260px; padding: 3px; border-radius: 6px; font: inherit;
        color: var(--vscode-input-foreground); background: var(--vscode-input-background);
        border: 1px solid var(--vscode-input-border, var(--vscode-widget-border));
    }
    .location-label {
        min-width: 0; max-width: 260px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
    }
    .location-separator { flex: none; color: var(--vscode-descriptionForeground); }
    .toolbar-actions {
        display: flex; flex: none; gap: 4px; margin-inline-start: auto;
    }
    button {
        display: grid; place-items: center; width: 26px; height: 26px; padding: 0;
        border: 0; border-radius: 4px; cursor: pointer;
        background: transparent; color: var(--vscode-descriptionForeground);
    }
    button:hover { background: var(--vscode-toolbar-hoverBackground, var(--vscode-list-hoverBackground)); }
    button[aria-pressed='true'] {
        background: color-mix(in srgb, var(--vscode-button-background) 80%, var(--vscode-foreground));
        color: var(--vscode-button-foreground);
    }
    button[aria-pressed='true']:hover {
        background: color-mix(in srgb, var(--vscode-button-hoverBackground, var(--vscode-button-background)) 80%, var(--vscode-foreground));
    }
    select:focus-visible {
        outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px;
    }
    button:focus-visible {
        outline: 1px solid var(--vscode-focusBorder); outline-offset: -2px;
    }
    button[aria-pressed='true']:focus-visible {
        outline-color: var(--vscode-button-foreground);
    }
    @media (forced-colors: active) {
        button[aria-pressed='true'] { border: 1px solid currentColor; }
    }
</style>
