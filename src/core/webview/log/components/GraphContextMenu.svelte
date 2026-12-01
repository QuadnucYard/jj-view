<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { onDestroy } from 'svelte';
import type { GraphMenuContext } from '../../../host/ipc/log-view-schemas';
import type { ContextMenuGroup } from '../../../menu/menu-types';
import ContextMenu from '../../common/menu/ContextMenu.svelte';
import { extractVsCodeContext } from '../../common/menu/context-menu-utils';

interface Props {
    repositoryPath: string;
    resolveMenu: (context: GraphMenuContext) => Promise<readonly ContextMenuGroup[]>;
    selectCommand: (command: string, context: GraphMenuContext) => void;
}

let { repositoryPath, resolveMenu, selectCommand }: Props = $props();
let menu = $state<{
    x: number;
    y: number;
    context: GraphMenuContext;
    groups: readonly ContextMenuGroup[];
}>();
let request = 0;
let pending = false;
let previousFocus: HTMLElement | null = null;

function closeMenu(): void {
    request++;
    pending = false;
    menu = undefined;
    previousFocus = null;
}

onDestroy(closeMenu);

async function openMenu(event: MouseEvent): Promise<void> {
    const focus = previousFocus ?? document.activeElement;
    closeMenu();
    const target = event.target instanceof Element ? event.target : null;
    const context = extractVsCodeContext(target);
    if (!context?.preventDefaultContextMenuItems || context.graphRepositoryPath !== repositoryPath) {
        return;
    }

    // Intercept the event before VS Code's bubbling listener opens its workbench menu.
    event.preventDefault();
    event.stopPropagation();
    previousFocus = focus instanceof HTMLElement ? focus : null;
    const currentRequest = ++request;
    pending = true;
    try {
        const groups = await resolveMenu(context);
        if (currentRequest !== request) {
            return;
        }
        if (groups.length === 0) {
            closeMenu();
            return;
        }
        menu = { x: event.clientX, y: event.clientY, context, groups };
    } catch {
        if (currentRequest === request) {
            closeMenu();
        }
    } finally {
        if (currentRequest === request) {
            pending = false;
        }
    }
}

function handleEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || (!pending && !menu)) {
        return;
    }
    event.preventDefault();
    const focus = previousFocus;
    closeMenu();
    focus?.focus();
}
</script>

<svelte:window
    oncontextmenucapture={openMenu}
    onkeydowncapture={handleEscape}
    onpointerdowncapture={() => { if (pending) closeMenu(); }}
    onblur={closeMenu}
    onresize={closeMenu}
/>

{#if menu}
    <ContextMenu
        x={menu.x}
        y={menu.y}
        groups={menu.groups}
        onSelect={(command) => {
            if (menu) selectCommand(command, menu.context);
        }}
        onClose={closeMenu}
    />
{/if}
