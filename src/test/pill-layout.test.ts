/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
    ACTIONS_METRICS,
    computePillBudget,
    DEFAULT_PILL_CHROME,
    type MeasureText,
    PILL_BADGE_SCALE,
    PILL_CHIP_GAP,
    PILL_COMPRESS_FLOOR,
    PILL_COMPRESS_THRESHOLD,
    PILL_MAX_BADGE,
    PILL_MIN_BADGE,
    PILL_SUBJECT_GAP,
    type PillBudget,
    type PillItemSpec,
    pillWidthCap,
    planActions,
    plannedDisplayName,
    planPills,
    preparePills,
} from '../core/webview/log/utils/pill-layout';
import { abbreviations, ELLIPSIS, graphemes, tokenFrequencies } from '../core/webview/log/utils/pill-names';

/** Deterministic stand-in for the browser's text metrics. */
const measure: MeasureText = (text, fontPx) => graphemes(text).length * fontPx * 0.55;

const item = (overrides: Partial<PillItemSpec> & Pick<PillItemSpec, 'key' | 'name'>): PillItemSpec => ({
    kind: 'bookmark',
    rank: 4,
    order: 2,
    ...overrides,
});

describe('pill budget', () => {
    const budgetFor = (sharedWidth: number, subjectWidth: number) => {
        const subject = Math.min(subjectWidth, (1 - PILL_COMPRESS_THRESHOLD) * sharedWidth);
        const badge = sharedWidth - subject - PILL_SUBJECT_GAP;
        return { subject, badge };
    };

    it('keeps the subject at (1 - r) of the shared width when it is long', () => {
        const sharedWidth = 328;
        const { subject, badge } = budgetFor(sharedWidth, 260);
        const result = computePillBudget(sharedWidth, 260);
        expect(result.subjectWidth).toBeCloseTo(subject, 6);
        expect(result.badgeBudget).toBeCloseTo(badge, 6);
        expect(result.maxBadgeWidth).toBeCloseTo(pillWidthCap(badge), 6);
    });

    it('never lets the chips exceed the threshold once the subject needs its share', () => {
        const sharedWidth = 1000;
        const { subject, badge } = budgetFor(sharedWidth, sharedWidth * 10);
        const result = computePillBudget(sharedWidth, sharedWidth * 10);
        expect(result.subjectWidth).toBeCloseTo(subject, 6);
        expect(result.badgeBudget).toBeCloseTo(badge, 6);
        expect(result.maxBadgeWidth).toBeCloseTo(pillWidthCap(badge), 6);
    });

    it('lets chips pass the threshold when the subject is short', () => {
        const sharedWidth = 400;
        const subjectWidth = 40;
        const { badge } = budgetFor(sharedWidth, subjectWidth);
        const result = computePillBudget(sharedWidth, subjectWidth);
        expect(result.subjectWidth).toBeCloseTo(subjectWidth, 6);
        expect(result.badgeBudget).toBeCloseTo(badge, 6);
        expect(result.maxBadgeWidth).toBeCloseTo(pillWidthCap(badge), 6);
    });

    it('gives an empty subject everything except the gap', () => {
        const sharedWidth = 400;
        const result = computePillBudget(sharedWidth, 0);
        expect(result.subjectWidth).toBe(0);
        expect(result.badgeBudget).toBeCloseTo(sharedWidth - PILL_SUBJECT_GAP, 6);
    });

    it('caps one chip at the scaled budget within the absolute bounds', () => {
        const scaled = (budget: number) =>
            Math.min(budget, Math.max(PILL_MIN_BADGE, Math.min(budget * PILL_BADGE_SCALE, PILL_MAX_BADGE)));
        for (const budget of [PILL_MIN_BADGE / 2, PILL_MIN_BADGE * 2, PILL_MAX_BADGE * 2]) {
            expect(pillWidthCap(budget)).toBeCloseTo(scaled(budget), 6);
        }
        expect(pillWidthCap(PILL_MAX_BADGE * 2)).toBeCloseTo(PILL_MAX_BADGE, 6);
    });

    it('keeps the compression threshold at or above its floor', () => {
        expect(PILL_COMPRESS_THRESHOLD).toBeGreaterThanOrEqual(PILL_COMPRESS_FLOOR);
    });
});

describe('actions plan', () => {
    const metrics = ACTIONS_METRICS;
    /** Width the group needs for `buttons` buttons, padding included. */
    const roomFor = (buttons: number) =>
        metrics.padding + buttons * metrics.buttonWidth + Math.max(0, buttons - 1) * metrics.gap;

    it('shows every button when the leftover space holds them', () => {
        expect(planActions(4, roomFor(4))).toEqual({ visible: 4, more: false, hidden: 0 });
    });

    it('keeps the leading buttons and folds the tail', () => {
        const shown = 2;
        expect(planActions(4, roomFor(shown + 1))).toEqual({ visible: shown, more: true, hidden: 4 - shown });
    });

    it('falls back to the overflow entry alone when only it fits', () => {
        expect(planActions(4, roomFor(1))).toEqual({ visible: 0, more: true, hidden: 4 });
    });

    it('drops actions only when not even one entry point fits', () => {
        expect(planActions(4, roomFor(1) - 1)).toEqual({ visible: 0, more: false, hidden: 4 });
    });

    it('does not show an overflow entry for a single button', () => {
        expect(planActions(1, roomFor(1))).toEqual({ visible: 1, more: false, hidden: 0 });
    });
});

describe('reference abbreviations', () => {
    const context = { graph: new Map(), row: new Map() };

    it('reveals a bookmark subject before its namespace and then fills the middle', () => {
        const forms = abbreviations('feature/improve-responsive-badge-layout', 'bookmark', context);
        expect(forms).toContain('…layout');
        expect(forms).toContain('…badge-layout');
        expect(forms).toContain('feature/…badge-layout');
        expect(forms).toContain('feature/…responsive-badge-layout');
    });

    it('preserves issue IDs and version qualifiers without cutting them', () => {
        const forms = abbreviations('feature/JJV-142-improve-responsive-badge-layout', 'bookmark', context);
        expect(forms).toContain('…JJV-142…layout');
        expect(forms).toContain('…JJV-142…badge-layout');
        expect(forms).not.toContain('…JJV-142…ve-badge-layout');
        expect(forms.every((text) => text.includes('JJV-142'))).toBe(true);
        const tags = abbreviations('v1.23.0-rc.4+build.20261226', 'tag', context);
        expect(tags[0]).toBe('v1.23.0-rc.4…');
        expect(tags.every((text) => text.startsWith('v1.23.0-rc.4'))).toBe(true);
    });

    it('keeps both ends of workspaces and unstructured Unicode names', () => {
        expect(abbreviations('development-linux', 'workspace', context)).toContain('devel…linux');
        expect(abbreviations('abcdefghij👩‍💻x', 'bookmark', context)[0]).toBe('ab…👩‍💻x');
        expect(abbreviations('main', 'bookmark', context)).toEqual([]);
    });

    it('distinguishes words, namespace owners, and camel case across references', () => {
        for (const [first, second, unique] of [
            ['feature/implement-html-parser', 'feature/implement-json-parser', 'html'],
            ['alice/feature/parser', 'bob/feature/parser', 'alice'],
            ['fix/implementHtmlParser', 'fix/implementJsonParser', 'Html'],
        ]) {
            const row = tokenFrequencies([first, second]);
            expect(abbreviations(first, 'bookmark', { ...context, row })[0]).toContain(unique);
        }
    });

    it('uses loaded names as a stable hint when the last token is common', () => {
        const graph = tokenFrequencies(Array.from({ length: 16 }, (_, i) => `feature/pkg${i}-parser`));
        expect(abbreviations('feature/html-parser', 'bookmark', { ...context, graph })[0]).toContain('html');
    });

    it('keeps complete single-character tokens and prioritizes tickets above trailing numbers', () => {
        const row = tokenFrequencies(['feature/a-parser', 'feature/b-parser']);
        expect(abbreviations('feature/a-parser', 'bookmark', { ...context, row })).toContain('…a-parser');
        expect(abbreviations('feature/unrelated-thing-1', 'bookmark', context)).toContain('…thing-1');
        expect(abbreviations('feature/ABC-123-change-status-1', 'bookmark', context)[0]).toContain('ABC-123');
    });

    it('can shorten the distinguishing word itself when it is too wide', () => {
        const long = `feature/${'subsystem'.repeat(15)}-parser`;
        const row = tokenFrequencies([long, 'feature/other-parser']);
        expect(abbreviations(long, 'bookmark', { ...context, row })[0]).toBe('…sub…');
    });
});

function layout(specs: PillItemSpec[], budget: PillBudget) {
    return planPills(preparePills(specs, measure), budget);
}

function candidatesFor(spec: PillItemSpec, width: number) {
    return preparePills([spec], measure)[0].candidates.filter((entry) => entry.width <= width);
}

describe('pill planning', () => {
    const fiveRefs = [
        item({ key: 'b1', name: 'main', rank: 4, order: 2 }),
        item({ key: 'b2', name: 'feature/incremental-parser-recovery', rank: 4, order: 2 }),
        item({ key: 'b3', name: 'refactor/configuration-model', rank: 4, order: 2, remote: 'upstream' }),
        item({ key: 't1', name: 'v0.4.0-rc.1', kind: 'tag', rank: 5, order: 3 }),
        item({ key: 'w1', name: 'default', kind: 'workspace', rank: 0, order: 0, suffix: '@' }),
    ];

    it('shows every chip in full when the row is wide', () => {
        const plan = layout(fiveRefs, computePillBudget(2400, 10_000));
        expect(plan.hidden).toEqual([]);
        expect(plan.visible.every((entry) => entry.label.text.includes(ELLIPSIS) === false)).toBe(true);
        expect(plan.overflowWidth).toBe(0);
    });

    it('adds counts only from spare space after fitting the names and both arrows', () => {
        const topic = item({ key: 'topic', name: 'topic', statusText: { compact: '↑↓', counted: '↑10+ ↓2' } });
        for (const specs of [[topic], [topic, item({ key: 'other', name: 'other' })]]) {
            const prepared = preparePills(specs, measure);
            const plan = (badgeBudget: number, maxBadgeWidth = badgeBudget) =>
                planPills(prepared, { badgeBudget, maxBadgeWidth, subjectWidth: 0 }).visible;
            const wide = plan(400);
            const total = wide.reduce((sum, entry) => sum + entry.width, (specs.length - 1) * PILL_CHIP_GAP);
            expect(wide[0].label.showCounts).toBe(true);
            expect(plan(total - 1)[0].label.showCounts).toBeFalsy();
            expect(plan(total - 1).map((entry) => entry.label.text)).toEqual(specs.map((spec) => spec.name));
            expect(plan(400, wide[0].width - 1)[0].label.showCounts).toBeFalsy();
            expect(plan(400)[0].label.showCounts).toBe(true);
        }
    });

    it('degrades names before it hides a kind', () => {
        const plan = layout(fiveRefs, computePillBudget(600, 10_000));
        expect(plan.hidden).toEqual([]);
        expect(plan.visible).toHaveLength(fiveRefs.length);
        expect(plan.visible.some((entry) => entry.level !== 'full')).toBe(true);
        expect(plan.visible.some((entry) => entry.level === 'icon' || entry.level === 'initial')).toBe(true);
    });

    it('never renders a chip wider than the adaptive cap', () => {
        const budget = computePillBudget(400, 10_000);
        const plan = layout(fiveRefs, budget);
        for (const entry of plan.visible) {
            expect(entry.width).toBeLessThanOrEqual(budget.maxBadgeWidth);
        }
    });

    it('precomputes progressive labels once for a sweep of row widths', () => {
        let measurements = 0;
        const prepared = preparePills(
            [item({ key: 'one', name: 'feature/improve-responsive-badge-layout' })],
            (...args) => {
                measurements++;
                return measure(...args);
            },
        );
        const initialMeasurements = measurements;
        const labels = new Set<string>();
        let previous = 0;
        for (let width = 70; width <= 800; width++) {
            const budget = computePillBudget(width, 1000);
            const [entry] = planPills(prepared, budget).visible;
            expect(entry.width).toBeGreaterThanOrEqual(previous);
            expect(entry.width).toBeLessThanOrEqual(budget.maxBadgeWidth);
            previous = entry.width;
            labels.add(entry.label.text);
        }
        expect(measurements).toBe(initialMeasurements);
        expect(labels.size).toBeGreaterThan(20);
        expect(labels).toContain('feature/improve-responsive-badge-layout');
    });

    it('counts the overflow button and gaps when choosing how many badges fit', () => {
        const prepared = preparePills(fiveRefs, measure);
        for (let width = 70; width < 800; width += 5) {
            const budget = computePillBudget(width, 1000);
            const plan = planPills(prepared, budget);
            const gaps = Math.max(0, plan.visible.length - (plan.hidden.length ? 0 : 1));
            const used = plan.visible.reduce(
                (sum, entry) => sum + entry.width,
                plan.overflowWidth + gaps * PILL_CHIP_GAP,
            );
            expect(used).toBeLessThanOrEqual(budget.badgeBudget);
            expect(plan.hidden.length).not.toBe(1);
            expect(plan.hidden.length + plan.visible.length).toBe(fiveRefs.length);
        }
    });

    it('keeps all three icons at their exact combined width', () => {
        const refs = [
            item({ key: 'a', name: 'alpha' }),
            item({ key: 'b', name: 'beta' }),
            item({ key: 'c', name: 'gamma' }),
        ];
        const plan = layout(refs, { subjectWidth: 0, badgeBudget: 83, maxBadgeWidth: 100 });
        expect(plan.hidden).toEqual([]);
        expect(plan.overflowWidth).toBe(0);
        expect(plan.visible).toHaveLength(3);
        expect(plan.visible.some((entry) => entry.level === 'icon')).toBe(true);
    });

    it('avoids a lone +1 without exceeding the budget for a status icon', () => {
        const refs = [item({ key: 'a', name: 'alpha', rank: 0 }), item({ key: 'b', name: 'beta', status: true })];
        const plan = layout(refs, { subjectWidth: 0, badgeBudget: 72, maxBadgeWidth: 72 });
        expect(plan.hidden).toEqual(['a', 'b']);
        expect(plan.visible).toEqual([]);
    });

    it('distinguishes identical bookmark and tag names by their icons', () => {
        const refs = [item({ key: 'a', name: 'release' }), item({ key: 'b', name: 'release', kind: 'tag' })];
        const plan = layout(refs, computePillBudget(600, 1000));
        expect(plan.visible.map(({ label }) => label.text)).toEqual(['release', 'release']);
    });

    it('shows the kind of a single reference that cannot fit the cap', () => {
        const plan = layout([item({ key: 'only', name: 'feature/parser' })], {
            subjectWidth: 0,
            badgeBudget: 10,
            maxBadgeWidth: 10,
        });
        expect(plan.hidden).toEqual([]);
        expect(plan.visible).toHaveLength(1);
        expect(plan.visible[0]?.level).toBe('icon');
    });

    it('collapses several references when even the overflow entry barely fits', () => {
        const plan = layout(fiveRefs, { subjectWidth: 0, badgeBudget: 20, maxBadgeWidth: 20 });
        expect(plan.visible).toEqual([]);
        expect(plan.hidden).toHaveLength(fiveRefs.length);
        expect(plan.overflowWidth).toBeLessThanOrEqual(20);
    });

    it('gives two different references distinct display names', () => {
        const collisions = [
            item({ key: 'front', name: 'feature/frontend/parser' }),
            item({ key: 'back', name: 'feature/backend/parser' }),
        ];
        const plan = layout(collisions, computePillBudget(600, 10_000));
        const names = plan.visible.map((entry) => plannedDisplayName(entry.label));
        expect(new Set(names).size).toBe(names.length);
    });

    it('is deterministic for the same width and data', () => {
        const budget = computePillBudget(530, 10_000);
        expect(layout(fiveRefs, budget)).toEqual(layout(fiveRefs, budget));
    });

    it('keeps the natural width of a full name', () => {
        const candidates = candidatesFor(item({ key: 'main', name: 'main' }), 420);
        const full = candidates.find((candidate) => candidate.level === 'full');
        const chrome = DEFAULT_PILL_CHROME;
        expect(full?.width).toBeCloseTo(
            chrome.padding + chrome.icon + chrome.gap + measure('main', chrome.nameFont, chrome.nameWeight),
            6,
        );
    });

    it('sizes an icon-only chip by its kind and status alone', () => {
        const chrome = DEFAULT_PILL_CHROME;
        const [icon] = candidatesFor(item({ key: 'main', name: 'main' }), 420);
        expect(icon.level).toBe('icon');
        expect(icon.text).toBe('');
        expect(icon.width).toBeCloseTo(chrome.padding + chrome.icon, 6);

        const [withStatus] = candidatesFor(item({ key: 'main', name: 'main', status: true }), 420);
        expect(withStatus.width).toBeCloseTo(chrome.padding + chrome.icon + chrome.gap + chrome.status, 6);
    });

    it('uses the first grapheme for the initial level without an ellipsis', () => {
        const candidates = candidatesFor(item({ key: 'w', name: 'default', kind: 'workspace', suffix: '@' }), 420);
        const initial = candidates.find((candidate) => candidate.level === 'initial');
        expect(initial?.text).toBe('d');
        expect(initial?.remote).toBe('');
    });

    it('drops the remote qualifier once the name is gone', () => {
        const candidates = candidatesFor(item({ key: 'r', name: 'main', remote: 'origin' }), 420);
        expect(candidates.find((candidate) => candidate.level === 'icon')?.remote).toBe('');
        expect(candidates.find((candidate) => candidate.level === 'initial')?.remote).toBe('');
        expect(candidates.find((candidate) => candidate.level === 'full')?.remote).toBe('@origin');
    });

    it('shortens a long remote before it gives up the name', () => {
        const spec = item({ key: 'remote', name: 'main', remote: 'upstream-fork-of-the-parser' });
        const candidates = candidatesFor(spec, 130);
        const named = candidates.find((candidate) => candidate.remote !== '');
        expect(named?.remote).not.toBe('@upstream-fork-of-the-parser');
        expect(named?.remote.startsWith('@')).toBe(true);
    });
});
