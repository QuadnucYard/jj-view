<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { LogViewHostToWebviewMessage } from '../../../host/ipc/log-view-schemas';
import type { JjWorkspace } from '../../../jj-types';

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

<div class="repository-toolbar" role="group" aria-label="Graph repository controls">
    {#if state.repositories.length > 1}
        <select aria-label="Graph repository" title={state.focusedPath ?? 'Choose a repository'}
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
            <select aria-label="Graph workspace" title={activeWorkspace?.path ?? 'Choose a workspace'}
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
    <button class:enabled={state.followEditor} type="button" aria-label="Follow Editor" aria-pressed={state.followEditor}
        title="Switch graph repositories when the active editor belongs to another repository"
        onclick={() => onSetFollowEditor(!state.followEditor)}><span class="codicon codicon-link" aria-hidden="true"></span><span class="follow-label">Follow Editor</span></button>
    <button class:enabled={graphShowCommitId} type="button" aria-label="Show Git commit IDs" aria-pressed={graphShowCommitId}
        title="Show short Git commit IDs beside change IDs"
        onclick={() => onSetGraphShowCommitId(!graphShowCommitId)}><span class="codicon codicon-git-commit" aria-hidden="true"></span></button>
</div>

<style>
    .repository-toolbar {
        container-type: inline-size;
        display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 35px; padding: 0 8px;
        border-bottom: 1px solid var(--vscode-editorGroupHeader-tabsBorder);
        background: var(--vscode-editorGroupHeader-tabsBackground); color: var(--vscode-foreground);
        font-family: var(--vscode-font-family); font-size: var(--vscode-font-size);
    }
    select {
        min-width: 0; max-width: min(260px, 100%); padding: 3px; border-radius: 6px; font: inherit;
        color: var(--vscode-input-foreground); background: var(--vscode-input-background);
        border: 1px solid var(--vscode-input-border, var(--vscode-widget-border));
    }
    .location-label {
        max-width: min(260px, 100%); overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
    }
    .location-separator { color: var(--vscode-descriptionForeground); }
    button {
        cursor: pointer; white-space: nowrap; font: inherit; padding: 4px 6px; border-radius: 4px;
        display: flex; align-items: center; gap: 4px;
        border: 1px solid var(--vscode-widget-border);
        background: var(--vscode-editor-background); color: var(--vscode-foreground);
    }
    button.enabled {
        background: var(--vscode-inputOption-activeBackground, var(--vscode-list-activeSelectionBackground));
        border-color: var(--vscode-inputOption-activeBorder, var(--vscode-focusBorder));
        color: var(--vscode-inputOption-activeForeground, var(--vscode-list-activeSelectionForeground));
    }
    button:hover { background: var(--vscode-list-hoverBackground); }
    button:focus-visible, select:focus-visible {
        outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px;
    }
    @container (max-width: 360px) {
        .follow-label { display: none; }
    }
</style>
