/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { abbreviations, graphemes, type NameContext, type PillKind, tokenFrequencies } from './pill-names';

export type PillLevel = 'full' | 'abbreviated' | 'initial' | 'icon';

/**
 * Shared width the chip group may claim before it compresses. Below this
 * threshold the group only shrinks when the subject would lose its own
 * readable share; the threshold is soft, so a short subject lets chips grow.
 */
export const PILL_COMPRESS_THRESHOLD = 0.6;
/** The threshold must never drop below this, however narrow the view is. */
export const PILL_COMPRESS_FLOOR = 0.5;
export const PILL_MIN_BADGE = 120;
/** Single-chip cap relative to the group budget. */
export const PILL_BADGE_SCALE = 0.8;
export const PILL_MAX_BADGE = 420;
export const PILL_CHIP_GAP = 4;
/** Gap between the chip group and the subject. */
export const PILL_SUBJECT_GAP = 6;
/** Reserve for the `+N` chip; only counted when something is collapsed. */
export const PILL_OVERFLOW_WIDTH = 42;

export interface PillBudget {
    /** Space the subject keeps. */
    subjectWidth: number;
    /** Space the chip group may occupy. */
    badgeBudget: number;
    /** Largest width a single chip may take. */
    maxBadgeWidth: number;
}

export function clamp(min: number, value: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/**
 * `B0 = max(rW, W - S)` keeps the 60% threshold soft: a short subject lets
 * the chips use the row. Actions float over the subject and take whatever the
 * chips reserved does not use, so they never shrink the shared width:
 * `C = min(B0, clamp(120, 0.8B0, 420))`.
 */
export function computePillBudget(sharedWidth: number, subjectWidth: number): PillBudget {
    const width = Math.max(0, sharedWidth);
    const subject = Math.min(Math.max(0, subjectWidth), (1 - PILL_COMPRESS_THRESHOLD) * width, width);
    const reserved = Math.max(PILL_COMPRESS_THRESHOLD * width, width - subject);
    const badgeBudget = Math.max(0, Math.min(reserved, width) - PILL_SUBJECT_GAP);
    return { subjectWidth: subject, badgeBudget, maxBadgeWidth: pillWidthCap(badgeBudget) };
}

/** Largest width one chip may take for a given group budget. */
export function pillWidthCap(badgeBudget: number): number {
    const budget = Math.max(0, badgeBudget);
    return Math.min(budget, clamp(PILL_MIN_BADGE, budget * PILL_BADGE_SCALE, PILL_MAX_BADGE));
}

/** Metrics of one action button and the group that holds them. */
export interface ActionsMetrics {
    buttonWidth: number;
    buttonHeight: number;
    gap: number;
    padding: number;
}

export const ACTIONS_METRICS: ActionsMetrics = { buttonWidth: 20, buttonHeight: 24, gap: 2, padding: 6 };

export interface ActionsPlan {
    /** Leading buttons that fit, in order. */
    visible: number;
    /** Whether the overflow entry point is shown. */
    more: boolean;
    /** Buttons folded into the overflow menu. */
    hidden: number;
}

/**
 * Fits actions into the space left after the chips' reserved width, collapsing
 * from the right: leading buttons stay, the tail moves into the overflow menu.
 * Actions only disappear when not even one entry point fits.
 */
export function planActions(
    count: number,
    availableWidth: number,
    metrics: ActionsMetrics = ACTIONS_METRICS,
): ActionsPlan {
    const inner = Math.max(0, availableWidth - metrics.padding);
    const stride = metrics.buttonWidth + metrics.gap;
    const all = count * metrics.buttonWidth + Math.max(0, count - 1) * metrics.gap;
    if (all <= inner) {
        return { visible: count, more: false, hidden: 0 };
    }
    if (inner < metrics.buttonWidth) {
        return { visible: 0, more: false, hidden: count };
    }
    const usable = inner - stride;
    const visible = Math.max(0, Math.min(count, Math.floor((usable + metrics.gap) / stride)));
    return { visible, more: true, hidden: count - visible };
}

/** Importance of a chip when space runs out; lower rank is more important. */
export function importanceForRank(rank: number): number {
    return Math.max(0.2, 1 / (1 + Math.max(0, rank) * 0.5));
}

export interface PillChrome {
    padding: number;
    icon: number;
    gap: number;
    status: number;
    nameFont: number;
    nameWeight: number;
    remoteFont: number;
    remoteWeight: number;
}

export const DEFAULT_PILL_CHROME: PillChrome = {
    padding: 12, // 5px on each side plus the two 1px borders.
    icon: 13,
    gap: 4,
    status: 18,
    nameFont: 11.5,
    nameWeight: 500,
    remoteFont: 10,
    remoteWeight: 500,
};

export type MeasureText = (text: string, fontPx: number, weight: number) => number;

export interface PillLabel {
    level: PillLevel;
    /** Name text; `…` marks removed characters. */
    text: string;
    /** Remote qualifier, `@remote` form; empty when it could not be shown. */
    remote: string;
    /** Extra space was available for the numeric status after fitting the names. */
    showCounts?: boolean;
}

export interface PillItemSpec {
    key: string;
    kind: PillKind;
    /** Full reference name, without the remote qualifier. */
    name: string;
    /** Remote name without `@`. */
    remote?: string;
    rank: number;
    order: number;
    /** Whether a status glyph or marker sits behind the name. */
    status?: boolean;
    /** Textual statuses have variable widths, unlike fixed-size icons. */
    statusText?: { compact: string; counted?: string };
    /** Appended after the shortened name without shortening itself. */
    suffix?: string;
}

interface Candidate extends PillLabel {
    width: number;
    identity: string;
}

export interface PillPlanEntry {
    key: string;
    level: PillLevel;
    label: PillLabel;
    width: number;
}

export interface PillPlan {
    /** Visible chips in display order. */
    visible: PillPlanEntry[];
    /** Keys of collapsed chips in display order. */
    hidden: string[];
    overflowWidth: number;
}

interface PreparedPill {
    spec: PillItemSpec;
    candidates: Candidate[];
    countWidth: number;
}

/**
 * Keep the shortest spelling of a remote alongside abbreviated names.
 * Restore the full qualifier once the name fits. A remote always keeps @.
 */
function remoteForms(remote: string | undefined, context: NameContext): string[] {
    if (!remote) {
        return [''];
    }
    const forms = abbreviations(remote, 'bookmark', context);
    return [...forms, remote].map((text) => `@${text}`);
}

/** Width-independent work. The result is owned by the row, never a global cache. */
export function preparePills(
    specs: readonly PillItemSpec[],
    measure: MeasureText,
    graph: ReadonlyMap<string, number> = new Map(),
    chrome: PillChrome = DEFAULT_PILL_CHROME,
): PreparedPill[] {
    const row = tokenFrequencies(specs.flatMap(({ name, remote }) => (remote ? [name, remote] : [name])));
    const context = { row, graph };
    return specs.map((spec) => {
        // BasePill's status has a 1px divider and 4px of inset before the text.
        const statusWidth = (text: string) => 5 + Math.ceil(measure(text, 12, 600));
        const marker = spec.statusText ? statusWidth(spec.statusText.compact) : spec.status ? chrome.status : 0;
        const countWidth = spec.statusText?.counted ? statusWidth(spec.statusText.counted) - marker : 0;
        const base = chrome.padding + chrome.icon + (marker ? chrome.gap + marker : 0);
        const candidates: Candidate[] = [{ level: 'icon', text: '', remote: '', width: base, identity: '' }];
        const widthOf = (text: string) => base + chrome.gap + measure(text, chrome.nameFont, chrome.nameWeight);
        const initial = graphemes(spec.name)[0] ?? '';
        candidates.push({
            level: 'initial',
            text: initial,
            remote: '',
            width: widthOf(initial),
            identity: `${spec.kind}:${initial}`,
        });

        const remotes = remoteForms(spec.remote, context).map((remote) => ({
            remote,
            width: remote ? measure(remote, chrome.remoteFont, chrome.remoteWeight) : 0,
        }));
        const names = [...abbreviations(spec.name, spec.kind, context), spec.name];
        // Later forms retain more information. Discard shorter spellings
        // that cost at least as much (kerning, wide ellipses, single letters).
        function append(text: string, width: number, index: number) {
            const remote = remotes[index].remote;
            const total = width + remotes[index].width;
            if (total > PILL_MAX_BADGE) {
                return;
            }
            while (candidates.length > 1 && candidates[candidates.length - 1].width >= total) {
                candidates.pop();
            }
            const full = text === spec.name + (spec.suffix ?? '') && index === remotes.length - 1;
            candidates.push({
                level: full ? 'full' : 'abbreviated',
                text,
                remote,
                width: total,
                identity: `${spec.kind}:${text}${remote}`,
            });
        }
        for (const name of names) {
            const text = name + (spec.suffix ?? '');
            const width = widthOf(text);
            append(text, width, 0);
            if (name === spec.name) {
                for (let i = 1; i < remotes.length; i++) {
                    append(text, width, i);
                }
            }
        }
        return { spec, candidates, countWidth };
    });
}

function compareImportance(a: PreparedPill, b: PreparedPill): number {
    return a.spec.rank - b.spec.rank || a.spec.order - b.spec.order || a.spec.name.localeCompare(b.spec.name);
}

function planEntry(item: PreparedPill, label: Candidate, limit: number): PillPlanEntry {
    const { countWidth } = item;
    const showCounts = countWidth > 0 && label.level === 'full' && label.width + countWidth <= limit;
    return {
        key: item.spec.key,
        level: label.level,
        label: showCounts ? { ...label, showCounts } : label,
        width: label.width + (showCounts ? countWidth : 0),
    };
}

/**
 * Reserve icons and overflow first, then share space among the visible
 * names. Grow in order of text width adjusted for priority, giving every
 * reference a chance at a readable label before expanding longer names.
 */
export function planPills(prepared: readonly PreparedPill[], budget: PillBudget): PillPlan {
    const { badgeBudget, maxBadgeWidth } = budget;
    if (prepared.length === 0) {
        return { visible: [], hidden: [], overflowWidth: 0 };
    }
    if (prepared.length === 1) {
        // The common case needs only a lookup. Even in a tiny pane preserve
        // the lone reference's icon and interaction target instead of +1.
        const { candidates } = prepared[0];
        const limit = Math.min(badgeBudget, maxBadgeWidth);
        const label = candidates.findLast((entry) => entry.width <= limit) ?? candidates[0];
        return {
            visible: [planEntry(prepared[0], label, limit)],
            hidden: [],
            overflowWidth: 0,
        };
    }
    const visible = prepared.filter(({ candidates }) => candidates[0].width <= maxBadgeWidth).sort(compareImportance);
    let used = visible.reduce((sum, item) => sum + item.candidates[0].width + PILL_CHIP_GAP, 0);
    const required = () => used + (visible.length < prepared.length ? PILL_OVERFLOW_WIDTH : -PILL_CHIP_GAP);
    // A status marker can make the last icon wider than +1. In that case
    // fold a second reference into the menu to respect the subject's share.
    while (visible.length && (required() > badgeBudget || visible.length === prepared.length - 1)) {
        const removed = visible.pop();
        if (removed) {
            used -= removed.candidates[0].width + PILL_CHIP_GAP;
        }
    }
    let remaining = badgeBudget - required();
    const chosen = new Map(visible.map((item) => [item, 0]));
    const labels = new Set<string>();
    while (remaining > 0) {
        let best: { item: PreparedPill; index: number; cost: number } | undefined;
        for (const item of visible) {
            const current = chosen.get(item) ?? 0;
            const candidates = item.candidates;
            const limit = Math.min(maxBadgeWidth, candidates[current].width + remaining);
            for (let i = current + 1; i < candidates.length; i++) {
                const next = candidates[i];
                if (next.width > limit) {
                    break;
                }
                if (labels.has(next.identity)) {
                    continue;
                }
                const growth = next.width - candidates[0].width;
                const cost = growth / importanceForRank(item.spec.rank);
                if (!best || cost < best.cost) {
                    best = { item, index: i, cost };
                }
                break;
            }
        }
        if (!best) {
            break;
        }
        const { item, index } = best;
        const previous = item.candidates[chosen.get(item) ?? 0];
        const next = item.candidates[index];
        remaining -= next.width - previous.width;
        labels.delete(previous.identity);
        labels.add(next.identity);
        chosen.set(item, index);
    }

    const entries: PillPlanEntry[] = [];
    const hidden: string[] = [];
    for (const item of prepared) {
        const index = chosen.get(item);
        if (index === undefined) {
            hidden.push(item.spec.key);
            continue;
        }
        const label = item.candidates[index];
        // Spend only spare pixels on counts, never a sibling's name or the subject.
        const entry = planEntry(item, label, Math.min(maxBadgeWidth, label.width + remaining));
        remaining -= entry.width - label.width;
        entries.push(entry);
    }
    return { visible: entries, hidden, overflowWidth: hidden.length ? Math.min(PILL_OVERFLOW_WIDTH, badgeBudget) : 0 };
}

export function plannedDisplayName(label: PillLabel): string {
    return `${label.text}${label.remote}`;
}
