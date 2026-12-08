/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatCommitTimestamp, getRelativeTimeString } from './time-utils';

const HOUR_MS = 60 * 60 * 1000;

/** Days after which a reference pill keeps only half of its fresh tint. */
export const PILL_AGE_HALF_LIFE_DAYS = 12;
/** Share of the fresh tint the oldest pill retains, so names stay readable. */
export const PILL_AGE_FLOOR = 0.22;

export interface PillAge {
    /**
     * Share (PILL_AGE_FLOOR..1) of the fresh pill tint to keep. Older targets
     * fade toward the row surface instead of losing text contrast.
     */
    freshness: number;
    detail: string;
}

export function getPillAge(timestamp: string, now: number): PillAge | undefined {
    const time = Date.parse(timestamp);
    if (!Number.isFinite(time)) {
        return undefined;
    }

    const elapsedDays = Math.max(0, now - time) / (HOUR_MS * 24);
    const decay = 2 ** (-elapsedDays / PILL_AGE_HALF_LIFE_DAYS);
    return {
        freshness: PILL_AGE_FLOOR + (1 - PILL_AGE_FLOOR) * decay,
        detail:
            time >= now + 5000
                ? `Target commit timestamp: ${formatCommitTimestamp(timestamp)}`
                : `Target commit updated ${getRelativeTimeString(time, now)}`,
    };
}
