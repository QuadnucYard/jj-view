/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, expect, it } from 'vitest';
import type { JjBookmark } from '../core/jj-types';
import { getBookmarkBadges, indexBookmarkCounterparts } from '../core/webview/common/utils/bookmark-badges';

describe('bookmark comparison', () => {
    const local = { name: 'topic' };
    const origin: JjBookmark = {
        ...local,
        remote: 'origin',
        tracked: true,
        tracking: { ahead: [10, null], behind: [0, 0] },
    };
    const mirror: JjBookmark = {
        ...local,
        remote: 'mirror',
        tracked: true,
        tracking: { ahead: [0, 0], behind: [1, 1] },
    };
    const fork = { ...local, remote: 'alice', tracked: false };

    it('keeps lower bounds and the local perspective on either row', () => {
        const index = indexBookmarkCounterparts([local, origin]);
        for (const ref of [local, origin]) {
            expect(getBookmarkBadges([ref], index)[0].status).toEqual({
                marker: { compact: '↑', counted: '↑10+' },
                description: 'topic@origin — local is at least 10 commits ahead',
            });
        }
    });

    it('distinguishes opposite directions on separate remotes from a diverged pair', () => {
        const index = indexBookmarkCounterparts([local, origin, mirror, { ...origin, remote: 'git' }]);
        const [badge] = getBookmarkBadges([local], index);
        expect(badge.status?.marker).toEqual({ compact: '0/2' });
        expect(badge.status?.description).toBe(
            'topic@origin — local is at least 10 commits ahead\ntopic@mirror — local is 1 commit behind',
        );
        expect(getBookmarkBadges([mirror], index)[0].status?.marker?.counted).toBe('↓1');
        expect(getBookmarkBadges([origin], index)[0].status?.marker?.counted).toBe('↑10+');
    });

    it('counts matching targets once and keeps each remote comparison on hover', () => {
        const shared = { ...local, remote: 'shared', tracked: true };
        const index = indexBookmarkCounterparts([local, shared, origin, mirror, fork, { ...shared, remote: 'git' }]);
        const [badge] = getBookmarkBadges([local, shared], index);
        expect(badge.status?.marker).toEqual({ compact: '1/3' });
        expect(badge.status?.description?.split('\n')).toEqual([
            'topic@shared — synced',
            'topic@origin — local is at least 10 commits ahead',
            'topic@mirror — local is 1 commit behind',
        ]);
        expect(getBookmarkBadges([local, shared, origin, mirror], index)[0].status?.marker).toBeUndefined();
    });

    it('keeps untracked forks separate on the same or a different commit', () => {
        const index = indexBookmarkCounterparts([local, fork]);
        const [badge, remote] = getBookmarkBadges([local, fork], index);
        expect(badge.status).toEqual({ description: 'Local only' });
        expect(badge.syncedRemotes).toEqual([]);
        expect(remote.ref).toBe(fork);
        expect(remote.status).toEqual({ description: 'Untracked remote bookmark' });
        expect(getBookmarkBadges([fork], index)).toEqual([remote]);
        expect(getBookmarkBadges([local], index)).toEqual([badge]);
        expect(getBookmarkBadges([local, fork], undefined)).toHaveLength(2);
    });

    it('keeps the single tracked direction when PR forks share the bookmark name', () => {
        const index = indexBookmarkCounterparts([local, origin, fork, { ...fork, remote: 'bob' }]);
        const [badge] = getBookmarkBadges([local, fork], index);
        expect(badge.status?.marker).toEqual({ compact: '↑', counted: '↑10+' });
        expect(badge.status?.description).toBe('topic@origin — local is at least 10 commits ahead');
    });

    it('avoids stale counts on conflicts and hypothetical drops', () => {
        const conflict = { ...local, conflict: true };
        const index = indexBookmarkCounterparts([conflict, origin]);
        expect(getBookmarkBadges([origin], index)[0].status?.marker?.compact).toBe('≠');
        const tracked = indexBookmarkCounterparts([local, origin]);
        expect(getBookmarkBadges([local], tracked, 'topic')[0].status?.marker?.compact).toBe('≠');
        expect(getBookmarkBadges([local], undefined)[0].status).toBeUndefined();
    });
});
