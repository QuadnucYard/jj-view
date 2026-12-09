/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { ScopedTestRepo } from '../test-repo';
import { ARTIFACT_DIR, expect, recordGifFlow, StandaloneServer, test, waitForScmReady } from './standalone-fixture';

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

    testRepo.bookmark('published', remoteTarget);
    testRepo.tag('release', remoteTarget);
    testRepo.new(['root()'], 'Local target');
    testRepo.bookmark('local-only', '@');
    testRepo.bookmark('draft', '@');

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
    const pill = (name: string) =>
        graph.locator('.bookmark-wrapper .bookmark-pill').filter({ has: page.getByText(name, { exact: true }) });
    const local = pill('local-only');
    const remoteOnly = pill('remote-only@origin');
    const synced = pill('published');
    const draft = pill('draft');
    const origin = pill('draft@origin');
    const mirror = pill('draft@mirror');
    const tag = graph
        .locator('.tag-wrapper .bookmark-pill')
        .filter({ has: page.getByText('release', { exact: true }) });
    const unsynced = 'Local and remote bookmarks unsynced';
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
    // A differing remote target is reported with the mismatch marker, not a warning.
    await expect(draft.locator('.pill-status')).toHaveText('≠');
    await expect(origin.getByRole('img', { name: unsynced })).toBeVisible();
    await expect(mirror.getByRole('img', { name: unsynced })).toBeVisible();
    await expect(pill('published@origin')).toHaveCount(0);
    await expect(pill('published@mirror')).toHaveCount(0);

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
                // Reference kind owns the hue; sync state rides on the status glyph.
                const bookmarkAccents = await Promise.all([local, remoteOnly, synced, draft].map(readAccent));
                expect(bookmarkAccents.every(Boolean)).toBe(true);
                expect(new Set(bookmarkAccents).size).toBe(1);
                expect(await readAccent(tag)).not.toBe(bookmarkAccents[0]);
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
            await expect(draft).toHaveAttribute(
                'title',
                /Unsynced remote bookmarks: (?=[^\n]*draft@origin)(?=[^\n]*draft@mirror)/,
            );
            await capture();

            await setRevset('all() ~ draft');
            await revealHiddenRefs();
            await expect(draft).toHaveCount(0);
            await expect(origin.getByRole('img', { name: unsynced })).toBeVisible();
            await expect(mirror.getByRole('img', { name: unsynced })).toBeVisible();

            await page.evaluate(async (target) => {
                await window.__JJ_VIEW_REPO_MANAGER__?.graphRepository?.jj.moveBookmark('draft', target);
            }, remoteTarget);
            await setRevset('all()');
            await revealHiddenRefs();
            await expect(origin).toHaveCount(0);
            await expect(draft).toHaveAttribute(
                'title',
                /\nRemote bookmarks: draft@origin\nUnsynced remote bookmarks: draft@mirror\n/,
            );
            await expect(draft.getByRole('img', { name: unsynced })).toBeVisible();
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-bookmark-sync.gif') },
    );
    expect(pageErrors).toEqual([]);
});
