/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { JjService, NO_OP_LOGGER } from '../../core/jj-service';
import { ScopedTestRepo } from '../test-repo';
import {
    ARTIFACT_DIR,
    expect,
    recordGifFlow,
    StandaloneServer,
    test,
    waitForScmReady,
    widenLogPane,
} from './standalone-fixture';

function writeGraphConfig(configPath: string, revset: string) {
    writeFileSync(
        configPath,
        `user.name = "Test User"\nuser.email = "test@example.com"\nrevsets.log = ${JSON.stringify(revset)}\n`,
    );
}

const graphTest = test.extend<{ graphConfigPath: string }>({
    graphConfigPath: async ({ testRepo }, use) => {
        const configPath = path.join(testRepo.path, '.jj', 'graph-bookmark-sync.toml');
        writeGraphConfig(configPath, 'all()');
        await use(configPath);
    },
    server: async ({ testRepo, graphConfigPath }, use) => {
        const server = new StandaloneServer(testRepo, { env: { JJ_CONFIG: graphConfigPath } });
        try {
            await server.start();
            await use(server);
        } finally {
            await server.stop();
        }
    },
});

graphTest('distinguishes graph bookmark sync states and tags', async ({ page, server, testRepo, graphConfigPath }) => {
    using remote = new ScopedTestRepo();
    remote.init();
    remote.writeFile('published.txt', 'published');
    remote.describe('Remote target');
    const remoteTarget = remote.getChangeId('@');
    for (const bookmark of ['draft', 'published', 'remote-only']) {
        remote.bookmark(bookmark, '@');
    }
    testRepo.addRemote('origin', remote.path);
    testRepo.fetchBookmarks('origin');

    remote.new([remoteTarget], 'Mirror target');
    remote.bookmarkMove('draft', '@');
    testRepo.addRemote('mirror', remote.path);
    testRepo.fetchBookmarks('mirror');

    testRepo.tag('release', remoteTarget);
    testRepo.new(['root()'], 'Local target');
    testRepo.bookmark('local-only', '@');
    // Only origin is tracked. The fork has one matching and one different target.
    const jj = new JjService(testRepo.path, NO_OP_LOGGER);
    try {
        await jj.trackRef('bookmark', 'published', 'origin');
        await jj.trackRef('bookmark', 'draft', 'origin');
        await jj.moveBookmark('draft', '@');
    } finally {
        await jj.dispose();
    }

    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => {
        if (!error.message.includes('agentapi binary not found')) {
            pageErrors.push(error);
        }
    });
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await widenLogPane(page);
    await page
        .getByRole('separator', { name: 'Resize panels' })
        .and(page.locator('[aria-orientation="horizontal"]'))
        .press('End');
    // The narrow pane folds low-priority chips into "+N"; open them from the
    // bottom row up so no panel covers a button that is still to be clicked.
    const graph = page.getByTestId('log-content');
    const revealHiddenRefs = async () => {
        const buttons = await graph.getByTestId('pill-overflow').all();
        for (const button of buttons.reverse()) {
            if ((await button.getAttribute('aria-expanded')) === 'false') {
                await button.click({ force: true });
            }
        }
    };
    await expect(graph.locator('.commit-row').first()).toBeVisible();
    await revealHiddenRefs();
    const pill = (name: string) => graph.locator(`.bookmark-wrapper[data-ref-name="${name}"] .bookmark-pill`);
    const local = pill('local-only');
    const remoteOnly = pill('remote-only@origin');
    const synced = pill('published');
    const draft = pill('draft');
    const origin = pill('draft@origin');
    const mirror = pill('draft@mirror');
    const tag = graph.locator('.tag-wrapper[data-ref-name="release"] .bookmark-pill');
    const comparison = 'draft@origin — local is 1 commit ahead and 1 commit behind';
    const syncedIcon = synced.getByRole('img', { name: 'Local and remote bookmarks synced' });
    const setRevset = async (revset: string) => {
        writeGraphConfig(graphConfigPath, revset);
        await page.evaluate(async () => {
            await window.__JJ_VIEW_ENV__?.commands.executeCommand('jj-view.refreshGraph');
        });
    };

    await expect(local.getByRole('img', { name: 'Local only' })).toHaveClass(/codicon-bookmark/);
    await expect(remoteOnly.getByRole('img', { name: 'Remote only' })).toHaveClass(/codicon-bookmark/);
    await expect(syncedIcon).toHaveClass(/codicon-bookmark/);
    await expect(draft.locator('.pill-status')).toHaveText('↑1 ↓1');
    await expect(origin.getByRole('img', { name: comparison })).toBeVisible();
    await expect(mirror.getByRole('img', { name: 'Untracked remote bookmark' })).toBeVisible();
    await expect(mirror.locator('.pill-status')).toHaveCount(0);
    await expect(pill('published@origin')).toHaveCount(0);
    await expect(pill('published@mirror')).toBeVisible();
    await expect(synced).not.toHaveAttribute('title', /mirror/);

    await recordGifFlow(
        page,
        async (capture) => {
            for (const theme of ['pierre-dark-soft', 'pierre-light']) {
                await page.evaluate(async (themeName) => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', themeName);
                }, theme);
                await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
                const readAccent = (locator: typeof local) =>
                    locator.evaluate((el) => getComputedStyle(el).getPropertyValue('--pill-accent').trim());
                const { blue, purple } = await local.evaluate((el) => {
                    const style = getComputedStyle(el);
                    return {
                        blue: style.getPropertyValue('--vscode-charts-blue').trim(),
                        purple: style.getPropertyValue('--vscode-charts-purple').trim(),
                    };
                });
                expect(blue).not.toBe(purple);
                expect(await Promise.all([local, synced, draft].map(readAccent))).toEqual([blue, blue, blue]);
                expect(await Promise.all([remoteOnly, origin, mirror].map(readAccent))).toEqual([
                    purple,
                    purple,
                    purple,
                ]);
                expect(await readAccent(tag)).not.toBe(blue);
                // Existence is the outline channel: only a remote-involved chip is ringed.
                const borderOf = (locator: typeof local) =>
                    locator.evaluate((el) => getComputedStyle(el).borderTopColor);
                const transparent = 'rgba(0, 0, 0, 0)';
                expect(await borderOf(local)).toBe(transparent);
                expect(await borderOf(synced)).not.toBe(transparent);
                expect(await borderOf(remoteOnly)).not.toBe(transparent);
                // Remote-only chips drop the fill accordingly.
                const fillOf = (locator: typeof local) =>
                    locator.evaluate((el) => getComputedStyle(el).backgroundColor);
                expect(await fillOf(remoteOnly)).not.toBe(await fillOf(local));
                await graph.screenshot({ path: path.join(ARTIFACT_DIR, `graph-bookmark-sync-${theme}.png`) });
                await capture();
            }

            await setRevset('all() ~ (draft@origin | draft@mirror)');
            await revealHiddenRefs();
            await expect(origin).toHaveCount(0);
            await expect(mirror).toHaveCount(0);
            await expect(draft.locator('.pill-status')).toHaveText('↑1 ↓1');
            await expect(draft.getByRole('img', { name: comparison })).toBeVisible();
            await expect(draft).not.toHaveAttribute('title', /mirror/);
            await capture();

            await setRevset('all() ~ draft');
            await revealHiddenRefs();
            await expect(draft).toHaveCount(0);
            await expect(origin.getByRole('img', { name: comparison })).toBeVisible();
            await expect(mirror.getByRole('img', { name: 'Untracked remote bookmark' })).toBeVisible();

            await page.evaluate(async (target) => {
                await window.__JJ_VIEW_REPO_MANAGER__?.graphRepository?.jj.moveBookmark('draft', target);
            }, remoteTarget);
            await setRevset('all()');
            await revealHiddenRefs();
            await expect(origin).toHaveCount(0);
            await expect(draft).toHaveAttribute(
                'title',
                /Remote bookmarks: draft@origin\nLocal and remote bookmarks synced/,
            );
            await expect(draft.locator('.pill-status')).toHaveCount(0);
            await expect(mirror).toBeVisible();
            await graph.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-untracked-fork.png') });
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-bookmark-sync.gif') },
    );
    expect(pageErrors).toEqual([]);
});

graphTest('keeps bookmark directions when counts no longer fit', async ({ page, server, testRepo }) => {
    using remote = new ScopedTestRepo();
    remote.init();
    testRepo.addRemote('origin', remote.path);
    const name = 'feature/parser';
    testRepo.describe('Shared release');
    testRepo.bookmark('publish', '@');
    testRepo.gitPush('publish');
    testRepo.new(['@'], 'First upstream change');
    testRepo.new(['@'], 'Second upstream change');
    testRepo.bookmark(name, '@');
    testRepo.bookmark('update', '@');
    testRepo.gitPush(name);
    testRepo.gitPush('update');
    testRepo.new(['publish'], 'Local work on the feature branch');
    testRepo.bookmarkMove('publish', '@');
    const jj = new JjService(testRepo.path, NO_OP_LOGGER);
    try {
        await jj.moveBookmark(name, '@');
        await jj.moveBookmark('update', 'publish@origin');
    } finally {
        await jj.dispose();
    }
    testRepo.new();

    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const graph = page.getByTestId('log-content');
    const badge = (ref: string) => graph.locator(`.bookmark-wrapper[data-ref-name="${ref}"]`);
    const topic = badge(name);
    const status = topic.locator('.pill-status');
    const remoteStatus = badge(`${name}@origin`).locator('.pill-status');
    const checkStatusColor = async () => {
        const labelColor = (ref: string) =>
            badge(ref)
                .locator('.bookmark-pill')
                .evaluate((el) => getComputedStyle(el).color);
        const local = await labelColor(name);
        const remote = await labelColor(`${name}@origin`);
        expect(local).not.toBe(remote);
        await expect(status).toHaveCSS('color', local);
        await expect(remoteStatus).toHaveCSS('color', remote);
        // Resolve CSS color functions against the actual badge fill in each theme.
        const contrast = await topic.locator('.bookmark-pill').evaluate((el) => {
            const context = document.createElement('canvas').getContext('2d');
            if (!context) {
                throw new Error('Cannot measure badge colors');
            }
            const luminance = (color: string) => {
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data, (value) => {
                    const channel = value / 255;
                    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
                });
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const style = getComputedStyle(el);
            const text = luminance(style.color);
            const fill = luminance(style.backgroundColor);
            return (Math.max(text, fill) + 0.05) / (Math.min(text, fill) + 0.05);
        });
        expect(contrast).toBeGreaterThanOrEqual(4.5);
    };
    const separator = page
        .getByRole('separator', { name: 'Resize panels' })
        .and(page.locator('[aria-orientation="horizontal"]'));
    await recordGifFlow(
        page,
        async (capture) => {
            await separator.press('End');
            await expect(status).toHaveText('↑1 ↓2');
            await expect(remoteStatus).toHaveText('↑1 ↓2');
            await checkStatusColor();
            await expect(badge('publish').locator('.pill-status')).toHaveText('↑1');
            await expect(badge('update').locator('.pill-status')).toHaveText('↓2');
            await expect(topic.locator('.pill-label')).toHaveText(name);
            await graph.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-counts.png') });
            await capture();

            const box = await separator.boundingBox();
            if (!box) {
                throw new Error('Missing log divider');
            }
            const y = box.y + box.height / 2;
            await page.mouse.move(box.x + box.width / 2, y);
            await page.mouse.down();
            await page.mouse.move(360, y, { steps: 6 });
            await page.mouse.up();
            await expect(status).toHaveText('↑↓');
            await checkStatusColor();
            await expect(status).toHaveAccessibleName(/local is 1 commit ahead and 2 commits behind/);
            await expect(topic.locator('.bookmark-pill')).toHaveAttribute(
                'title',
                /local is 1 commit ahead and 2 commits behind/,
            );
            await graph.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-arrows.png') });
            await capture();

            await separator.press('End');
            await expect(status).toHaveText('↑1 ↓2');
            await page.evaluate(async () => {
                await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
            });
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
            await checkStatusColor();
            await graph.screenshot({ path: path.join(ARTIFACT_DIR, 'bookmark-counts-light.png') });
            await graph.locator('.commit-desc').filter({ hasText: 'Local work on the feature branch' }).click();
            await expect(page.locator(`.commit-details-container [data-ref-name="${name}"] .pill-status`)).toHaveText(
                '↑1 ↓2',
            );
            await capture();
            await graph.locator('.commit-desc').filter({ hasText: 'Second upstream change' }).click();
            const qualified = page.locator(`.commit-details-container [data-ref-name="${name}@origin"]`);
            await expect(qualified.locator('.pill-status')).toHaveAccessibleName(/1 commit ahead and 2 commits behind/);
            await page.locator('.commit-details-container .pills-row').screenshot({
                path: path.join(ARTIFACT_DIR, 'bookmark-details.png'),
            });
            await expect(qualified.locator('.pill-status')).toHaveText('↑↓');
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'bookmark-counts.gif'), scale: 1280 },
    );
});
