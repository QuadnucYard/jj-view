/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

const commitTimestampOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'shortOffset',
};
const commitTimestampFormatter = new Intl.DateTimeFormat(undefined, commitTimestampOptions);

export function formatCommitTimestamp(timestamp: string, locale?: string): string {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) {
        return timestamp;
    }
    const formatter = locale ? new Intl.DateTimeFormat(locale, commitTimestampOptions) : commitTimestampFormatter;
    return formatter.format(date);
}

export interface RelativeTimeOptions {
    formatter?: Intl.RelativeTimeFormat;
    precision?: 'standard' | 'fine';
}

export function getRelativeTimeString(
    timestamp: string | number,
    now: number = Date.now(),
    { formatter, precision = 'standard' }: RelativeTimeOptions = {},
): string {
    const time = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
    if (Number.isNaN(time)) {
        return String(timestamp);
    }

    // If we assume a year is 365.25 days:
    const SECONDS_PER_YEAR = 365.25 * 24 * 60 * 60;
    const SECONDS_PER_MONTH = SECONDS_PER_YEAR / 12;

    const diffMs = now - time;
    // This function only works for timestamps in the past.
    if (diffMs <= -5000) {
        return typeof timestamp === 'number' ? new Date(timestamp).toLocaleString() : timestamp;
    }

    // Keep the finer unit until the next unit has two whole increments.
    const minimumCount = precision === 'fine' ? 2 : 1;
    const seconds = Math.floor(diffMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    const weeks = precision === 'fine' ? 0 : Math.floor(days / 7);
    const months = Math.floor(seconds / SECONDS_PER_MONTH);
    const years = Math.floor(seconds / SECONDS_PER_YEAR);
    for (const [x, unit] of [
        [years, 'year'],
        [months, 'month'],
        [weeks, 'week'],
        [days, 'day'],
        [hours, 'hour'],
        [minutes, 'minute'],
        [seconds, 'second'],
    ] satisfies Array<[number, Intl.RelativeTimeFormatUnit]>) {
        if (x >= (unit === 'second' ? 1 : minimumCount)) {
            return formatter?.format(-x, unit) ?? `${x} ${unit}${x > 1 ? 's' : ''} ago`;
        }
    }
    return formatter?.format(0, 'second') ?? 'just now';
}
