/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Space allocation and name grading for reference chips.
 *
 * Three decisions stay independent:
 *   - the width budget comes from the row's shared references/subject width;
 *   - where a name is shortened comes from the name's own structure;
 *   - which level each chip gets comes from the group plan below.
 *
 * Everything here is pure: text widths arrive from a measurement callback so
 * the browser owns font metrics and tests can use deterministic numbers.
 */

export type PillKind = 'workspace' | 'bookmark' | 'trunk' | 'tag';

export type PillLevel = 'full' | 'abbreviated' | 'compact' | 'initial' | 'icon';

/** Cheapest first; the planner upgrades along this order. */
export const PILL_LEVELS: readonly PillLevel[] = ['icon', 'initial', 'compact', 'abbreviated', 'full'];

/**
 * Relative value of each level. Icon-only keeps a full interaction target and
 * its kind, so it is worth more than collapsing the chip away.
 */
export const PILL_LEVEL_VALUE: Readonly<Record<PillLevel, number>> = {
    full: 100,
    abbreviated: 85,
    compact: 65,
    initial: 45,
    icon: 30,
};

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
/** Fewer visible characters than this and a name stops identifying anything. */
export const PILL_MIN_READABLE = 3;

export const ELLIPSIS = '…';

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

/** Splits into user-perceived characters so shortening never breaks one. */
export function graphemes(text: string): string[] {
    const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter() : null;
    if (segmenter) {
        return Array.from(segmenter.segment(text), (part) => part.segment);
    }
    return Array.from(text);
}

export function graphemeLength(text: string): number {
    return graphemes(text).length;
}

/** Cuts at a grapheme boundary, keeping the leading part. */
export function takeGraphemes(text: string, count: number): string {
    return graphemes(text).slice(0, Math.max(0, count)).join('');
}

/** Cuts at a grapheme boundary, keeping the trailing part. */
export function takeLastGraphemes(text: string, count: number): string {
    const parts = graphemes(text);
    return parts.slice(Math.max(0, parts.length - Math.max(0, count))).join('');
}

interface NameSplit {
    /** Everything before the final segment, including its separator. */
    namespace: string;
    /** The final path segment. */
    segment: string;
}

function splitNamespace(name: string): NameSplit {
    const index = name.lastIndexOf('/');
    if (index <= 0 || index === name.length - 1) {
        return { namespace: '', segment: name };
    }
    return { namespace: name.slice(0, index + 1), segment: name.slice(index + 1) };
}

interface TokenSplit {
    /** The first token plus its separator, e.g. `v2.0.0-`. */
    head: string;
    /** The trailing token, e.g. `nightly`. */
    tail: string;
    headToken: string;
    tailToken: string;
}

function splitTokens(segment: string, separators = '-_'): TokenSplit | undefined {
    for (let i = segment.length - 1; i > 0; i -= 1) {
        if (separators.includes(segment[i])) {
            return {
                head: segment.slice(0, i + 1),
                tail: segment.slice(i + 1),
                headToken: segment.slice(0, i),
                tailToken: segment.slice(i + 1),
            };
        }
    }
    return undefined;
}

/** Whether a shortened name still carries something that identifies it. */
export function isReadableName(text: string): boolean {
    return graphemeLength(text.replaceAll(ELLIPSIS, '')) >= PILL_MIN_READABLE;
}

export interface NameLevels {
    full: string;
    abbreviated: string;
    compact: string;
}

/**
 * Builds the three name shapes for a kind. Characters are only ever removed;
 * a real name is never rewritten (`feature` stays `feature`, never `feat`).
 */
export function nameLevels(name: string, kind: PillKind): NameLevels {
    const { namespace, segment } = splitNamespace(name);
    if (kind === 'tag') {
        // Tags keep their version prefix; the suffix is the disposable part.
        const tokens = splitTokens(name);
        if (!tokens) {
            return { full: name, abbreviated: name, compact: name };
        }
        return {
            full: name,
            abbreviated: `${tokens.head}${ELLIPSIS}${tokens.tailToken}`,
            compact: `${tokens.headToken}${ELLIPSIS}`,
        };
    }
    if (namespace) {
        const tokens = splitTokens(segment);
        const tail = tokens?.tailToken ?? segment;
        return {
            full: name,
            abbreviated: `${namespace}${ELLIPSIS}${tail}`,
            compact: `${ELLIPSIS}${tail}`,
        };
    }
    const tokens = splitTokens(name);
    if (!tokens) {
        return { full: name, abbreviated: name, compact: name };
    }
    if (kind === 'workspace') {
        // Workspaces keep both ends: the project prefix and the suffix.
        return {
            full: name,
            abbreviated: `${tokens.headToken}-${ELLIPSIS}${tokens.tailToken}`,
            compact: `${ELLIPSIS}${tokens.tailToken}`,
        };
    }
    return {
        full: name,
        abbreviated: `${tokens.head}${ELLIPSIS}${tokens.tail}`,
        compact: `${ELLIPSIS}${tokens.tail}`,
    };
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
    padding: 10,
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
    /** Appended after the shortened name without shortening itself. */
    suffix?: string;
}

interface Candidate extends PillLabel {
    width: number;
    value: number;
}

function chromeWidth(status: boolean, hasLabel: boolean, chrome: PillChrome): number {
    return chrome.padding + chrome.icon + (hasLabel ? chrome.gap : 0) + (status ? chrome.gap + chrome.status : 0);
}

function remoteVariants(remote: string | undefined): string[] {
    if (!remote) {
        return [''];
    }
    const { segment } = splitNamespace(remote);
    const tokens = splitTokens(segment);
    const shortTail = tokens?.tailToken ?? segment;
    const variants = [`@${remote}`, `@${ELLIPSIS}${shortTail}`, `@${takeLastGraphemes(remote, PILL_MIN_READABLE)}`];
    return [...new Set(variants)];
}

/** Picks the most complete remote that lets the chip fit the cap. */
function bestRemote(
    remote: string | undefined,
    cap: number,
    fitted: (remote: string) => number,
): { remote: string; width: number } | undefined {
    for (const variant of remoteVariants(remote)) {
        const width = fitted(variant);
        if (width <= cap) {
            return { remote: variant, width };
        }
    }
    return undefined;
}

/**
 * All usable levels for one chip. A level whose narrowest rendering still
 * exceeds the cap cannot be used: the chip collapses instead of clipping a
 * name it cannot show.
 */
export function pillCandidates(
    spec: PillItemSpec,
    maxBadgeWidth: number,
    measure: MeasureText,
    chrome: PillChrome = DEFAULT_PILL_CHROME,
): Candidate[] {
    const levels = nameLevels(spec.name, spec.kind);
    const candidates: Candidate[] = [];
    for (const level of PILL_LEVELS) {
        const candidate = levelCandidate(spec, level, levels, measure, chrome, maxBadgeWidth);
        if (!candidate || candidate.width > maxBadgeWidth) {
            continue;
        }
        candidates.push(candidate);
    }
    return candidates;
}

function levelBaseText(spec: PillItemSpec, level: PillLevel, levels: NameLevels): string {
    if (level === 'icon') {
        return '';
    }
    if (level === 'initial') {
        return initialName(spec.name);
    }
    return `${levels[level]}${spec.suffix ?? ''}`;
}

/** The first user-perceived character, with no ellipsis to waste space. */
export function initialName(name: string): string {
    return graphemes(name)[0] ?? '';
}

function levelCandidate(
    spec: PillItemSpec,
    level: PillLevel,
    levels: NameLevels,
    measure: MeasureText,
    chrome: PillChrome,
    maxBadgeWidth: number,
): Candidate | undefined {
    const base = levelBaseText(spec, level, levels);
    if (level !== 'full' && level !== 'icon' && level !== 'initial' && !isReadableName(base)) {
        return undefined;
    }
    // Icon-only and initial keep a bare kind; the remote only rides with a name.
    const withRemote = level !== 'icon' && level !== 'initial';
    const hasLabel = base.length > 0;
    const fitted = (remote: string): number =>
        chromeWidth(Boolean(spec.status), hasLabel, chrome) +
        measure(base, chrome.nameFont, chrome.nameWeight) +
        (remote ? measure(remote, chrome.remoteFont, chrome.remoteWeight) : 0);
    const remote = withRemote ? bestRemote(spec.remote, maxBadgeWidth, fitted) : { remote: '', width: fitted('') };
    if (!remote) {
        return undefined;
    }
    return {
        level,
        text: base,
        remote: remote.remote,
        width: remote.width,
        value: PILL_LEVEL_VALUE[level],
    };
}

/**
 * The chip's last resort before collapsing: icon, kind, and status, ignoring
 * the width cap. Used only when a lone collapsed reference would otherwise
 * become a `+1`, which conveys less than its kind does.
 */
export function iconOnlyCandidate(
    spec: PillItemSpec,
    measure: MeasureText,
    chrome: PillChrome = DEFAULT_PILL_CHROME,
): Candidate {
    const hasLabel = false;
    const width = chromeWidth(Boolean(spec.status), hasLabel, chrome) + measure('', chrome.nameFont, chrome.nameWeight);
    return { level: 'icon', text: '', remote: '', width, value: PILL_LEVEL_VALUE.icon };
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
    /** Width reserved for `+N`; zero when nothing is collapsed. */
    overflowWidth: number;
}

interface WorkingItem {
    spec: PillItemSpec;
    candidates: Candidate[];
    chosen: Candidate;
    importance: number;
}

function candidateAt(item: WorkingItem, level: PillLevel): Candidate | undefined {
    return item.candidates.find((candidate) => candidate.level === level);
}

function widerLevel(level: PillLevel): PillLevel | undefined {
    const index = PILL_LEVELS.indexOf(level);
    return index >= 0 && index < PILL_LEVELS.length - 1 ? PILL_LEVELS[index + 1] : undefined;
}

function cheapestCandidate(candidates: Candidate[]): Candidate {
    let best = candidates[0];
    for (const candidate of candidates) {
        if (candidate.width < best.width || (candidate.width === best.width && candidate.value < best.value)) {
            best = candidate;
        }
    }
    return best;
}

function usedWidth(items: readonly WorkingItem[], overflow: number): number {
    const gaps =
        Math.max(0, items.length - 1) * PILL_CHIP_GAP + (overflow > 0 ? (items.length > 0 ? PILL_CHIP_GAP : 0) : 0);
    return items.reduce((sum, item) => sum + item.chosen.width, 0) + gaps + overflow;
}

function compareImportance(a: WorkingItem, b: WorkingItem): number {
    return (
        b.importance - a.importance ||
        a.spec.rank - b.spec.rank ||
        a.spec.order - b.spec.order ||
        a.spec.name.localeCompare(b.spec.name)
    );
}

function forceIcon(spec: PillItemSpec, measure: MeasureText, chrome: PillChrome): WorkingItem {
    const candidate = iconOnlyCandidate(spec, measure, chrome);
    return {
        spec,
        candidates: [candidate],
        chosen: candidate,
        importance: importanceForRank(spec.rank),
    };
}

function sortForDisplay(a: WorkingItem, b: WorkingItem): number {
    return (
        a.spec.order - b.spec.order || a.spec.name.localeCompare(b.spec.name) || a.spec.key.localeCompare(b.spec.key)
    );
}

/**
 * Chooses a level for every chip.
 *
 * Every chip starts at its cheapest readable level and is then upgraded while
 * the budget allows, most important first by value per pixel. Chips that do
 * not fit at their cheapest level are collapsed lowest-importance first, and
 * only then does `+N` claim width. Levels stay at or below `maxBadgeWidth`.
 */
export function planPills(
    specs: readonly PillItemSpec[],
    budget: PillBudget,
    measure: MeasureText,
    chrome: PillChrome = DEFAULT_PILL_CHROME,
): PillPlan {
    const working: WorkingItem[] = [];
    for (const spec of specs) {
        const candidates = pillCandidates(spec, budget.maxBadgeWidth, measure, chrome);
        if (candidates.length === 0) {
            continue;
        }
        working.push({
            spec,
            candidates,
            chosen: cheapestCandidate(candidates),
            importance: importanceForRank(spec.rank),
        });
    }
    // A chip the cap cannot hold at any level is collapsed, not clipped.
    const unrenderable = specs.filter((spec) => !working.some((entry) => entry.spec.key === spec.key));
    if (working.length === 0) {
        // A lone reference still shows its kind; `+1` alone would say less.
        if (unrenderable.length === 1) {
            const forced = forceIcon(unrenderable[0], measure, chrome);
            return {
                visible: [
                    {
                        key: forced.spec.key,
                        level: forced.chosen.level,
                        label: {
                            level: forced.chosen.level,
                            text: forced.chosen.text,
                            remote: forced.chosen.remote,
                        },
                        width: forced.chosen.width,
                    },
                ],
                hidden: [],
                overflowWidth: 0,
            };
        }
        return {
            visible: [],
            hidden: unrenderable.map((spec) => spec.key),
            overflowWidth: unrenderable.length > 0 ? Math.min(PILL_OVERFLOW_WIDTH, budget.badgeBudget) : 0,
        };
    }
    const byImportance = [...working].sort(compareImportance);

    // Everything at its cheapest level, collapsed from the least important end.
    const visible = [...byImportance];
    let overflow = 0;
    while (visible.length > 0 && usedWidth(visible, 0) > budget.badgeBudget) {
        visible.pop();
        overflow = PILL_OVERFLOW_WIDTH;
    }
    if (visible.length === 0) {
        overflow = PILL_OVERFLOW_WIDTH;
    }
    // The overflow entry is the only thing needing room when all chips collapse.
    if (overflow > 0 && budget.badgeBudget < overflow) {
        overflow = budget.badgeBudget;
    }

    // Spend what is left on wider names, best readability gain per pixel first.
    let changed = true;
    while (changed) {
        changed = false;
        const remaining = budget.badgeBudget - usedWidth(visible, overflow);
        if (remaining <= 0) {
            break;
        }
        let best: { item: WorkingItem; next: Candidate; density: number } | undefined;
        for (const item of visible) {
            const nextLevel = widerLevel(item.chosen.level);
            if (!nextLevel) {
                continue;
            }
            const next = candidateAt(item, nextLevel);
            if (!next || next.value <= item.chosen.value) {
                continue;
            }
            const gain = (next.value - item.chosen.value) * item.importance;
            // A shorter full name is a free upgrade; only growth needs budget.
            const delta = next.width - item.chosen.width;
            if (delta > remaining) {
                continue;
            }
            const density = gain / Math.max(1, delta);
            if (!best || density > best.density) {
                best = { item, next, density };
            }
        }
        if (!best) {
            break;
        }
        best.item.chosen = best.next;
        changed = true;
    }

    // Two different references must not end up with the same visible name.
    resolveCollisions(visible, budget.badgeBudget, overflow);

    // Never collapse down to a single `+1`: the last hidden chip keeps its
    // kind, status and interaction target as an icon instead.
    let hiddenItems = working.filter((item) => !visible.includes(item));
    const hiddenSpecs = [
        ...hiddenItems.map((item) => item.spec),
        ...unrenderable.filter((spec) => !working.some((item) => item.spec.key === spec.key)),
    ];
    if (hiddenSpecs.length === 1) {
        const spec = hiddenSpecs[0];
        const existing = working.find((item) => item.spec.key === spec.key);
        if (existing) {
            existing.chosen = iconOnlyCandidate(spec, measure, chrome);
            visible.push(existing);
        } else {
            visible.push(forceIcon(spec, measure, chrome));
        }
        hiddenItems = [];
        overflow = 0;
    }

    const display = [...visible].sort(sortForDisplay);
    const hidden = hiddenItems.sort(sortForDisplay).map((item) => item.spec.key);
    const overflowWidth = hidden.length > 0 ? PILL_OVERFLOW_WIDTH : 0;
    return {
        visible: display.map((item) => ({
            key: item.spec.key,
            level: item.chosen.level,
            label: { level: item.chosen.level, text: item.chosen.text, remote: item.chosen.remote },
            width: item.chosen.width,
        })),
        hidden,
        overflowWidth,
    };
}

/**
 * When shortening makes two chips read the same, the less important one is
 * widened if possible and otherwise collapsed; the plan never depends on the
 * shortened text to identify a reference (identity stays the original name).
 */
function resolveCollisions(visible: WorkingItem[], badgeBudget: number, overflow: number): void {
    const seen = new Map<string, WorkingItem>();
    for (const item of [...visible].sort(sortForDisplay)) {
        // Icon-only chips carry no name, so there is no text to collide.
        if (!item.chosen.text) {
            continue;
        }
        const label = `${item.chosen.text}${item.chosen.remote}`;
        const clash = seen.get(label);
        if (!clash) {
            seen.set(label, item);
            continue;
        }
        let resolved = false;
        for (const level of ['abbreviated', 'full'] as const) {
            const candidate = candidateAt(item, level);
            if (!candidate) {
                continue;
            }
            const current = usedWidth(visible, overflow);
            if (current - item.chosen.width + candidate.width <= badgeBudget) {
                item.chosen = candidate;
                seen.set(`${candidate.text}${candidate.remote}`, item);
                resolved = true;
                break;
            }
        }
        if (!resolved) {
            const index = visible.indexOf(item);
            if (index >= 0) {
                visible.splice(index, 1);
            }
        }
    }
}

/** Display text for a plan entry; used for tooltips and tests. */
export function plannedDisplayName(label: PillLabel): string {
    return `${label.text}${label.remote}`;
}
