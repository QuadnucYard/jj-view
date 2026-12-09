<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import type { Snippet } from 'svelte';
import type { PillAge } from '../utils/pill-age';

interface Props {
    children?: Snippet;
    title?: string;
    className?: string;
    style?: string;
    copyName?: string;
    /** Reference target age; always shown in the tooltip. */
    age?: PillAge;
    /** Whether that age also fades the chip's fill and outline. */
    fadeWithAge?: boolean;
}

let { children, title, className = '', style = '', copyName, age, fadeWithAge = false }: Props = $props();
</script>

<span
    data-vscode-context={copyName ? JSON.stringify({ copyName, preventDefaultContextMenuItems: true }) : undefined}
    title={age ? [title, age.detail].filter(Boolean).join('\n') : title}
    class="bookmark-pill {className}"
    {style}
    style:--pill-age-freshness={fadeWithAge ? age?.freshness : undefined}
>
    {@render children?.()}
</span>

<style>
    /*
     * Reference chip from the graph layout lab. A chip carries three tones of
     * one kind hue: a saturated label, a pale fill, and a mid-tone outline.
     * All three are mixed here from the kind accent and the pane surface, so
     * the theme stays in charge and no color is hardcoded.
     *
     * Tuning knobs, all overridable per kind:
     *   --pill-tint-share  accent share of the fill (default 13%)
     *   --pill-edge-share  accent share of the outline (default 45%)
     *   --pill-radius, --pill-height, --pill-font-size, --pill-max-width
     */
    .bookmark-pill {
        --pill-surface: var(--vscode-sideBar-background, var(--vscode-editor-background));
        --pill-accent: var(--vscode-foreground);
        /*
         * Age fades the fill and outline toward the pane surface. Text, icons
         * and status stay at full contrast, so an old reference never reads as
         * disabled. Pointing at the chip restores its full strength.
         */
        --pill-freshness: var(--pill-age-freshness, 1);
        --pill-foreground-tone: color-mix(in srgb, var(--pill-accent) 85%, var(--vscode-foreground));
        --pill-fill-tone: color-mix(
            in srgb,
            var(--pill-accent) calc(var(--pill-tint-share, 13%) * var(--pill-freshness)),
            var(--pill-surface)
        );
        --pill-edge-tone: color-mix(
            in srgb,
            var(--pill-accent) calc(var(--pill-edge-share, 45%) * max(0.6, var(--pill-freshness))),
            var(--pill-surface)
        );
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: flex-start;
        gap: 4px;
        height: var(--pill-height, 22px);
        max-width: var(--pill-max-width, 160px);
        min-width: 22px;
        padding: 0 5px;
        /* Only local+remote, remote-only and the current workspace show an outline. */
        border: 1px solid transparent;
        border-radius: var(--pill-radius, 5px);
        background-color: var(--pill-fill-tone);
        color: var(--pill-foreground-tone);
        font-family: inherit;
        font-size: var(--pill-font-size, 11.5px);
        font-weight: 500;
        line-height: 1.1;
        white-space: nowrap;
        overflow: hidden;
        flex-shrink: 1;
        vertical-align: middle;
        user-select: none;
    }

    /* Existence channels: a remote-only chip is unfilled, a synced one is ringed. */
    .bookmark-pill.remote {
        background-color: var(--pill-surface);
        border-color: var(--pill-edge-tone);
    }

    .bookmark-pill.both,
    .bookmark-pill.current {
        border-color: var(--pill-edge-tone);
    }

    /* The current workspace is the one chip whose identity is reinforced. */
    .bookmark-pill.current {
        font-weight: 600;
        box-shadow: inset 0 0 0 0.5px var(--pill-foreground-tone);
    }

    /*
     * Pointing at a chip strengthens its outline only. The fill keeps the age
     * encoding, so hovering a row can never make an old reference look new.
     */
    .bookmark-pill:hover,
    .bookmark-pill:focus-visible,
    .bookmark-pill.active {
        border-color: var(--pill-foreground-tone);
        filter: brightness(0.97);
    }

    .bookmark-pill:active {
        filter: brightness(0.94);
    }

    /* Icons inherit the label tone; status glyphs recolor themselves. */
    .bookmark-pill :global(.codicon) {
        font-size: 13px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    /*
     * The name splits between a shrinkable head and a fixed tail, so a long
     * reference shortens in the middle (`feature/…parser`) and keeps the
     * segment that identifies it.
     */
    .bookmark-pill :global(.pill-label) {
        display: inline-flex;
        min-width: 0;
        line-height: normal;
    }

    .bookmark-pill :global(.pill-head) {
        flex: 0 1 auto;
        min-width: 8ch;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .bookmark-pill :global(.pill-tail) {
        flex: 1 1 auto;
        min-width: 2ch;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* The remote qualifier is a secondary channel, smaller than the name. */
    .bookmark-pill :global(.pill-remote) {
        flex: none;
        max-width: 72px;
        overflow: hidden;
        text-overflow: ellipsis;
        opacity: 0.8;
        font-size: 10px;
        line-height: normal;
    }

    /* State suffixes sit behind a divider so they never merge with the name. */
    .bookmark-pill :global(.pill-status) {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding-left: 4px;
        border-left: 1px solid var(--pill-edge-tone);
        font-size: 10.5px;
        font-weight: 650;
        color: var(--vscode-descriptionForeground, var(--pill-foreground-tone));
    }

    /* Severity owns the glyph color, never the whole chip. */
    .bookmark-pill :global(.pill-status.warning) {
        color: var(--vscode-editorWarning-foreground, var(--vscode-charts-orange, var(--pill-foreground-tone)));
    }

    .bookmark-pill :global(.pill-status.error) {
        color: var(--vscode-charts-red, var(--pill-foreground-tone));
    }
</style>
