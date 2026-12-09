/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { writeFileSync } from 'node:fs';
import * as path from 'node:path';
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

const configFile = '.jj/graph-trunk-bookmark.toml';
const graphConfig = 'user.name = "Test User"\nuser.email = "test@example.com"\nrevsets.log = "all()"\n';
const trunkTest = test.extend({
    server: async ({ testRepo }, use) => {
        const configPath = path.join(testRepo.path, configFile);
        writeFileSync(configPath, graphConfig);
        const server = new StandaloneServer(testRepo, { env: { JJ_CONFIG: configPath } });
        try {
            await server.start();
            await use(server);
        } finally {
            await server.stop();
        }
    },
});

trunkTest('marks the graph trunk bookmark and includes its remote', async ({ page, context, server, testRepo }) => {
    using remote = new ScopedTestRepo();
    remote.init();
    remote.writeFile('trunk.txt', 'trunk');
    remote.describe('Trunk target');
    const sharedId = remote.getChangeId('@');
    remote.bookmark('main', '@');

    for (const name of ['origin', 'mirror']) {
        testRepo.addRemote(name, remote.path);
        testRepo.fetchBookmarks(name);
    }
    testRepo.bookmark('main', sharedId);
    testRepo.bookmark('release', sharedId);
    testRepo.new([sharedId], 'Local trunk target');
    testRepo.bookmark('local-trunk', '@');

    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => {
        if (!error.message.includes('agentapi binary not found')) {
            pageErrors.push(error);
        }
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await widenLogPane(page);

    const log = page.getByTestId('log-content');
    const trunk = log.locator('.bookmark-wrapper.trunk');
    const release = log.locator('.bookmark-wrapper').filter({ has: page.getByText('release', { exact: true }) });
    const setTrunk = async (definition: string) => {
        const config = `${graphConfig}revset-aliases."trunk()" = ${JSON.stringify(definition)}\n`;
        writeFileSync(path.join(testRepo.path, configFile), config);
        await page.evaluate(async () => {
            await window.__JJ_VIEW_ENV__?.commands.executeCommand('jj-view.refreshGraph');
        });
    };

    await recordGifFlow(
        page,
        async (capture) => {
            // Without a configured alias, the built-in trunk uses main@origin.
            await expect(trunk).toHaveText('main@origin');
            await expect(release.locator('.codicon-bookmark')).toBeVisible();
            await expect(trunk.locator('[title]')).toHaveAttribute('title', /^Trunk bookmark\nLocal bookmark: main\n/);
            await trunk.locator('.pill-label').click({ button: 'right' });
            await page.getByTestId('menu-item-jj-view.copyName').click();
            await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('main@origin');
            for (const theme of ['pierre-dark-soft', 'pierre-light']) {
                await page.evaluate(async (themeName) => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', themeName);
                }, theme);
                await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
                // Trunk swaps the kind glyph for the branch icon: one icon, no marker.
                await expect(trunk.locator('.codicon')).toHaveCount(1);
                await expect(trunk.locator('.codicon-git-branch')).toHaveCount(1);
                await log.screenshot({ path: path.join(ARTIFACT_DIR, `graph-trunk-bookmark-${theme}.png`) });
                await capture();
            }

            await setTrunk(`(present("main"@'mirror') | main)`);
            await expect(trunk).toHaveText('main@mirror');
            await capture();

            await setTrunk('main');
            await expect(trunk).toHaveText('main@{mirror,origin}');

            await setTrunk('local-trunk');
            await expect(trunk).toHaveText('local-trunk');
            await capture();

            await setTrunk('main | local-trunk');
            await expect(trunk).toHaveCount(0);
            await expect(release).toBeVisible();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-trunk-bookmark.gif') },
    );
    expect(pageErrors).toEqual([]);
});
