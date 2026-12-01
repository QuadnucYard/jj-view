/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { ScopedTestRepo } from '../test-repo';
import { ARTIFACT_DIR, expect, recordGifFlow, StandaloneServer, test, waitForScmReady } from './standalone-fixture';

test('cancels a graph tag drag with Escape, then moves and deletes the tag', async ({ page, server, testRepo }) => {
    testRepo.writeFile('release.txt', 'release content');
    testRepo.describe('tag source');
    const sourceId = testRepo.getChangeId('@');
    testRepo.tag('release', '@');
    testRepo.new();
    testRepo.describe('tag destination');
    const targetId = testRepo.getChangeId('@');
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const source = page.locator(`.commit-row[data-change-id="${sourceId}"]`);
    const target = page.locator(`.commit-row[data-change-id="${targetId}"]`);
    const sourceTag = source.locator('.draggable-tag');
    const preview = page.locator('.drag-preview-overlay');
    await source.getByText('tag source', { exact: true }).click();
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await recordGifFlow(
        page,
        async (capture) => {
            await capture();
            const dragToTarget = async () => {
                const tag = await sourceTag.boundingBox();
                const destination = await target.boundingBox();
                if (!tag || !destination) {
                    throw new Error('Missing tag or destination bounds');
                }
                await page.mouse.move(tag.x + tag.width / 2, tag.y + tag.height / 2);
                await page.mouse.down();
                await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, {
                    steps: 10,
                });
            };
            await dragToTarget();
            await expect(preview.locator('.tag-wrapper')).toHaveText('release');
            await expect(target.locator('.tag-wrapper')).toHaveText('release');
            await capture();
            await page.keyboard.press('Escape');
            await expect(preview).toHaveCount(0);
            await expect(target.locator('.tag-wrapper')).toHaveCount(0);
            await expect(source).toHaveAttribute('aria-selected', 'true');
            await capture();

            await target.hover({ position: { x: 20, y: 10 } });
            await expect(preview).toHaveCount(0);
            await page.mouse.up();
            await expect(sourceTag).toHaveText('release');
            await expect(target.locator('.draggable-tag')).toHaveCount(0);
            await page.keyboard.press('Escape');
            await expect(source).toHaveAttribute('aria-selected', 'false');

            await dragToTarget();
            await page.mouse.up();
            await expect(target.locator('.draggable-tag')).toHaveText('release');
            await expect(sourceTag).toHaveCount(0);
            await target.locator('.draggable-tag').click({ button: 'right' });
            const deleteAction = page.getByTestId('menu-item-jj-view.deleteTag');
            await expect(deleteAction).toBeVisible();
            await expect(page.getByTestId('menu-item-jj-view.deleteBookmark')).toHaveCount(0);
            await capture();
            await page.screenshot({ path: path.join(ARTIFACT_DIR, 'tag-context-menu.png') });
            await deleteAction.click();
            await expect(page.locator('.draggable-tag')).toHaveCount(0);
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'tag-interactions.gif') },
    );
});

test('distinguishes remote graph tags and keeps remote tag actions read-only', async ({ page, server, testRepo }) => {
    using remoteRepo = new ScopedTestRepo();
    remoteRepo.init();
    remoteRepo.writeFile('remote.txt', 'remote release');
    remoteRepo.describe('remote tag target');
    remoteRepo.tag('release', '@');
    testRepo.writeFile('local.txt', 'local release');
    testRepo.describe('local tag target');
    const localId = testRepo.getChangeId('@');
    testRepo.addRemote('origin', remoteRepo.path);
    testRepo.fetchTags('origin');
    testRepo.trackTag('release', 'origin');
    testRepo.tagMove('release', localId);
    testRepo.config('revsets.log', 'all()');
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const remoteTag = page.locator('.commit-row .tag-wrapper').filter({ hasText: 'release@origin' });
    const localTag = page.locator('.draggable-tag').filter({ hasText: 'release' });
    await expect(remoteTag).toBeVisible();
    await expect(localTag).toBeVisible();
    await expect(remoteTag.locator('..')).not.toHaveClass(/draggable-tag/);
    await recordGifFlow(
        page,
        async (capture) => {
            await capture();
            const bounds = await remoteTag.boundingBox();
            if (!bounds) {
                throw new Error('Missing remote tag bounds');
            }
            await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
            await page.mouse.down();
            await page.mouse.move(bounds.x + bounds.width / 2 + 30, bounds.y + bounds.height / 2, { steps: 5 });
            await expect(page.locator('.drag-preview-overlay')).toHaveCount(0);
            await page.mouse.up();
            await remoteTag.click({ button: 'right' });
            await expect(page.getByTestId('menu-item-jj-view.deleteTag')).toHaveCount(0);
            await page.keyboard.press('Escape');
            await page.screenshot({ path: path.join(ARTIFACT_DIR, 'remote-tags.png') });
            await capture();
            await localTag.click({ button: 'right' });
            await page.getByTestId('menu-item-jj-view.deleteTag').click();
            await expect(page.locator('.draggable-tag')).toHaveCount(0);
            await expect(remoteTag).toBeVisible();
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'remote-tags.gif') },
    );
});

const allRevisionsTest = test.extend({
    server: async ({ testRepo }, use) => {
        // The daemon has a separate config directory from the CLI fixture.
        const configPath = path.join(testRepo.path, '.jj', 'tag-interactions.toml');
        writeFileSync(configPath, 'user.name = "Test User"\nuser.email = "test@example.com"\nrevsets.log = "all()"\n');
        const server = new StandaloneServer(testRepo, { env: { JJ_CONFIG: configPath } });
        try {
            await server.start();
            await use(server);
        } finally {
            await server.stop();
        }
    },
});

allRevisionsTest(
    'collapses synchronized bookmark and tag badges and expands them when local refs move',
    async ({ page, server, testRepo }) => {
        using remoteRepo = new ScopedTestRepo();
        remoteRepo.init();
        remoteRepo.writeFile('release.txt', 'shared release');
        remoteRepo.describe('shared tag target');
        const sharedId = remoteRepo.getChangeId('@');
        remoteRepo.tag('release', '@');
        remoteRepo.bookmark('remote-work', sharedId);
        testRepo.addRemote('origin', remoteRepo.path);
        testRepo.fetchBookmarks('origin');
        testRepo.fetchTags('origin');
        testRepo.trackTag('release', 'origin');
        testRepo.bookmark('release', sharedId);
        testRepo.gitPush('release');
        testRepo.new([sharedId]);
        testRepo.writeFile('destination.txt', 'local destination');
        testRepo.describe('local tag destination');
        const destinationId = testRepo.getChangeId('@');
        testRepo.bookmark('draft', destinationId);
        const pageErrors: Error[] = [];
        page.on('pageerror', (error) => {
            if (!error.message.includes('agentapi binary not found')) {
                pageErrors.push(error);
            }
        });
        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        await page
            .getByRole('separator', { name: 'Resize panels' })
            .and(page.locator('[aria-orientation="horizontal"]'))
            .press('End');
        const shared = page.locator(`.commit-row[data-change-id="${sharedId}"]`);
        const destination = page.locator(`.commit-row[data-change-id="${destinationId}"]`);
        const logPane = page.getByTestId('log-pane');
        const releaseBookmark = 'bookmarks(exact:"release")';
        const sharedBookmark = shared
            .locator('.bookmark-wrapper')
            .filter({ has: page.getByText(/^release(?:@origin)?$/) });
        const remoteOnly = shared
            .locator('.bookmark-wrapper')
            .filter({ has: page.getByText('remote-work@origin', { exact: true }) });
        const draft = destination
            .locator('.bookmark-wrapper')
            .filter({ has: page.getByText('draft', { exact: true }) });
        const releaseAtDestination = destination
            .locator('.bookmark-wrapper')
            .filter({ has: page.getByText('release', { exact: true }) });
        await expect(sharedBookmark).toHaveCount(1);
        await expect(sharedBookmark).toHaveText('release');
        await expect(sharedBookmark.locator('.codicon-link')).toBeVisible();
        await expect(sharedBookmark.locator('[title]')).toHaveAttribute(
            'title',
            /^Local bookmark: release\nRemote bookmarks: release@origin\nLocal and remote bookmarks synced\nTarget commit updated /,
        );
        await expect(draft.locator('.codicon-bookmark')).toBeVisible();
        await expect(draft.locator('[title]')).toHaveAttribute(
            'title',
            /^Local bookmark: draft\nLocal only\nTarget commit updated /,
        );
        await expect(remoteOnly.locator('.codicon-cloud')).toBeVisible();
        await expect(remoteOnly.locator('[title]')).toHaveAttribute(
            'title',
            /^Remote bookmark: remote-work@origin\nRemote only\nTarget commit updated /,
        );
        await expect(shared.locator('.tag-wrapper')).toHaveCount(1);
        await expect(shared.locator('.draggable-tag')).toHaveText('release');
        await expect(shared.locator('.tag-wrapper [title]')).toHaveAttribute('title', /release@origin/);
        await recordGifFlow(
            page,
            async (capture) => {
                await logPane.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-pills-dark.png') });
                await capture();
                await shared.locator('.commit-desc').click();
                const details = page.locator('.commit-details-container');
                await expect(details.locator('.bookmark-wrapper')).toHaveCount(2);
                await expect(details.locator('.bookmark-wrapper .codicon-link')).toBeVisible();
                await expect(details.locator('.tag-wrapper')).toHaveCount(1);
                await expect(details.locator('.tag-wrapper')).toHaveText('release');
                await capture();
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'collapsed-refs.png') });
                const sourceBounds = await shared.locator('.draggable-tag').boundingBox();
                const targetBounds = await destination.boundingBox();
                if (!sourceBounds || !targetBounds) {
                    throw new Error('Missing tag drag bounds');
                }
                await page.mouse.move(
                    sourceBounds.x + sourceBounds.width / 2,
                    sourceBounds.y + sourceBounds.height / 2,
                );
                await page.mouse.down();
                await page.mouse.move(
                    targetBounds.x + targetBounds.width / 2,
                    targetBounds.y + targetBounds.height / 2,
                    {
                        steps: 10,
                    },
                );
                await page.mouse.up();
                await expect(destination.locator('.draggable-tag')).toHaveText('release');
                await expect(shared.locator('.tag-wrapper').filter({ hasText: 'release@origin' })).toBeVisible();
                await expect(shared.locator('.draggable-tag')).toHaveCount(0);
                const bookmarkBounds = await shared.locator('.draggable-bookmark').boundingBox();
                const destinationBounds = await destination.boundingBox();
                if (!bookmarkBounds || !destinationBounds) {
                    throw new Error('Missing bookmark drag bounds');
                }
                await page.mouse.move(
                    bookmarkBounds.x + bookmarkBounds.width / 2,
                    bookmarkBounds.y + bookmarkBounds.height / 2,
                );
                await page.mouse.down();
                await page.mouse.move(
                    destinationBounds.x + destinationBounds.width / 2,
                    destinationBounds.y + destinationBounds.height / 2,
                    { steps: 10 },
                );
                await expect(page.locator('.drag-preview-overlay .codicon-link')).toBeVisible();
                await expect(releaseAtDestination.locator('.codicon-warning')).toBeVisible();
                await expect(releaseAtDestination.locator('[title]')).toHaveCSS('border-top-style', 'dashed');
                await expect(releaseAtDestination.locator('[title]')).toHaveCSS('background-image', 'none');
                await page.mouse.up();
                await expect(releaseAtDestination.locator('[title]')).toHaveAttribute(
                    'title',
                    /^Local bookmark: release\nUnsynced remote bookmarks: release@origin\nLocal and remote bookmarks unsynced\nTarget commit updated /,
                );
                await expect.poll(() => testRepo.getChangeId(releaseBookmark)).toBe(destinationId);
                const remoteBookmark = sharedBookmark.filter({ hasText: 'release@origin' });
                await expect(remoteBookmark.locator('.codicon-warning')).toBeVisible();
                await expect(remoteBookmark.locator('[title]')).toHaveAttribute(
                    'title',
                    /^Remote bookmark: release@origin\nLocal bookmark: release\nLocal and remote bookmarks unsynced\nTarget commit updated /,
                );
                await expect(shared.locator('.draggable-bookmark')).toHaveCount(0);
                const remoteBounds = await remoteBookmark.boundingBox();
                if (!remoteBounds) {
                    throw new Error('Missing remote bookmark bounds');
                }
                await page.mouse.move(
                    remoteBounds.x + remoteBounds.width / 2,
                    remoteBounds.y + remoteBounds.height / 2,
                );
                await page.mouse.down();
                await page.mouse.move(
                    remoteBounds.x + remoteBounds.width / 2 + 30,
                    remoteBounds.y + remoteBounds.height / 2,
                    { steps: 5 },
                );
                await expect(page.locator('.drag-preview-overlay')).toHaveCount(0);
                await page.mouse.up();

                await capture();
                await page.evaluate(async () => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
                });
                await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
                await expect(remoteBookmark.locator('.codicon-warning')).toBeVisible();
                await expect(releaseAtDestination.locator('.codicon-warning')).toBeVisible();

                await releaseAtDestination.hover();
                await page.mouse.down();
                await shared.locator('.commit-desc').hover();
                await expect(sharedBookmark).toHaveCount(1);
                await expect(sharedBookmark.locator('.codicon-link')).toBeVisible();
                await expect(sharedBookmark.locator('[title]')).toHaveCSS('border-top-style', 'dashed');
                await page.mouse.up();
                await expect(sharedBookmark.locator('.codicon-link')).toBeVisible();
                await expect(sharedBookmark).toHaveCount(1);
                await expect(sharedBookmark.locator('[title]')).toHaveCSS('border-top-style', 'solid');
                await expect(releaseAtDestination).toHaveCount(0);
                await expect.poll(() => testRepo.getChangeId(releaseBookmark)).toBe(sharedId);
                await expect(remoteOnly.locator('.codicon-cloud')).toBeVisible();
                await expect(draft.locator('.codicon-bookmark')).toBeVisible();
                await logPane.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-pills-light.png') });
                await capture();
            },
            { outputPath: path.join(ARTIFACT_DIR, 'collapsed-refs.gif') },
        );
        expect(pageErrors).toEqual([]);
    },
);

test('creates a tag from the graph revision context menu', async ({ page, server, testRepo }) => {
    testRepo.describe('tag creation target');
    const revision = testRepo.getChangeId('@');
    testRepo.new();
    testRepo.describe('another revision');
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const target = page.locator(`.commit-row[data-change-id="${revision}"]`);
    await recordGifFlow(
        page,
        async (capture) => {
            await target.locator('.commit-desc').click({ button: 'right' });
            const createAction = page.getByTestId('menu-item-jj-view.createTag');
            await expect(createAction).toBeVisible();
            await capture();
            await createAction.click();
            const input = page.getByTestId('quick-input-text-input');
            await expect(input).toHaveAttribute('placeholder', 'Tag name');
            await input.fill('release-new');
            await capture();
            await page.keyboard.press('Enter');
            await expect(target.locator('.draggable-tag')).toHaveText('release-new');
            expect(testRepo.getChangeId('release-new')).toBe(revision);
            await capture();
            await page.screenshot({ path: path.join(ARTIFACT_DIR, 'tag-creation.png') });
            await target.locator('.commit-desc').click({ button: 'right' });
            await page.getByTestId('menu-item-jj-view.createTag').click();
            await input.fill('release-new');
            await expect(page.getByTestId('quick-input-widget')).toContainText(
                'A local tag with this name already exists.',
            );
            await page.keyboard.press('Escape');
            await expect(target.locator('.draggable-tag')).toHaveText('release-new');
        },
        { outputPath: path.join(ARTIFACT_DIR, 'tag-creation.gif') },
    );
});
