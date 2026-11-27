/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import type { JjBookmark } from './jj-types';

export interface TrunkRevision {
    commitId: string;
    /** Null represents Jujutsu's built-in fallback. */
    definition: string | null;
}

export interface TrunkBookmark {
    commitId: string;
    bookmarks: JjBookmark[];
}

const BUILTIN_TRUNK_NAMES = new Set(['main', 'master', 'trunk']);
const BUILTIN_TRUNK_REMOTES = new Set(['origin', 'upstream']);
const BOOKMARK_SYMBOL = String.raw`('(?:[^']*)'|"(?:[^"\\]|\\.)*"|[\p{L}\p{N}_./](?:[\p{L}\p{N}_./-]*[\p{L}\p{N}_./])?)`;

function decodeSymbol(symbol: string): string | undefined {
    if (symbol.startsWith("'")) {
        return symbol.slice(1, -1);
    }
    if (!symbol.startsWith('"')) {
        return symbol;
    }
    try {
        const decoded: unknown = JSON.parse(symbol);
        return typeof decoded === 'string' ? decoded : undefined;
    } catch {
        return undefined;
    }
}

export function getTrunkBookmarkCandidates(bookmarks: readonly JjBookmark[], definition: string | null): JjBookmark[] {
    if (definition === null) {
        return bookmarks.filter(
            ({ name, remote }) => BUILTIN_TRUNK_NAMES.has(name) && !!remote && BUILTIN_TRUNK_REMOTES.has(remote),
        );
    }

    // An arbitrary revset can identify a commit without identifying a bookmark.
    // The caller has already validated the revset with jj. Accept only symbols,
    // unions, and wrappers that preserve which bookmark a symbol denotes.
    const term = new RegExp(
        String.raw`\s*(?:present\s*\(|[()|]|${BOOKMARK_SYMBOL}(?:\s*@\s*${BOOKMARK_SYMBOL})?(?=\s*(?:[|)]|$)))\s*`,
        'uy',
    );
    const refs: JjBookmark[] = [];
    while (term.lastIndex < definition.length) {
        const match = term.exec(definition);
        if (!match) {
            return [];
        }
        if (match[1]) {
            const name = decodeSymbol(match[1]);
            const remote = match[2] ? decodeSymbol(match[2]) : undefined;
            if (name === undefined || (match[2] && remote === undefined)) {
                return [];
            }
            refs.push({ name, remote });
        }
    }

    return bookmarks.filter((bookmark) =>
        refs.some(({ name, remote }) => bookmark.name === name && (bookmark.remote ?? undefined) === remote),
    );
}
