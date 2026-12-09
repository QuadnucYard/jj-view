/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
    ACTIONS_METRICS,
    computePillBudget,
    DEFAULT_PILL_CHROME,
    ELLIPSIS,
    graphemeLength,
    type MeasureText,
    nameLevels,
    PILL_BADGE_SCALE,
    PILL_COMPRESS_FLOOR,
    PILL_COMPRESS_THRESHOLD,
    PILL_MAX_BADGE,
    PILL_MIN_BADGE,
    PILL_SUBJECT_GAP,
    type PillItemSpec,
    pillCandidates,
    pillWidthCap,
    planActions,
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

    it('degrades names before it hides a kind', () => {
        const plan = planPills(fiveRefs, computePillBudget(600, 10_000), measure);
        expect(plan.hidden).toEqual([]);
        expect(plan.visible).toHaveLength(fiveRefs.length);
        expect(plan.visible.some((entry) => entry.level !== 'full')).toBe(true);
        expect(plan.visible.some((entry) => entry.level === 'icon' || entry.level === 'initial')).toBe(true);
    });

    it('never renders a chip wider than the adaptive cap', () => {
        const budget = computePillBudget(400, 10_000);
        const plan = planPills(fiveRefs, budget, measure);
        for (const entry of plan.visible) {
            expect(entry.width).toBeLessThanOrEqual(budget.maxBadgeWidth);
        }
    });

    it('never reduces the last reference to a lone +1', () => {
        const refs = [
            item({ key: 'a', name: 'alpha' }),
            item({ key: 'b', name: 'beta' }),
            item({ key: 'c', name: 'gamma' }),
        ];
        const plan = planPills(refs, { subjectWidth: 0, badgeBudget: 50, maxBadgeWidth: 100 }, measure);
        expect(plan.hidden).toEqual([]);
        expect(plan.overflowWidth).toBe(0);
        expect(plan.visible).toHaveLength(3);
        expect(plan.visible.some((entry) => entry.level === 'icon')).toBe(true);
    });

    it('shows the kind of a single reference that cannot fit the cap', () => {
        const plan = planPills(
            [item({ key: 'only', name: 'feature/parser' })],
            { subjectWidth: 0, badgeBudget: 10, maxBadgeWidth: 10 },
            measure,
        );
        expect(plan.hidden).toEqual([]);
        expect(plan.visible).toHaveLength(1);
        expect(plan.visible[0]?.level).toBe('icon');
    });

    it('collapses several references when even the overflow entry barely fits', () => {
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

    it('keeps the natural width of a full name', () => {
        const candidates = pillCandidates(item({ key: 'main', name: 'main' }), 420, measure);
        const full = candidates.find((candidate) => candidate.level === 'full');
        const chrome = DEFAULT_PILL_CHROME;
        expect(full?.width).toBeCloseTo(
            chrome.padding + chrome.icon + chrome.gap + measure('main', chrome.nameFont, chrome.nameWeight),
            6,
        );
    });

    it('sizes an icon-only chip by its kind and status alone', () => {
        const chrome = DEFAULT_PILL_CHROME;
        const [icon] = pillCandidates(item({ key: 'main', name: 'main' }), 420, measure);
        expect(icon.level).toBe('icon');
        expect(icon.text).toBe('');
        expect(icon.width).toBeCloseTo(chrome.padding + chrome.icon, 6);

        const [withStatus] = pillCandidates(item({ key: 'main', name: 'main', status: true }), 420, measure);
        expect(withStatus.width).toBeCloseTo(chrome.padding + chrome.icon + chrome.gap + chrome.status, 6);
    });

    it('uses the first grapheme for the initial level without an ellipsis', () => {
        const candidates = pillCandidates(
            item({ key: 'w', name: 'default', kind: 'workspace', suffix: '@' }),
            420,
            measure,
        );
        const initial = candidates.find((candidate) => candidate.level === 'initial');
        expect(initial?.text).toBe('d');
        expect(initial?.remote).toBe('');
    });

    it('drops the remote qualifier once the name is gone', () => {
        const candidates = pillCandidates(item({ key: 'r', name: 'main', remote: 'origin' }), 420, measure);
        expect(candidates.find((candidate) => candidate.level === 'icon')?.remote).toBe('');
        expect(candidates.find((candidate) => candidate.level === 'initial')?.remote).toBe('');
        expect(candidates.find((candidate) => candidate.level === 'abbreviated')?.remote).toBe('@origin');
    });

    it('shortens a long remote before it gives up the name', () => {
        const spec = item({ key: 'remote', name: 'main', remote: 'upstream-fork-of-the-parser' });
        const candidates = pillCandidates(spec, 130, measure);
        const named = candidates.find((candidate) => candidate.remote !== '');
        expect(named?.remote).not.toBe('@upstream-fork-of-the-parser');
        expect(named?.remote.startsWith('@')).toBe(true);
    });
});
