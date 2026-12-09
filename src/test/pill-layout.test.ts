/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
    computePillBudget,
    DEFAULT_PILL_CHROME,
    ELLIPSIS,
    graphemeLength,
    type MeasureText,
    nameLevels,
    type PillItemSpec,
    pillCandidates,
    plannedDisplayName,
    planPills,
} from '../core/webview/log/utils/pill-layout';

/** Deterministic stand-in for the browser's text metrics. */
const measure: MeasureText = (text, fontPx) => graphemeLength(text) * fontPx * 0.55;

const item = (overrides: Partial<PillItemSpec> & Pick<PillItemSpec, 'key' | 'name'>): PillItemSpec => ({
    kind: 'bookmark',
    rank: 4,
    order: 2,
    ...overrides,
});

describe('pill budget', () => {
    it.each([
        [160, 112, 48, 48],
        [240, 112, 128, 120],
        [400, 168, 232, 200],
        [600, 252, 348, 300],
        [1000, 300, 700, 420],
        [2400, 300, 2100, 420],
    ])('splits %ipx with a long subject into %i / %i / %i', (shared, subject, budget, cap) => {
        const result = computePillBudget(shared, 10_000);
        expect(result.subjectWidth).toBeCloseTo(subject, 6);
        expect(result.badgeBudget).toBeCloseTo(budget, 6);
        expect(result.maxBadgeWidth).toBeCloseTo(cap, 6);
    });

    it('keeps a short subject at its natural width', () => {
        const result = computePillBudget(400, 40);
        expect(result.subjectWidth).toBe(40);
        expect(result.badgeBudget).toBe(360);
    });

    it('never reserves more than the row itself', () => {
        expect(computePillBudget(80, 10_000)).toEqual({ subjectWidth: 80, badgeBudget: 0, maxBadgeWidth: 0 });
    });
});

describe('name levels', () => {
    it('keeps the namespace and the identifying tail of a bookmark', () => {
        expect(nameLevels('feature/incremental-parser-recovery', 'bookmark')).toEqual({
            full: 'feature/incremental-parser-recovery',
            abbreviated: `feature/${ELLIPSIS}recovery`,
            compact: `${ELLIPSIS}recovery`,
        });
    });

    it('keeps both ends of a workspace name', () => {
        expect(nameLevels('development-linux', 'workspace')).toEqual({
            full: 'development-linux',
            abbreviated: `development-${ELLIPSIS}linux`,
            compact: `${ELLIPSIS}linux`,
        });
    });

    it('keeps the version prefix of a tag', () => {
        expect(nameLevels('v2.0.0-nightly', 'tag')).toEqual({
            full: 'v2.0.0-nightly',
            abbreviated: `v2.0.0-${ELLIPSIS}nightly`,
            compact: `v2.0.0${ELLIPSIS}`,
        });
    });

    it('never rewrites a name that has no separator', () => {
        expect(nameLevels('main', 'bookmark')).toEqual({ full: 'main', abbreviated: 'main', compact: 'main' });
    });

    it('measures grapheme clusters, not code units', () => {
        expect(graphemeLength('🧩x')).toBe(2);
        expect(nameLevels('feature/🧩-parser', 'bookmark').compact).toBe(`${ELLIPSIS}parser`);
    });
});

describe('pill planning', () => {
    const fiveRefs = [
        item({ key: 'b1', name: 'main', rank: 4, order: 2 }),
        item({ key: 'b2', name: 'feature/incremental-parser-recovery', rank: 4, order: 2 }),
        item({ key: 'b3', name: 'refactor/configuration-model', rank: 4, order: 2, remote: 'upstream' }),
        item({ key: 't1', name: 'v0.4.0-rc.1', kind: 'tag', rank: 5, order: 3 }),
        item({ key: 'w1', name: 'default', kind: 'workspace', rank: 0, order: 0, suffix: '@' }),
    ];

    it('shows every chip in full when the row is wide', () => {
        const plan = planPills(fiveRefs, computePillBudget(2400, 10_000), measure);
        expect(plan.hidden).toEqual([]);
        expect(plan.visible.every((entry) => entry.label.text.includes(ELLIPSIS) === false)).toBe(true);
        expect(plan.overflowWidth).toBe(0);
    });

    it('abbreviates before it collapses and keeps the important chips', () => {
        const plan = planPills(fiveRefs, computePillBudget(600, 10_000), measure);
        expect(plan.visible[0]?.key).toBe('w1');
        expect(plan.hidden.length).toBeGreaterThan(0);
        expect(plan.hidden).not.toContain('w1');
        expect(plan.overflowWidth).toBeGreaterThan(0);
    });

    it('never renders a chip wider than the adaptive cap', () => {
        const budget = computePillBudget(400, 10_000);
        const plan = planPills(fiveRefs, budget, measure);
        for (const entry of plan.visible) {
            expect(entry.width).toBeLessThanOrEqual(budget.maxBadgeWidth);
        }
    });

    it('collapses everything when even the overflow entry barely fits', () => {
        const plan = planPills(fiveRefs, { subjectWidth: 0, badgeBudget: 20, maxBadgeWidth: 20 }, measure);
        expect(plan.visible).toEqual([]);
        expect(plan.hidden).toHaveLength(fiveRefs.length);
        expect(plan.overflowWidth).toBeLessThanOrEqual(20);
    });

    it('gives two different references distinct display names', () => {
        const collisions = [
            item({ key: 'front', name: 'feature/frontend/parser' }),
            item({ key: 'back', name: 'feature/backend/parser' }),
        ];
        const plan = planPills(collisions, computePillBudget(600, 10_000), measure);
        const names = plan.visible.map((entry) => plannedDisplayName(entry.label));
        expect(new Set(names).size).toBe(names.length);
    });

    it('is deterministic for the same width and data', () => {
        const budget = computePillBudget(530, 10_000);
        expect(planPills(fiveRefs, budget, measure)).toEqual(planPills(fiveRefs, budget, measure));
    });

    it('keeps the natural width of a short name', () => {
        const [candidate] = pillCandidates(item({ key: 'main', name: 'main' }), 420, measure);
        const padding = DEFAULT_PILL_CHROME;
        expect(candidate.width).toBeCloseTo(
            padding.padding + padding.icon + padding.gap + measure('main', padding.nameFont, padding.nameWeight),
            6,
        );
    });

    it('shortens a long remote before it gives up the name', () => {
        const spec = item({ key: 'remote', name: 'main', remote: 'upstream-fork-of-the-parser' });
        const [candidate] = pillCandidates(spec, 130, measure);
        expect(candidate.remote).not.toBe('@upstream-fork-of-the-parser');
        expect(candidate.remote.startsWith('@')).toBe(true);
    });
});
