/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import * as path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { squashDescendantsCommand } from '../../core/commands/squash-descendants';
import { completeSquashRevisionCommand } from '../../core/commands/squash-revision';
import type { JjRepository } from '../../core/jj-repository';
import { JjService, NO_OP_LOGGER } from '../../core/jj-service';
import { Uri } from '../../core/uri-utils';
import { FakeCommandContext } from '../fake-host-environment';
import { buildGraph, TestRepo } from '../test-repo';
import { createMock } from '../test-utils';

let repo: TestRepo;
let ctx: FakeCommandContext;
beforeEach(() => {
    repo = new TestRepo();
    repo.init();
    ctx = new FakeCommandContext(
        createMock<JjRepository>({
            jj: new JjService(repo.path, NO_OP_LOGGER),
            rootUri: Uri.file(repo.path),
            refresh: vi.fn().mockResolvedValue(undefined),
        }),
    );
});
afterEach(() => repo.dispose());
test('opens an editor with every descendant description and squashes the branches on completion', async () => {
    const description = 'keep this\n\nJJ: keep this line too';
    const ids = await buildGraph(repo, [
        { label: 'A', description, files: { 'a.txt': 'root' } },
        { label: 'B', description: 'child description', parents: ['A'], files: { 'b.txt': 'child' } },
        { label: 'D', description: 'branch description', parents: ['A'], files: { 'd.txt': 'other branch' } },
        { label: 'sibling', parents: ['root()'], files: { 'sibling.txt': 'unrelated' } },
        {
            label: 'C',
            description: 'grandchild description\n\nMore details',
            parents: ['B'],
            files: { 'c.txt': 'grandchild' },
            isCurrentWorkingCopy: true,
        },
    ]);
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.A.changeId] });
    expect(ctx.host.ui.errorMessages).toEqual([]);
    expect(ctx.host.nav.filesOpened).toHaveLength(1);
    const editor = ctx.host.nav.filesOpened[0];
    expect(path.basename(editor.fsPath)).toBe('SQUASH_MSG');
    const draft = await ctx.host.system.fs.readTextFile(editor.fsPath);
    expect(draft.startsWith(`${description}\n\n`)).toBe(true);
    expect(draft).toContain('branch description');
    expect(draft).toContain('\n\nchild description\n\n');
    expect(draft).toContain('grandchild description\n\nMore details');
    expect(draft.indexOf('child description')).toBeLessThan(draft.indexOf('grandchild description'));
    expect(draft).not.toContain('sibling');
    expect(repo.getDescription(ids.A.changeId)).toBe(description);
    expect(repo.getLog('all()', 'change_id')).toContain(ids.C.changeId);

    await completeSquashRevisionCommand(ctx);

    expect(ctx.host.ui.errorMessages).toEqual([]);
    expect(ctx.host.nav.closedTabs).toEqual([editor]);
    expect(repo.getFileContent(ids.A.changeId, 'b.txt')).toBe('child');
    expect(repo.getFileContent(ids.A.changeId, 'c.txt')).toBe('grandchild');
    expect(repo.getFileContent(ids.A.changeId, 'd.txt')).toBe('other branch');
    expect(repo.getDescription(ids.A.changeId)).toBe(draft);
    expect(repo.getLog('all()', 'change_id')).not.toContain(ids.B.changeId);
    expect(repo.getLog('all()', 'change_id')).not.toContain(ids.C.changeId);
    expect(repo.getLog('all()', 'change_id')).not.toContain(ids.D.changeId);
    expect(repo.getLog('all()', 'change_id')).toContain(ids.sibling.changeId);
});
test('prefills a descendant description when the selected change has no description and uses the edited text', async () => {
    const ids = await buildGraph(repo, [
        { label: 'parent', description: '', files: { 'parent.txt': 'parent' } },
        {
            label: 'child',
            parents: ['parent'],
            description: 'child description',
            files: { 'child.txt': 'child' },
            isCurrentWorkingCopy: true,
        },
    ]);
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.parent.changeId] });

    expect(ctx.host.ui.errorMessages).toEqual([]);
    expect(ctx.host.nav.filesOpened).toHaveLength(1);
    const editor = ctx.host.nav.filesOpened[0];
    expect(await ctx.host.system.fs.readTextFile(editor.fsPath)).toBe('child description');
    await completeSquashRevisionCommand(ctx, { message: 'child description\n\nEdited notes' });

    expect(ctx.host.ui.errorMessages).toEqual([]);
    expect(repo.getDescription(ids.parent.changeId)).toBe('child description\n\nEdited notes');
    expect(repo.getFileContent(ids.parent.changeId, 'child.txt')).toBe('child');
    expect(repo.getLog('all()', 'change_id')).not.toContain(ids.child.changeId);
});
test('opens the editor and can complete when all descriptions are empty', async () => {
    const ids = await buildGraph(repo, [
        { label: 'parent', description: '' },
        { label: 'child', description: '', parents: ['parent'], isCurrentWorkingCopy: true },
    ]);
    repo.writeFile('child.txt', 'child');
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.parent.changeId] });
    expect(ctx.host.nav.filesOpened).toHaveLength(1);

    await completeSquashRevisionCommand(ctx);

    expect(ctx.host.ui.errorMessages).toEqual([]);
    expect(repo.getDescription(ids.parent.changeId)).toBe('');
    expect(repo.getFileContent(ids.parent.changeId, 'child.txt')).toBe('child');
});
test('rejects completion if a descendant is added while the editor is open', async () => {
    const ids = await buildGraph(repo, [{ label: 'parent' }, { label: 'child', parents: ['parent'] }]);
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.parent.changeId] });
    expect(ctx.host.nav.filesOpened).toHaveLength(1);
    const { changeId } = repo.new([ids.child.changeId], 'new descendant');

    await completeSquashRevisionCommand(ctx);

    expect(ctx.host.ui.errorMessages.join('\n')).toContain('The selected change or its descendants changed.');
    expect(repo.getDescription(ids.parent.changeId)).toBe('parent');
    expect(repo.getDescription(changeId)).toBe('new descendant');
});
test('leaves descriptions intact if the editor draft is missing', async () => {
    const ids = await buildGraph(repo, [{ label: 'parent' }, { label: 'child', parents: ['parent'] }]);
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.parent.changeId] });
    await ctx.host.system.fs.unlink(ctx.host.nav.filesOpened[0].fsPath);

    await completeSquashRevisionCommand(ctx);

    expect(ctx.host.ui.errorMessages).toHaveLength(1);
    expect(repo.getDescription(ids.parent.changeId)).toBe('parent');
    expect(repo.getDescription(ids.child.changeId)).toBe('child');
});
test('keeps an open squash draft when another squash is started', async () => {
    const ids = await buildGraph(repo, [
        { label: 'parent' },
        { label: 'child', parents: ['parent'] },
        { label: 'grandchild', parents: ['child'] },
    ]);
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.parent.changeId] });
    ctx.host.documents.openDocumentUris = ctx.host.nav.filesOpened;
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [ids.child.changeId] });

    expect(ctx.host.ui.errorMessages.join('\n')).toContain('Finish the pending squash before starting another.');
    expect(ctx.host.nav.filesOpened).toHaveLength(1);
    await completeSquashRevisionCommand(ctx);
    expect(repo.getDescription(ids.parent.changeId)).toBe('parent\n\nchild\n\ngrandchild');
});
test('a leaf revision does not prompt or mutate', async () => {
    repo.new([], 'leaf');
    const id = repo.getChangeId('@');
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: [id] });
    expect(ctx.host.ui.warningMessages).toEqual([]);
    expect(repo.getLog('all()', 'change_id')).toContain(id);
});
test('rejects an immutable destination before showing confirmation', async () => {
    repo.new([], 'mutable child');
    const id = repo.getChangeId('@');
    ctx.host.ui.setNextWarningResponse('Squash');
    await squashDescendantsCommand(ctx, { revisions: ['root()'] });
    expect(ctx.host.ui.warningMessages).toEqual([]);
    expect(ctx.host.ui.errorMessages).toHaveLength(1);
    expect(repo.getLog('all()', 'change_id')).toContain(id);
});
