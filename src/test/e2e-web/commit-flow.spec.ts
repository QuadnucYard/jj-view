/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'node:path';
import { ScopedTestRepo } from '../test-repo';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady } from './standalone-fixture';

test.describe('Standalone Web Commit Flow', () => {
    test('keeps the committed revision in the working copy diff tab', async ({ page, server, testRepo }) => {
        testRepo.writeFile('file.txt', 'base content\n');
        testRepo.describe('base');
        testRepo.new();
        testRepo.writeFile('file.txt', 'committed content\n');
        const changeId = testRepo.getWorkingCopyId();

        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        const workingFile = page.getByTestId('scm-group-working-copy').getByTestId('scm-resource-item');
        await workingFile.dblclick();
        const diff = page.getByTestId('pierre-diff-viewer');
        await expect(diff).toContainText('base content');
        await page.getByTestId('scm-input-textarea').fill('Commit working copy');
        await page.getByTestId('scm-commit-button').click();

        const tab = page.getByTestId('tab-bar-container').getByRole('tab');
        await expect(tab).toHaveCount(1);
        await expect(tab).toContainText(changeId);
        await expect(tab).not.toHaveClass(/preview/);
        await expect(diff).toContainText('base content');
        await expect(diff).toContainText('committed content');

        testRepo.writeFile('file.txt', 'next edit\n');
        await workingFile.click();
        await expect(tab).toHaveCount(2);
        await expect(diff).toContainText('next edit');
        await tab.filter({ hasText: changeId }).click();
        await expect(diff).toContainText('base content');
        await expect(diff).toContainText('committed content');
        await expect(diff).not.toContainText('next edit');
    });

    test('should commit working copy changes with message when clicking Commit button', async ({
        page,
        server,
        testRepo,
    }) => {
        testRepo.writeFile('app.ts', 'console.log("hello");\n');
        testRepo.describe('initial commit');
        testRepo.new();

        testRepo.writeFile('app.ts', 'console.log("hello world!");\n');

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        // Verify working copy has 1 file
        const wcItems = page.locator('[data-testid="scm-group-working-copy"] [data-testid="scm-resource-item"]');
        await expect(wcItems).toHaveCount(1);

        // Fill commit message in textarea
        const textarea = page.locator('[data-testid="scm-input-textarea"]');
        await textarea.fill('feat: update greeting message');

        const input = page.getByTestId('scm-input-container');
        const commitBtn = input.getByRole('button', { name: 'Commit', exact: true });
        await expect(commitBtn.locator('.codicon-check')).toBeVisible();
        await expect(page.getByTestId('scm-header').getByRole('button', { name: 'Commit' })).toHaveCount(0);
        const field = await textarea.boundingBox();
        const button = await commitBtn.boundingBox();
        if (!field || !button) {
            throw new Error('Expected a visible message field and commit button');
        }
        expect(button.x).toBeGreaterThanOrEqual(field.x + field.width);
        expect(button.y).toBeGreaterThanOrEqual(field.y);
        expect(button.y + button.height).toBeLessThanOrEqual(field.y + field.height);
        await commitBtn.click();

        // Verify working copy becomes clean and textarea is cleared
        await expect(wcItems).toHaveCount(0, { timeout: 10000 });
        await expect(textarea).toHaveValue('');

        // Verify the commit description in Jujutsu
        await expect
            .poll(() => testRepo.getDescription('@-'), { timeout: 10000 })
            .toContain('feat: update greeting message');
    });

    test('distinguishes saving the description from committing and abandoning descendants', async ({
        page,
        server,
        testRepo,
    }) => {
        testRepo.writeFile('draft.txt', 'draft\n');
        const changeId = testRepo.getWorkingCopyId();
        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        const pane = page.getByTestId('scm-pane');
        const group = pane.getByTestId('scm-group-header-working-copy');
        const save = pane.getByTestId('scm-title-action-jj-view.setDescription');
        await expect(save.locator('.codicon-save')).toBeVisible();
        await pane.getByTestId('scm-input-textarea').fill('Preserve the SCM draft');
        await save.click();
        await expect(group).toContainText('Preserve the SCM draft');
        expect(testRepo.getWorkingCopyId()).toBe(changeId);
        await recordGifFlow(
            page,
            async (capture) => {
                for (const theme of ['pierre-dark-soft', 'pierre-light']) {
                    await page.evaluate(async (name) => {
                        await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', name);
                    }, theme);
                    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
                    await group.hover();
                    await expect(group.locator('.codicon-trash')).toHaveCount(1);
                    await expect(group.getByRole('button', { name: 'Abandon', exact: true })).toBeVisible();
                    await expect(group.locator('.codicon-preview')).toBeVisible();
                    await pane.screenshot({ path: path.join(ARTIFACT_DIR, `scm-actions-${theme}.png`) });
                    await capture();
                    await group.click({ button: 'right' });
                    await expect(page.getByTestId('menu-item-jj-view.abandonDescendants')).toBeVisible();
                    await capture();
                    await page.keyboard.press('Escape');
                }
            },
            { outputPath: path.join(ARTIFACT_DIR, 'scm-actions.gif') },
        );
    });

    test('commits only the draft beside the clicked repository button', async ({ page, server, testRepo }) => {
        testRepo.writeFile('root.txt', 'root\n');
        const rootChange = testRepo.getWorkingCopyId();
        const nested = new ScopedTestRepo(path.join(testRepo.path, 'nested'));
        nested.init();
        try {
            nested.writeFile('child.txt', 'child\n');
            await page.goto(server.serverUrl);
            await waitForScmReady(page);
            const sections = page.getByTestId('scm-repository-section');
            const root = sections.filter({ hasText: 'root.txt' });
            const child = sections.filter({ hasText: 'child.txt' });
            await root.getByTestId('scm-input-textarea').fill('Root draft');
            await child.getByTestId('scm-input-textarea').fill('Nested change');
            await child.getByTestId('scm-commit-button').click();
            await expect.poll(() => nested.getDescription('@-')).toContain('Nested change');
            expect(testRepo.getWorkingCopyId()).toBe(rootChange);
            await expect(root.getByTestId('scm-input-textarea')).toHaveValue('Root draft');
        } finally {
            nested.dispose();
        }
    });

    test('should commit working copy changes via Ctrl+Enter shortcut', async ({ page, server, testRepo }) => {
        testRepo.writeFile('config.json', '{"version": 1}\n');
        testRepo.describe('base config');
        testRepo.new();

        testRepo.writeFile('config.json', '{"version": 2}\n');

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const wcItems = page.locator('[data-testid="scm-group-working-copy"] [data-testid="scm-resource-item"]');
        await expect(wcItems).toHaveCount(1);

        const textarea = page.locator('[data-testid="scm-input-textarea"]');
        await textarea.focus();
        await textarea.fill('chore: bump version to 2');

        // Press Ctrl+Enter to commit
        await page.keyboard.press('Control+Enter');

        // Verify working copy becomes clean and textarea is cleared
        await expect(wcItems).toHaveCount(0, { timeout: 10000 });
        await expect(textarea).toHaveValue('');

        await expect
            .poll(() => testRepo.getDescription('@-'), { timeout: 10000 })
            .toContain('chore: bump version to 2');
    });

    test('should update working copy description via Ctrl+S shortcut', async ({ page, server, testRepo }) => {
        testRepo.writeFile('draft.txt', 'draft work\n');
        testRepo.describe('initial commit');
        testRepo.new();

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const textarea = page.locator('[data-testid="scm-input-textarea"]');
        await textarea.focus();
        await textarea.fill('wip: working on draft feature');

        // Press Ctrl+S on textarea to update description without committing
        await page.keyboard.press('Control+s');

        // Verify description updated in Jujutsu without creating a new commit
        await expect
            .poll(() => testRepo.getDescription('@'), { timeout: 10000 })
            .toContain('wip: working on draft feature');
    });

    test('should keep text typed before the first snapshot has loaded', async ({ page, server, testRepo }) => {
        testRepo.writeFile('early.txt', 'typed early\n');

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        // The pane is visible before the initial `jj` snapshot resolves. Type
        // immediately, then wait for the snapshot (the working-copy resource
        // list is populated from it) and check the text was not replaced.
        const textarea = page.locator('[data-testid="scm-input-textarea"]');
        await textarea.fill('typed before the snapshot arrived');

        const wcItems = page.locator('[data-testid="scm-group-working-copy"] [data-testid="scm-resource-item"]');
        await expect(wcItems).toHaveCount(1);

        await expect(textarea).toHaveValue('typed before the snapshot arrived');
        // Make sure a later re-render does not reset it either.
        await page.waitForTimeout(500);
        await expect(textarea).toHaveValue('typed before the snapshot arrived');
    });
});
