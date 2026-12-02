/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { getLocale } from '../../core/l10n';
import { getRelativeTimeString } from '../../core/webview/common/utils/time-utils';

describe('time-utils tests', () => {
    describe('getRelativeTimeString', () => {
        const now = new Date('2026-02-10T12:34:56.000Z').getTime();

        it('handles numeric epoch millisecond timestamps', () => {
            const tenSecondsAgo = now - 10_000;
            expect(getRelativeTimeString(tenSecondsAgo, now)).toBe('10 seconds ago');

            const fiveMinutesAgo = now - 5 * 60 * 1000;
            expect(getRelativeTimeString(fiveMinutesAgo, now)).toBe('5 minutes ago');

            const threeHoursAgo = now - 3 * 60 * 60 * 1000;
            expect(getRelativeTimeString(threeHoursAgo, now)).toBe('3 hours ago');
        });

        it('handles string ISO timestamps', () => {
            expect(getRelativeTimeString('2026-02-10T12:34:50.000Z', now)).toBe('6 seconds ago');
            expect(getRelativeTimeString('2026-02-10T12:33:56.000Z', now)).toBe('1 minute ago');
            expect(getRelativeTimeString('2026-02-10T10:34:56.000Z', now)).toBe('2 hours ago');
            expect(getRelativeTimeString('2026-02-09T12:34:56.000Z', now)).toBe('1 day ago');
        });

        it('keeps fine elapsed precision around unit boundaries', () => {
            const options = {
                formatter: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }),
                precision: 'fine',
            } as const;
            const minute = 60_000;
            const hour = 60 * minute;
            const day = 24 * hour;
            const year = 365.25 * day;
            const month = year / 12;
            const boundaries = [
                [2 * minute, '119 seconds ago', '2 minutes ago'],
                [2 * hour, '119 minutes ago', '2 hours ago'],
                [2 * day, '47 hours ago', '2 days ago'],
                [7 * day, '6 days ago', '7 days ago'],
                [2 * month, '60 days ago', '2 months ago'],
                [2 * year, '23 months ago', '2 years ago'],
            ] as const;

            for (const [age, before, at] of boundaries) {
                expect(getRelativeTimeString(now - age + 1, now, options)).toBe(before);
                expect(getRelativeTimeString(now - age, now, options)).toBe(at);
            }
            expect(getRelativeTimeString(now - 1_000, now, options)).toBe('1 second ago');
            expect(getRelativeTimeString(now - 45 * day, now, options)).toBe('45 days ago');
            expect(getRelativeTimeString(now - 18 * month, now, options)).toBe('18 months ago');
        });

        it('returns "just now" for zero diff or sub-second diff', () => {
            expect(getRelativeTimeString(now, now)).toBe('just now');
            expect(getRelativeTimeString(now - 500, now)).toBe('just now');
        });

        it('returns string representation for future timestamps or invalid strings', () => {
            const futureTime = now + 10_000;
            expect(getRelativeTimeString(futureTime, now)).toBe(new Date(futureTime).toLocaleString(getLocale()));
            expect(getRelativeTimeString('invalid-date', now)).toBe('invalid-date');
        });
    });
});
