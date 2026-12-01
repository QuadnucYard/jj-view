/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import type { JjBookmark } from '../../../jj-types';
import { getRefBadges } from '../../common/utils/ref-badges';

export interface BookmarkCounterparts {
    hasLocal: boolean;
    remotes: Set<string>;
}

export function indexBookmarkCounterparts(bookmarks: readonly JjBookmark[]) {
    const byName = new Map<string, BookmarkCounterparts>();
    for (const { name, remote } of bookmarks) {
        if (remote === 'git') {
            continue;
        }
        const counterparts = byName.get(name) ?? { hasLocal: false, remotes: new Set<string>() };
        if (remote) {
            counterparts.remotes.add(remote);
        } else {
            counterparts.hasLocal = true;
        }
        byName.set(name, counterparts);
    }
    return byName;
}

export function getGraphBookmarkBadges(
    bookmarks: readonly JjBookmark[],
    counterparts: ReadonlyMap<string, BookmarkCounterparts> | undefined,
) {
    return getRefBadges(bookmarks).map((badge) => {
        if (!counterparts) {
            return { ...badge, unsyncedRemotes: undefined };
        }
        const { ref, syncedRemotes } = badge;
        const matching = counterparts.get(ref.name);
        if (ref.remote) {
            return { ...badge, unsyncedRemotes: matching?.hasLocal ? [ref.remote] : [] };
        }
        const remotes = new Set([...syncedRemotes, ...(matching?.remotes ?? [])]);
        const unsyncedRemotes = [...remotes].filter(
            (remote) =>
                ref.conflict ||
                !syncedRemotes.includes(remote) ||
                bookmarks.some(
                    (bookmark) => bookmark.name === ref.name && bookmark.remote === remote && bookmark.conflict,
                ),
        );
        return { ...badge, unsyncedRemotes };
    });
}
