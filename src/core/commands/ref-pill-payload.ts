/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export interface RefPillPayload {
    kind?: 'bookmark' | 'tag';
    name?: string;
    isRemote?: boolean;
}

export function createRefPillPayload(args: unknown[]): RefPillPayload {
    for (const arg of args) {
        if (typeof arg !== 'object' || arg === null) {
            continue;
        }
        // A pill's context takes precedence over inherited commit context.
        if (
            'webviewSection' in arg &&
            arg.webviewSection === 'jj.tag' &&
            'tagName' in arg &&
            typeof arg.tagName === 'string'
        ) {
            return { kind: 'tag', name: arg.tagName, isRemote: 'isRemoteTag' in arg && arg.isRemoteTag === true };
        }
        if (
            'webviewSection' in arg &&
            arg.webviewSection === 'jj.bookmark' &&
            'bookmarkName' in arg &&
            typeof arg.bookmarkName === 'string'
        ) {
            return {
                kind: 'bookmark',
                name: arg.bookmarkName,
                isRemote: 'isRemoteBookmark' in arg && arg.isRemoteBookmark === true,
            };
        }
    }
    return {};
}
