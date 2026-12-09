<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { ActionPayload, CommitAction } from '../../../host/ipc/log-view-schemas';
import { t } from '../../../l10n';
import { IconButton } from '../../common/components';
import { ACTIONS_METRICS, planActions } from '../utils/pill-layout';

interface Props {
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
    /** Width the chips' reserved area leaves free on the right. */
    availableWidth: number;
    onAction: (action: CommitAction, payload: ActionPayload) => void;
}

let { shown, changeId, actions, availableWidth, onAction }: Props = $props();

let root: HTMLElement | undefined;
let menuOpen = $state(false);
let pointer = $state<{ x: number; y: number } | null>(null);
/*
 * Actions never appear underneath a pointer that is already sitting where
 * they would show up: the first reveal is skipped until the cursor leaves
 * that area. This keeps a hover aimed at the subject from arming a button
 * the user never moved onto.
 */
let suppressed = $state(false);
let requested = false;

function pointerInside(): boolean {
    const rect = root?.getBoundingClientRect();
    const position = pointer;
    if (!rect || !position) {
        return false;
    }
    return position.x >= rect.left && position.x <= rect.right && position.y >= rect.top && position.y <= rect.bottom;
}

$effect(() => {
    const track = (event: PointerEvent) => {
        pointer = { x: event.clientX, y: event.clientY };
        if (suppressed && !pointerInside()) {
            suppressed = false;
        }
    };
    window.addEventListener('pointermove', track);
    return () => window.removeEventListener('pointermove', track);
});

$effect(() => {
    if (!shown) {
        menuOpen = false;
        suppressed = false;
        requested = false;
        return;
    }
    if (!requested) {
        requested = true;
        suppressed = pointerInside();
    }
});

const visible = $derived(shown && !suppressed);

// The overflow entry point lists the actions it absorbed, not the commit menu.
$effect(() => {
    if (!menuOpen) {
        return;
    }
    const dismiss = (event: PointerEvent) => {
        if (!root?.contains(event.target as Node)) {
            menuOpen = false;
        }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            menuOpen = false;
        }
    };
    window.addEventListener('pointerdown', dismiss, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
        window.removeEventListener('pointerdown', dismiss, true);
        window.removeEventListener('keydown', closeOnEscape);
    };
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

const plan = $derived(planActions(buttons.length, availableWidth));
const shownButtons = $derived(buttons.slice(0, plan.visible));
const foldedButtons = $derived(buttons.slice(plan.visible));

function run(action: CommitAction, event: MouseEvent): void {
    event.stopPropagation();
    menuOpen = false;
    onAction(action, { changeId });
}
</script>

{#if plan.visible > 0 || plan.more}
    <div
        bind:this={root}
        class="commit-row-actions"
        class:shown={visible}
        style="--actions-button-width: {ACTIONS_METRICS.buttonWidth}px; --actions-button-height: {ACTIONS_METRICS.buttonHeight}px; --actions-gap: {ACTIONS_METRICS.gap}px; --actions-padding: {ACTIONS_METRICS.padding}px"
        aria-hidden={!visible}
        inert={!visible}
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
        onfocusin={() => (suppressed = false)}
    >
        {#each shownButtons as button (button.id)}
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
        {#if plan.more}
            <button
                type="button"
                class="icon-button actions-more"
                title={t('More Actions')}
                aria-label={t('More Actions')}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onclick={(e) => {
                    e.stopPropagation();
                    menuOpen = !menuOpen;
                }}
            >
                <span aria-hidden="true" class="codicon codicon-ellipsis"></span>
            </button>
        {/if}
        {#if menuOpen && foldedButtons.length > 0}
            <div class="actions-menu" role="menu" aria-label={t('More Actions')}>
                {#each foldedButtons as button (button.id)}
                    <button
                        type="button"
                        role="menuitem"
                        class="actions-menu-item"
                        onclick={(e) => run(button.id, e)}
                    >
                        <span aria-hidden="true" class="codicon {button.icon}"></span>
                        <span>{button.title}</span>
                    </button>
                {/each}
            </div>
        {/if}
    </div>
{/if}

<style>
    /*
     * Actions float over the tail of the subject: they take no layout space,
     * never resize the row, and stop at the chips' reserved boundary. The
     * buttons have a fixed stride so the plan can fit them without a second
     * layout pass.
     */
    .commit-row-actions {
        position: absolute;
        right: 0;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        gap: var(--actions-gap);
        padding: 0 calc(var(--actions-padding) / 2);
        border-radius: 4px;
        z-index: 2;
        visibility: hidden;
        pointer-events: none;
    }

    /*
     * The metrics come from ACTIONS_METRICS, so the planner and the layout
     * can never drift apart.
     */
    .commit-row-actions :global(.icon-button) {
        flex: 0 0 var(--actions-button-width);
        width: var(--actions-button-width);
        height: var(--actions-button-height);
    }

    /*
     * Frosted surface: the subject continues underneath, so a blurred,
     * translucent backdrop keeps the buttons legible instead of mixing with
     * the text behind them.
     */
    .commit-row-actions.shown {
        visibility: visible;
        pointer-events: auto;
        background-color: color-mix(in srgb, var(--vscode-sideBar-background) 68%, transparent);
        backdrop-filter: blur(6px) saturate(120%);
        -webkit-backdrop-filter: blur(6px) saturate(120%);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vscode-foreground) 9%, transparent);
    }

    /* Fade the surface toward the subject instead of cutting it off. */
    .commit-row-actions.shown::before {
        content: '';
        position: absolute;
        inset: 0 auto 0 -12px;
        width: 12px;
        background: linear-gradient(
            to left,
            color-mix(in srgb, var(--vscode-sideBar-background) 68%, transparent),
            transparent
        );
        pointer-events: none;
    }

    .actions-menu {
        position: absolute;
        right: 0;
        top: calc(100% + 4px);
        display: flex;
        flex-direction: column;
        min-width: 150px;
        padding: 4px;
        border: 1px solid var(--vscode-menu-border, var(--vscode-panel-border));
        border-radius: 6px;
        background-color: var(--vscode-menu-background, var(--vscode-editor-background));
        box-shadow: 0 4px 12px var(--vscode-widget-shadow, rgb(0 0 0 / 0.3));
        z-index: 30;
    }

    .actions-menu-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 8px;
        border: none;
        border-radius: 4px;
        background: none;
        color: var(--vscode-menu-foreground, var(--vscode-foreground));
        font: inherit;
        text-align: left;
        white-space: nowrap;
    }

    .actions-menu-item:hover,
    .actions-menu-item:focus-visible {
        background-color: var(--vscode-menu-selectionBackground, var(--vscode-list-hoverBackground));
        color: var(--vscode-menu-selectionForeground, var(--vscode-foreground));
        outline: none;
    }
</style>
