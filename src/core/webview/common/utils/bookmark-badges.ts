/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import type { JjBookmark } from '../../../jj-types';
import { getRefBadges, type RefBadge } from './ref-badges';

export interface BookmarkCounterparts {
    local?: JjBookmark;
    remotes: Map<string, JjBookmark>;
}

export interface BookmarkStatus {
    description: string;
    summary?: string;
    marker?: { compact: string; counted?: string };
}

export function indexBookmarkCounterparts(bookmarks: readonly JjBookmark[]) {
    const byName = new Map<string, BookmarkCounterparts>();
    for (const ref of bookmarks) {
        if (ref.remote === 'git') {
            continue;
        }
        const counterparts: BookmarkCounterparts = byName.get(ref.name) ?? { remotes: new Map() };
        if (ref.remote) {
            counterparts.remotes.set(ref.remote, ref);
        } else {
            counterparts.local = ref;
        }
        byName.set(ref.name, counterparts);
    }
    return byName;
}

function describeTracking(name: string, tracking: JjBookmark['tracking']) {
    const parts: string[] = [];
    const counts: string[] = [];
    let compact = '';
    if (tracking) {
        for (const direction of ['ahead', 'behind'] as const) {
            const [lower, upper] = tracking[direction];
            if (lower === 0) {
                continue;
            }
            const arrow = direction === 'ahead' ? '↑' : '↓';
            const exact = lower === upper;
            compact += arrow;
            counts.push(`${arrow}${lower}${exact ? '' : '+'}`);
            parts.push(`${exact ? '' : 'at least '}${lower} commit${lower === 1 ? '' : 's'} ${direction}`);
        }
    }
    if (!compact) {
        return { compact: '≠', counted: undefined, description: `Local and remote bookmarks unsynced (${name})` };
    }
    return { compact, counted: counts.join(' '), description: `${name} — local is ${parts.join(' and ')}` };
}

function summarize(mismatches: ReturnType<typeof describeTracking>[], synced: string[]): BookmarkStatus {
    const [first] = mismatches;
    if (!first) {
        return { description: synced.length ? 'Local and remote bookmarks synced' : 'Local only' };
    }
    const total = synced.length + mismatches.length;
    if (total === 1) {
        const { compact, counted, description } = first;
        return { marker: { compact, counted }, description };
    }
    // Ahead of one remote and behind another is not a divergent pair.
    const fraction = `${synced.length}/${total}`;
    return {
        summary: `${synced.length} of ${total} remotes synced`,
        marker: { compact: fraction },
        description: [
            ...synced.map((name) => `${name} — synced`),
            ...mismatches.map((mismatch) => mismatch.description),
        ].join('\n'),
    };
}

export function getBookmarkBadges(
    bookmarks: readonly JjBookmark[],
    counterparts: ReadonlyMap<string, BookmarkCounterparts> | undefined,
    previewName?: string,
): (RefBadge<JjBookmark> & { status?: BookmarkStatus })[] {
    // A fork may share both name and commit without being tracked. Keep its
    // badge independent even if the repository comparison is unavailable.
    const badges = getRefBadges(
        bookmarks,
        (name, remote) => counterparts?.get(name)?.remotes.get(remote)?.tracked === true,
    );
    return badges.map((badge) => {
        const { ref, syncedRemotes } = badge;
        const matching = counterparts?.get(ref.name);
        if (!matching || (ref.remote && !matching.remotes.has(ref.remote))) {
            return { ...badge, status: undefined };
        }
        if (ref.remote && !matching.local) {
            return { ...badge, status: { description: 'Remote only' } };
        }
        if (ref.remote && !matching.remotes.get(ref.remote)?.tracked) {
            return { ...badge, status: { description: 'Untracked remote bookmark' } };
        }
        const mismatches = [];
        const synced: string[] = [];
        for (const [remote, other] of matching.remotes) {
            if (!other.tracked || (ref.remote && remote !== ref.remote)) {
                continue;
            }
            const conflict = ref.conflict || matching.local?.conflict || other.conflict;
            const name = `${ref.name}@${remote}`;
            if (!conflict && syncedRemotes.includes(remote)) {
                synced.push(name);
                continue;
            }
            // A drop preview represents a hypothetical target, not the source's counts.
            const tracking = conflict || ref.name === previewName ? undefined : other.tracking;
            mismatches.push(describeTracking(name, tracking));
        }
        return { ...badge, status: summarize(mismatches, synced) };
    });
}
