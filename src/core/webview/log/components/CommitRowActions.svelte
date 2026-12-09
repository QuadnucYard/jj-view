<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { ActionPayload, CommitAction } from '../../../host/ipc/log-view-schemas';
import { t } from '../../../l10n';
import { IconButton } from '../../common/components';
import type { ActionsMode } from '../utils/pill-layout';

interface Props {
    /** Which entry points fit: full buttons, one more button, or none. */
    mode: Exclude<ActionsMode, 'none'>;
    /** Hover or keyboard focus. Hiding never changes layout. */
    shown: boolean;
    changeId: string;
    actions: {
        describe: boolean;
        newChild: boolean;
        edit: boolean;
        squash: boolean;
        abandon: boolean;
    };
    onAction: (action: CommitAction, payload: ActionPayload) => void;
    /** Opens the commit context menu for the compact entry point. */
    onMore: (event: MouseEvent) => void;
    /** Reports the reserved width so the row can budget its chips. */
    onWidthChange: (width: number) => void;
}

let { mode, shown, changeId, actions, onAction, onMore, onWidthChange }: Props = $props();

let width = $state(0);
$effect(() => {
    onWidthChange(width);
});

interface ActionButton {
    id: CommitAction;
    title: string;
    icon: string;
}

/** One table drives both the buttons and their context-menu identity. */
const buttons = $derived.by<ActionButton[]>(() =>
    (
        [
            { id: 'describe', title: t('Describe'), icon: 'codicon-edit', visible: actions.describe },
            { id: 'newChild', title: t('New Child'), icon: 'codicon-plus', visible: actions.newChild },
            { id: 'edit', title: t('Edit Commit'), icon: 'codicon-sign-in', visible: actions.edit },
            { id: 'squash', title: t('Squash'), icon: 'codicon-arrow-down', visible: actions.squash },
            { id: 'abandon', title: t('Abandon'), icon: 'codicon-trash', visible: actions.abandon },
        ] as const
    )
        .filter((button) => button.visible)
        .map(({ id, title, icon }) => ({ id, title, icon })),
);

function run(action: CommitAction, event: MouseEvent): void {
    event.stopPropagation();
    onAction(action, { changeId });
}
</script>

<div
    class="commit-row-actions"
    class:compact={mode === 'compact'}
    class:shown
    bind:clientWidth={width}
    aria-hidden={!shown}
    inert={!shown}
    data-vscode-context={JSON.stringify({
        webviewSection: 'commitActions',
        'jj.newChildVisible': actions.newChild,
        'jj.editVisible': actions.edit,
        'jj.squashVisible': actions.squash,
        'jj.abandonVisible': actions.abandon,
        'jj.describeVisible': actions.describe,
        preventDefaultContextMenuItems: true,
    })}
    onclick={(e) => e.stopPropagation()}
>
    {#each buttons as button (button.id)}
        <IconButton
            title={button.title}
            icon={button.icon}
            onClick={(e) => run(button.id, e)}
            contextData={{
                webviewSection: 'commitAction',
                'jj.actionId': button.id,
                actionTitle: button.title,
            }}
        />
    {/each}
    <button
        type="button"
        class="icon-button actions-more"
        title={t('More Actions')}
        aria-label={t('More Actions')}
        onclick={onMore}
    >
        <span aria-hidden="true" class="codicon codicon-ellipsis"></span>
    </button>
</div>

<style>
    /*
     * The safety area is always in the layout and sized by the buttons it
     * actually holds. Hover only toggles visibility, so nothing reflows, and
     * the backdrop appears with the buttons rather than leaving an empty box.
     */
    .commit-row-actions {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 2px;
        height: 100%;
        margin-left: 4px;
        padding: 0 3px;
        border-radius: 4px;
        visibility: hidden;
        pointer-events: none;
    }

    .commit-row-actions.shown {
        visibility: visible;
        pointer-events: auto;
        background-color: var(--vscode-list-hoverBackground);
    }

    .actions-more {
        display: none;
    }

    /* Compact mode keeps one entry point for every action. */
    .commit-row-actions.compact > :global(.icon-button:not(.actions-more)) {
        display: none;
    }

    .commit-row-actions.compact .actions-more {
        display: inline-flex;
    }
</style>
