/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type { JjStatusEntry } from '../core/jj-types';
import { buildChangedFilesTree, visibleTreeFiles } from '../core/webview/commit-details/changed-files-tree';

describe('changed files tree', () => {
    it('compacts single directory branches and keeps a same-path file distinct', () => {
        const files: JjStatusEntry[] = [
            { path: 'a', status: 'deleted' },
            { path: 'a/b/file10', status: 'added' },
            { path: 'a/b/sub/file', status: 'added' },
            { path: 'a/b/file2', status: 'added' },
        ];
        const tree = buildChangedFilesTree(files);

        expect(tree).toMatchObject([
            {
                kind: 'directory',
                path: 'a',
                label: 'a/b',
                paths: ['a', 'a/b'],
                children: [
                    { kind: 'directory', label: 'sub' },
                    { kind: 'file', path: 'a/b/file2' },
                    { kind: 'file', path: 'a/b/file10' },
                ],
            },
            { kind: 'file', path: 'a', file: files[0] },
        ]);
        expect(visibleTreeFiles(tree, new Set()).map((file) => file.path)).toEqual([
            'a/b/sub/file',
            'a/b/file2',
            'a/b/file10',
            'a',
        ]);
        expect(visibleTreeFiles(tree, new Set(['a/b']))).toEqual([files[0]]);
        const branched = buildChangedFilesTree([...files, { path: 'a/other/file', status: 'added' }]);
        expect(visibleTreeFiles(branched, new Set(['a/b'])).map((file) => file.path)).toEqual(['a/other/file', 'a']);
    });
});
