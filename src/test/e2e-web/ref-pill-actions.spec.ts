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

const allRevisionsTest = test.extend({
    server: async ({ testRepo }, use) => {
        const configPath = path.join(testRepo.path, '.jj', 'ref-pill-actions.toml');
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

for (const kind of ['bookmark', 'tag'] as const) {
    const title =
        kind === 'bookmark' ? 'renames and forgets bookmarks from graph pills' : 'forgets tags from graph pills';
    allRevisionsTest(title, async ({ page, server, testRepo }) => {
        using remote = new ScopedTestRepo();
        remote.init();
        remote.writeFile('release.txt', 'release');
        remote.describe('release revision');
        const shared = remote.getChangeId('@');
        testRepo.addRemote('origin', remote.path);
        if (kind === 'bookmark') {
            remote.bookmark('shared', shared);
            testRepo.fetchBookmarks('origin');
            await new JjService(testRepo.path, NO_OP_LOGGER).trackRef(kind, 'shared', 'origin');
        } else {
            remote.tag('shared', shared);
            testRepo.fetchTags('origin');
            testRepo.trackTag('shared', 'origin');
        }
        testRepo.new([shared]);
        testRepo.writeFile('draft.txt', 'draft');
        testRepo.describe('draft revision');
        const draft = testRepo.getChangeId('@');
        if (kind === 'bookmark') {
            testRepo.bookmark('draft', draft);
        } else {
            testRepo.tag('draft', draft);
        }

        const pageErrors: string[] = [];
        page.on('pageerror', (error) => {
            if (!error.message.includes('agentapi binary not found')) {
                pageErrors.push(error.message);
            }
        });
        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        await widenLogPane(page);
        if (kind === 'tag') {
            await page.evaluate(async () => {
                await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
            });
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
        }
        const pill = (revision: string, name: string) =>
            page
                .locator(`.commit-row[data-change-id="${revision}"] .${kind}-wrapper`)
                .filter({ has: page.getByText(name, { exact: true }) });
        const rename = page.getByTestId('menu-item-jj-view.renameBookmark');
        const forget = page.getByTestId('menu-item-jj-view.forgetRef');
        const input = page.getByTestId('quick-input-text-input');
        const ref = (name: string) => `${kind}s(exact:"${name}")`;
        const remoteTracking = () =>
            testRepo.getLog(
                shared,
                `remote_${kind}s.filter(|ref| ref.remote() == "origin").map(|ref| ref.tracked()).join("")`,
            );
        expect(remoteTracking()).toBe('true');

        await recordGifFlow(
            page,
            async (capture) => {
                const draftPill = pill(draft, 'draft');
                await draftPill.click({ button: 'right' });
                await expect(forget).toBeVisible();
                await capture();
                if (kind === 'bookmark') {
                    await expect(rename).toBeVisible();
                    await rename.click();
                    await expect(input).toHaveValue('draft');
                    await input.fill('shared');
                    await expect(page.getByTestId('quick-input-widget')).toContainText(
                        'A local bookmark with this name already exists.',
                    );
                    await input.press('Escape');
                    await expect(draftPill).toBeVisible();

                    await draftPill.click({ button: 'right' });
                    await rename.click();
                    await input.fill('ready');
                    await capture();
                    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'rename-bookmark.png') });
                    await input.press('Enter');
                    await expect(pill(draft, 'ready')).toBeVisible();
                    await expect(draftPill).toHaveCount(0);
                    expect(testRepo.getChangeId(ref('ready'))).toBe(draft);
                    expect(testRepo.getChangeId(ref('draft'))).toBe('');
                    await capture();
                } else {
                    await expect(rename).toHaveCount(0);
                    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'forget-tag.png') });
                    await page.keyboard.press('Escape');
                }

                await pill(shared, 'shared').click({ button: 'right' });
                await forget.click();
                const remotePill = pill(shared, 'shared@origin');
                await expect(remotePill).toBeVisible();
                await expect(pill(shared, 'shared')).toHaveCount(0);
                expect(testRepo.getChangeId(ref('shared'))).toBe('');
                expect(remote.getChangeId(ref('shared'))).toBe(shared);
                expect(remoteTracking()).toBe('false');
                await remotePill.click({ button: 'right' });
                await expect(page.getByTestId('menu-item-jj-view.copyName')).toBeVisible();
                await expect(rename).toHaveCount(0);
                await expect(forget).toHaveCount(0);
                await page.keyboard.press('Escape');
                await capture();

                const localName = kind === 'bookmark' ? 'ready' : 'draft';
                const localPill = pill(draft, localName);
                await localPill.click({ button: 'right' });
                await forget.click();
                await expect(localPill).toHaveCount(0);
                expect(testRepo.getChangeId(ref(localName))).toBe('');
            },
            { outputPath: path.join(ARTIFACT_DIR, `${kind}-pill-actions.gif`) },
        );
        expect(pageErrors).toEqual([]);
    });
}
