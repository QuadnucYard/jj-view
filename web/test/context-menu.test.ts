/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { MenuRegistry } from '../../src/core/menu/menu-registry';
import BookmarkPill from '../../src/core/webview/common/components/BookmarkPill.svelte';
import TagPill from '../../src/core/webview/common/components/TagPill.svelte';
import WorkspacePill from '../../src/core/webview/common/components/WorkspacePill.svelte';
import ContextMenu from '../../src/core/webview/common/menu/ContextMenu.svelte';
import { type ContextNodeLike, extractVsCodeContext } from '../../src/core/webview/common/menu/context-menu-utils';
import { ContextKeyService } from '../src/menu/context-key-service';
import { DEFAULT_PACKAGE_JSON_CONTRIBUTES } from '../src/menu/default-menus';

function createMockNode(attrs: Record<string, string>, parent: ContextNodeLike | null = null): ContextNodeLike {
    return {
        hasAttribute: (name: string) => name in attrs,
        getAttribute: (name: string) => attrs[name] ?? null,
        parentElement: parent,
    };
}

describe('Generalized Context Menu System', () => {
    describe('extractVsCodeContext', () => {
        it('returns null for null target', () => {
            expect(extractVsCodeContext(null)).toBeNull();
        });

        it('returns null when no ancestor has data-vscode-context', () => {
            const parent = createMockNode({});
            const child = createMockNode({}, parent);
            expect(extractVsCodeContext(child)).toBeNull();
        });

        it('extracts context from target element', () => {
            const el = createMockNode({
                'data-vscode-context': JSON.stringify({
                    webviewSection: 'commit',
                    commitId: 'rev123',
                }),
            });
            expect(extractVsCodeContext(el)).toEqual({
                webviewSection: 'commit',
                commitId: 'rev123',
            });
        });

        it('merges context hierarchically from outer ancestor to inner child', () => {
            const outer = createMockNode({
                'data-vscode-context': JSON.stringify({
                    webviewSection: 'commit',
                    commitId: 'rev123',
                    scope: 'parent',
                }),
            });

            const inner = createMockNode(
                {
                    'data-vscode-context': JSON.stringify({
                        webviewSection: 'jj.bookmark',
                        bookmarkName: 'main',
                    }),
                },
                outer,
            );

            const merged = extractVsCodeContext(inner);
            expect(merged).toEqual({
                webviewSection: 'jj.bookmark',
                commitId: 'rev123',
                scope: 'parent',
                bookmarkName: 'main',
            });
        });

        it('gracefully skips invalid or malformed JSON in ancestor chain', () => {
            const outer = createMockNode({
                'data-vscode-context': 'invalid-json{',
            });

            const inner = createMockNode(
                {
                    'data-vscode-context': JSON.stringify({
                        validKey: 'validValue',
                    }),
                },
                outer,
            );

            expect(extractVsCodeContext(inner)).toEqual({
                validKey: 'validValue',
            });
        });
    });

    describe('Webview Context Menu Contributed Actions', () => {
        const menuRegistry = new MenuRegistry(DEFAULT_PACKAGE_JSON_CONTRIBUTES);
        const rootContext = new ContextKeyService();

        it('offers copying for local and remote badges and only copies paths for resolved workspaces', () => {
            const bodies = [
                render(BookmarkPill, { props: { bookmark: { name: 'feature' } } }).body,
                render(BookmarkPill, { props: { bookmark: { name: 'feature', remote: 'origin' } } }).body,
                render(TagPill, { props: { tag: { name: 'release' } } }).body,
                render(TagPill, { props: { tag: { name: 'release', remote: 'upstream' } } }).body,
                render(WorkspacePill, { props: { workspace: 'secondary', path: '/repo/secondary' } }).body,
                render(WorkspacePill, { props: { workspace: 'secondary' } }).body,
            ];
            const names = ['feature', 'feature@origin', 'release', 'release@upstream', 'secondary', 'secondary'];
            for (const [index, body] of bodies.entries()) {
                let node: ContextNodeLike | null = null;
                for (const match of body.matchAll(/data-vscode-context="([^"]*)"/g)) {
                    node = createMockNode({ 'data-vscode-context': match[1].replaceAll('&quot;', '"') }, node);
                }
                const context = extractVsCodeContext(node);
                expect(context?.copyName).toBe(names[index]);
                const commands = menuRegistry
                    .getContextActions('webview/context', rootContext.createScoped(context ?? {}))
                    .flatMap((group) => group.items.map((item) => item.command));
                expect(commands).toContain('jj-view.copyName');
                expect(commands.includes('jj-view.copyWorkspacePath')).toBe(index === 4);
            }
        });

        it('returns commit context actions when webviewSection is commit', () => {
            const scopedContext = rootContext.createScoped({
                webviewSection: 'commit',
                isWorkingCopy: false,
                isImmutable: false,
                'jj.canNewAfter': true,
                'jj.canNewBefore': true,
                'jj.canEdit': true,
                'jj.canAbandon': true,
                'jj.canAbsorb': true,
                'jj.canSetBookmark': true,
            });

            const groups = menuRegistry.getContextActions('webview/context', scopedContext);
            expect(groups.length).toBeGreaterThan(0);

            const allCommands = groups.flatMap((g) => g.items.map((i) => i.command));
            expect(allCommands).toContain('jj-view.showMultiFileDiff');
            expect(allCommands).toContain('jj-view.newAfter');
            expect(allCommands).toContain('jj-view.newBefore');
            expect(allCommands).toContain('jj-view.edit');
            expect(allCommands).toContain('jj-view.abandon');
            expect(allCommands).toContain('jj-view.absorb');
            expect(allCommands).toContain('jj-view.setBookmark');
        });

        it('returns bookmark actions when webviewSection is jj.bookmark', () => {
            const scopedContext = rootContext.createScoped({
                webviewSection: 'jj.bookmark',
                bookmarkName: 'feature-1',
                isRemoteBookmark: false,
            });

            const groups = menuRegistry.getContextActions('webview/context', scopedContext);
            expect(groups.length).toBeGreaterThan(0);

            const allCommands = groups.flatMap((g) => g.items.map((i) => i.command));
            expect(allCommands).toContain('jj-view.deleteBookmark');
            expect(allCommands).toContain('jj-view.pushRef');
            expect(allCommands).toContain('jj-view.pushRefToRemote');
        });

        it('offers both push actions on local tags and keeps remote badges read-only', () => {
            for (const [section, remoteKey] of [
                ['jj.tag', 'isRemoteTag'],
                ['jj.bookmark', 'isRemoteBookmark'],
            ]) {
                for (const isRemote of [false, true]) {
                    const context = rootContext.createScoped({ webviewSection: section, [remoteKey]: isRemote });
                    const commands = menuRegistry
                        .getContextActions('webview/context', context)
                        .flatMap((group) => group.items.map((item) => item.command));
                    expect(commands.includes('jj-view.pushRef')).toBe(!isRemote);
                    expect(commands.includes('jj-view.pushRefToRemote')).toBe(!isRemote);
                }
            }
        });

        it('returns workspace actions when webviewSection is workspace', () => {
            const scopedContext = rootContext.createScoped({
                webviewSection: 'workspace',
                workspaceName: 'secondary',
            });

            const groups = menuRegistry.getContextActions('webview/context', scopedContext);
            expect(groups.length).toBeGreaterThan(0);

            const allCommands = groups.flatMap((g) => g.items.map((i) => i.command));
            expect(allCommands).toContain('jj-view.workspaceRefresh');
            expect(allCommands).toContain('jj-view.workspaceForget');
            expect(allCommands).toContain('jj-view.workspaceDelete');
        });

        it('returns SCM resource state actions when menuId is scm/resourceState/context', () => {
            const scopedContext = rootContext.createScoped({
                menuId: 'scm/resourceState/context',
                scmResourceState: 'jj.resource.workingCopy jj.resource.allowRestore jj.resource.allowOpen',
                'jj.openDiffOnClick': true,
            });

            const groups = menuRegistry.getContextActions('scm/resourceState/context', scopedContext);
            expect(groups.length).toBeGreaterThan(0);

            const allCommands = groups.flatMap((g) => g.items.map((i) => i.command));
            expect(allCommands).toContain('jj-view.restore');
            expect(allCommands).toContain('jj-view.openFile');
            expect(allCommands).toContain('jj-view.copyRelativePath');
        });

        it('returns tab context actions when menuId is editor/title/context', () => {
            // For a working copy file tab
            const fileContext = rootContext.createScoped({
                menuId: 'editor/title/context',
                resourceScheme: 'file',
                resourceFilename: 'main.go',
            });
            const fileGroups = menuRegistry.getContextActions('editor/title/context', fileContext);
            expect(fileGroups.length).toBeGreaterThan(0);
            const fileCommands = fileGroups.flatMap((g) => g.items.map((i) => i.command));
            expect(fileCommands).toContain('workbench.action.closeActiveEditor');
            expect(fileCommands).toContain('workbench.action.closeOtherEditors');
            expect(fileCommands).toContain('workbench.action.closeEditorsToTheRight');
            expect(fileCommands).toContain('workbench.action.closeAllEditors');
            expect(fileCommands).toContain('jj-view.compareFileWith');
            expect(fileCommands).toContain('jj-view.viewFileAtRevision');
            expect(fileCommands).toContain('jj-view.restoreFileFrom');
            expect(fileCommands).not.toContain('jj-view.openFile');

            // For a virtual jj-view diff tab
            const jjViewContext = rootContext.createScoped({
                menuId: 'editor/title/context',
                resourceScheme: 'jj-view',
                resourceFilename: 'main.go',
            });
            const jjViewGroups = menuRegistry.getContextActions('editor/title/context', jjViewContext);
            const jjViewCommands = jjViewGroups.flatMap((g) => g.items.map((i) => i.command));
            expect(jjViewCommands).toContain('jj-view.openFile');
            expect(jjViewCommands).not.toContain('jj-view.compareFileWith');
            expect(jjViewCommands).not.toContain('jj-view.restoreFileFrom');
        });

        it('returns editor context actions when menuId is editor/context', () => {
            const diffEditorContext = rootContext.createScoped({
                menuId: 'editor/context',
                isInDiffEditor: true,
                'jj.parentMutable': true,
                resourceScheme: 'file',
            });
            const groups = menuRegistry.getContextActions('editor/context', diffEditorContext);
            expect(groups.length).toBeGreaterThan(0);
            const commands = groups.flatMap((g) => g.items.map((i) => i.command));
            expect(commands).toContain('jj-view.squashSelectionIntoParent');
            expect(commands).toContain('jj-view.compareFileWith');
            expect(commands).toContain('jj-view.viewFileAtRevision');
            expect(commands).toContain('jj-view.restoreFileFrom');

            // When parent is not mutable
            const immutableParentContext = rootContext.createScoped({
                menuId: 'editor/context',
                isInDiffEditor: true,
                'jj.parentMutable': false,
                resourceScheme: 'file',
            });
            const immutableGroups = menuRegistry.getContextActions('editor/context', immutableParentContext);
            const immutableCommands = immutableGroups.flatMap((g) => g.items.map((i) => i.command));
            expect(immutableCommands).not.toContain('jj-view.squashSelectionIntoParent');
        });
    });

    describe('ContextMenu Component (SSR)', () => {
        it('renders groups, menu items, titles, and icons', () => {
            const groups = [
                {
                    groupName: 'navigation',
                    items: [
                        {
                            command: 'jj-view.showMultiFileDiff',
                            title: 'Show Multi-File Diff',
                            iconClass: 'codicon codicon-diff-multiple',
                        },
                        {
                            command: 'jj-view.newAfter',
                            title: 'New After',
                            iconClass: 'codicon codicon-add',
                        },
                    ],
                },
                {
                    groupName: 'danger',
                    items: [
                        {
                            command: 'jj-view.abandon',
                            title: 'Abandon',
                            iconClass: 'codicon codicon-trash',
                        },
                    ],
                },
            ];

            const result = render(ContextMenu, {
                props: {
                    x: 100,
                    y: 150,
                    groups,
                    onSelect: () => {},
                    onClose: () => {},
                },
            });
            const html = result.body;

            expect(html).toContain('data-testid="context-menu"');
            expect(html).toContain('Show Multi-File Diff');
            expect(html).toContain('New After');
            expect(html).toContain('Abandon');
            expect(html).toContain('menu-separator');
            expect(html).toContain('menu-item-jj-view.showMultiFileDiff');
            expect(html).toContain('menu-item-jj-view.newAfter');
            expect(html).toContain('menu-item-jj-view.abandon');
        });
    });
});
