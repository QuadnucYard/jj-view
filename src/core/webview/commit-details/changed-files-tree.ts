/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { JjStatusEntry } from '../../jj-types';

interface Directory {
    path: string;
    name: string;
    directories: Map<string, Directory>;
    files: JjStatusEntry[];
}

export type ChangedFileNode =
    | { kind: 'directory'; path: string; label: string; paths: string[]; children: ChangedFileNode[] }
    | { kind: 'file'; path: string; file: JjStatusEntry };

const nameOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compareNames(a: string, b: string): number {
    return nameOrder.compare(a, b) || (a < b ? -1 : Number(a > b));
}

export function fileBasename(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
}

function compactDirectory(directory: Directory): ChangedFileNode {
    const paths = [directory.path];
    const names = [directory.name];
    let tail = directory;

    while (tail.directories.size === 1 && tail.files.length === 0) {
        const [child] = tail.directories.values();
        tail = child;
        paths.push(tail.path);
        names.push(tail.name);
    }

    return {
        kind: 'directory',
        path: directory.path,
        label: names.join('/'),
        paths,
        children: buildChildren(tail),
    };
}

function buildChildren(directory: Directory): ChangedFileNode[] {
    const folders = [...directory.directories.values()].sort((a, b) => compareNames(a.name, b.name));
    directory.files.sort((a, b) => compareNames(fileBasename(a.path), fileBasename(b.path)));
    return [
        ...folders.map(compactDirectory),
        ...directory.files.map((file): ChangedFileNode => ({ kind: 'file', path: file.path, file })),
    ];
}

export function buildChangedFilesTree(files: readonly JjStatusEntry[]): ChangedFileNode[] {
    const root: Directory = { path: '', name: '', directories: new Map(), files: [] };
    for (const file of files) {
        const parts = file.path.split('/');
        parts.pop();
        let parent = root;
        for (const name of parts) {
            let directory = parent.directories.get(name);
            if (!directory) {
                const path = parent === root ? name : `${parent.path}/${name}`;
                directory = { path, name, directories: new Map(), files: [] };
                parent.directories.set(name, directory);
            }
            parent = directory;
        }
        parent.files.push(file);
    }
    return buildChildren(root);
}

export function isDirectoryCollapsed(paths: readonly string[], collapsed: ReadonlySet<string>): boolean {
    return paths.some((path) => collapsed.has(path));
}

export function isVisibleDirectory(
    nodes: readonly ChangedFileNode[],
    collapsed: ReadonlySet<string>,
    path: string,
): boolean {
    return nodes.some(
        (node) =>
            node.kind === 'directory' &&
            (node.paths.at(-1) === path ||
                (path.startsWith(`${node.path}/`) &&
                    !isDirectoryCollapsed(node.paths, collapsed) &&
                    isVisibleDirectory(node.children, collapsed, path))),
    );
}

export function visibleTreeFiles(nodes: readonly ChangedFileNode[], collapsed: ReadonlySet<string>): JjStatusEntry[] {
    const files: JjStatusEntry[] = [];
    function visit(children: readonly ChangedFileNode[]): void {
        for (const node of children) {
            if (node.kind === 'file') {
                files.push(node.file);
            } else if (!isDirectoryCollapsed(node.paths, collapsed)) {
                visit(node.children);
            }
        }
    }
    visit(nodes);
    return files;
}
