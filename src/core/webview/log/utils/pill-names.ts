/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export const ELLIPSIS = '…';
export type PillKind = 'workspace' | 'bookmark' | 'trunk' | 'tag';

const segmenter = new Intl.Segmenter();
const separator = /^[/_.+-]$/;
const identifier = /^(?:[A-Z][A-Z0-9]*-\d+|v?\d+(?:\.\d+)+(?:-(?:alpha|beta|rc)\.?\d+)?|\d+)$/;
// Match identifiers before splitting words at separators and camelCase transitions.
const words =
    /[A-Z][A-Z0-9]*-\d+|v?\d+(?:\.\d+)+(?:-(?:alpha|beta|rc)\.?\d+)?|[^/_.+-]+?(?=$|[/_.+-]|(?<=[\p{Ll}\d])\p{Lu})/gu;

export function graphemes(text: string): string[] {
    return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** Count distinct references, so repeated local/remote copies do not skew rarity. */
export function tokenFrequencies(names: Iterable<string>): ReadonlyMap<string, number> {
    const counts = new Map<string, number>();
    for (const name of new Set(names)) {
        for (const word of new Set(name.match(words))) {
            counts.set(word, (counts.get(word) ?? 0) + 1);
        }
    }
    return counts;
}

export interface NameContext {
    row: ReadonlyMap<string, number>;
    graph: ReadonlyMap<string, number>;
}

interface Token {
    text: string;
    start: number;
    end: number;
}

function anchorToken(tokens: Token[], kind: PillKind, context: NameContext): Token | undefined {
    let best: Token | undefined;
    let highest = -Infinity;
    for (const token of tokens) {
        // A distinguishing word on this row outweighs a shared leaf. Rarity
        // elsewhere in the log is only a hint, subordinate to IDs and versions.
        let score = token === tokens.at(-1) ? 3 : 0;
        if (identifier.test(token.text)) {
            score += /^\d+$/.test(token.text) ? 4 : 10;
            if (kind === 'tag' && token.text.includes('.')) {
                score += 4;
            }
        }
        if ((context.row.get(token.text) ?? 0) > 1) {
            score -= 10;
        }
        score -= Math.min(4, Math.log2(context.graph.get(token.text) ?? 1));
        if (score >= highest) {
            best = token;
            highest = score;
        }
    }
    return best;
}

/**
 * Grow one nested sequence of original substrings. Each step retains the
 * previous graphemes, even when two distant parts of the name are visible.
 * Bound the work for pathological names far beyond the 420px chip cap.
 */
export function abbreviations(name: string, kind: PillKind, context: NameContext): string[] {
    const chars = graphemes(name);
    const n = chars.length;
    if (n < 6) {
        return [];
    }
    const offsets = new Map<number, number>();
    let offset = 0;
    for (const [index, char] of chars.entries()) {
        offsets.set(offset, index);
        offset += char.length;
    }
    offsets.set(offset, n);
    const tokens = Array.from(name.matchAll(words), (match) => ({
        text: match[0],
        start: offsets.get(match.index) ?? 0,
        end: offsets.get(match.index + match[0].length) ?? n,
    }));
    const anchor = anchorToken(tokens, kind, context);
    const boundaries = new Set(tokens.flatMap(({ start, end }) => [start, end]));
    const protectedCuts = new Set<number>();
    for (const token of tokens) {
        // Long numeric strings may themselves exceed the chip cap.
        if (identifier.test(token.text) && token.end - token.start <= 20) {
            for (let i = token.start + 1; i < token.end; i++) {
                protectedCuts.add(i);
            }
        }
    }

    const forms: string[] = [];
    const limit = Math.min(n - 2, 128);
    // [start, end) and [tail, n) are the two visible runs.
    let start = 0;
    let end = 0;
    let tail = n;
    function emit() {
        const count = end - start + n - tail;
        if (count < 3 || count + Number(start > 0) + Number(end < tail) > limit) {
            return;
        }
        if (protectedCuts.has(start) || protectedCuts.has(end) || protectedCuts.has(tail)) {
            return;
        }
        const joined = end === tail;
        if (tail === end + 1 || (start && separator.test(chars[start]))) {
            return;
        }
        if (
            !joined &&
            ((end && chars[end - 1] !== '/' && separator.test(chars[end - 1])) || separator.test(chars[tail]))
        ) {
            return;
        }
        // Give a whole subject a little slack before prepending a broken
        // word (e.g. keep …badge-layout instead of …ve-badge-layout).
        const shortHead = !boundaries.has(end) && boundaries.has(end - 1);
        const shortTail =
            !boundaries.has(tail) &&
            (boundaries.has(tail + 1) ||
                (tail + 2 < n && boundaries.has(tail + 2)) ||
                (tail + 3 < n && boundaries.has(tail + 3)));
        if (!joined && (shortHead || shortTail)) {
            return;
        }
        const left = chars.slice(start, end).join('');
        const right = chars.slice(tail).join('');
        forms.push((start ? ELLIPSIS : '') + left + (end < tail ? ELLIPSIS : '') + right);
    }

    if (anchor && anchor.end < n) {
        start = anchor.start;
        // A distinguishing word can itself be too wide to show in full.
        end = anchor.end - start > 8 ? start + 3 : anchor.end;
        emit();
        while (end < anchor.end && end - start < limit) {
            end++;
            emit();
        }
        // Tags keep the version and its following qualifiers. Other names
        // reveal the subject from the right before restoring the namespace.
        while (end < tail && end - start + n - tail < limit) {
            if (kind === 'tag') {
                end++;
            } else {
                tail--;
            }
            emit();
        }
        if (end === tail && start > 0) {
            // Restore a namespace from the left (feat…JJV-142, not …ture/JJV-142).
            tail = start;
            start = 0;
            end = 0;
            while (end + n - tail < limit) {
                end++;
                emit();
            }
        }
    } else {
        // Preserve both ends of an unstructured name or workspace. For a
        // bookmark reveal the last two words before growing the prefix.
        const balanced = kind === 'workspace' || tokens.length < 2;
        const leafStart = chars.lastIndexOf('/') + 1;
        const subject = Math.max(leafStart, tokens.at(-2)?.start ?? 0);
        while (end + n - tail < limit) {
            if (balanced ? end <= n - tail : tail <= subject && end < leafStart) {
                end++;
            } else {
                tail--;
            }
            emit();
        }
    }
    return forms;
}
