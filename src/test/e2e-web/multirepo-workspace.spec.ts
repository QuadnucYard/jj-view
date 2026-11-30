/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import * as os from 'node:os';
import * as path from 'node:path';
import { ScopedTempDir } from '../scoped-helpers';
import { ScopedTestRepo } from '../test-repo';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady } from './standalone-fixture';

test.describe('Standalone Web Multirepo Workspace', () => {
    test('shows registered workspace paths in graph badge tooltips', async ({ page, server, testRepo }) => {
        const secondaryPath = path.join(testRepo.path, 'custom workspace location');
        testRepo.workspaceAdd('review:workspace', undefined, secondaryPath);
        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const graph = page.locator('[data-testid="log-content"]');
        await expect(graph.getByTestId('graph-repository-label')).toHaveText(path.basename(testRepo.path));
        await expect(graph.getByRole('combobox', { name: 'Graph repository' })).toHaveCount(0);
        await expect(graph.getByRole('combobox', { name: 'Graph workspace' })).toHaveValue('default');
        const normalize = (value: string) =>
            value.replace(/\\/g, '/').replace(/(^|\n)[A-Z]:/g, (drive) => drive.toLowerCase());
        await recordGifFlow(
            page,
            async (capture) => {
                for (const [name, root] of [
                    ['default', testRepo.path],
                    ['review:workspace', secondaryPath],
                ]) {
                    const badge = graph.locator('.workspace-wrapper .bookmark-pill').filter({ hasText: `${name}@` });
                    await expect(badge).toBeVisible();
                    await badge.hover();
                    await expect
                        .poll(async () => normalize((await badge.getAttribute('title')) ?? ''))
                        .toContain(`${name}@\n${normalize(root)}\nTarget commit updated `);
                    await capture();
                }
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'workspace-path-tooltip.png'), fullPage: true });
            },
            { outputPath: path.join(ARTIFACT_DIR, 'workspace-path-tooltip.gif') },
        );
    });

    test('chooses a repository then a workspace and restores repository focus', async ({ page, server, testRepo }) => {
        testRepo.writeFile('main.txt', 'main content\n');
        testRepo.describe('main repository work');
        testRepo.new();
        for (let i = 0; i < 18; i++) {
            testRepo.new(undefined, `main history ${i}`);
        }
        using reviewDir = new ScopedTempDir(path.join(os.tmpdir(), 'jj-view-graph-workspace-'));
        const review = testRepo.workspaceAdd('review', undefined, path.join(reviewDir.path, 'review-checkout'));
        review.describe('review workspace work');
        using other = new ScopedTestRepo(path.join(testRepo.path, 'other-project'));
        other.init();
        other.writeFile('other.txt', 'other content\n');
        other.describe('other repository work');
        other.new();
        const pageErrors: Error[] = [];
        page.on('pageerror', (error) => {
            if (!error.message.includes('agentapi binary not found')) {
                pageErrors.push(error);
            }
        });
        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        const graph = page.locator('[data-testid="log-content"]');
        const picker = graph.getByRole('combobox', { name: 'Graph repository' });
        const workspace = graph.getByRole('combobox', { name: 'Graph workspace' });
        const follow = graph.getByRole('button', { name: 'Follow Editor' });
        await expect(picker.locator('option')).toHaveCount(2);
        await expect(graph.getByRole('checkbox')).toHaveCount(0);
        await expect(workspace.locator('option')).toHaveText(['default', 'review']);
        const mainPath = await picker.inputValue();
        const otherPath = await page.evaluate(
            () =>
                window.__JJ_VIEW_REPO_MANAGER__?.repositories.find((repo) =>
                    repo.rootUri.fsPath.replace(/\\/g, '/').endsWith('/other-project'),
                )?.rootUri.fsPath,
        );
        if (!otherPath) {
            throw new Error('Expected other repository');
        }
        await expect(follow).toHaveAttribute('aria-pressed', 'false');
        await expect(graph.locator('.commit-row').filter({ hasText: 'main repository work' })).toBeVisible();
        const firstRow = graph.locator('.commit-row').first();
        const selectedChange = await firstRow.getAttribute('data-change-id');
        await firstRow.click();
        await graph.locator('.scroll-container').evaluate((element) => {
            element.scrollTop = 100;
        });
        await expect
            .poll(() => graph.locator('.scroll-container').evaluate((element) => element.scrollTop))
            .toBeGreaterThan(80);
        await recordGifFlow(
            page,
            async (capture) => {
                await capture();
                await workspace.selectOption('review');
                await expect(graph.locator('.commit-row.working-copy')).toContainText('review workspace work');
                await expect(picker).toHaveValue(mainPath);
                await expect(page.getByTestId('scm-repository-section')).toHaveCount(2);
                await capture();
                await workspace.selectOption('default');
                await expect(workspace).toHaveValue('default');
                await page.evaluate(async (root) => {
                    const repo = window.__JJ_VIEW_REPO_MANAGER__?.repositories.find(
                        (repo) => repo.rootUri.fsPath === root,
                    );
                    if (!repo || !window.__JJ_VIEW_ENV__) {
                        throw new Error('Expected environment');
                    }
                    await window.__JJ_VIEW_ENV__.nav.openFile(
                        repo.rootUri.with({ path: `${repo.rootUri.path}/other.txt` }),
                    );
                }, otherPath);
                await expect(page.getByRole('tab', { name: /^other\.txt/ })).toBeVisible();
                await expect(picker).toHaveValue(mainPath);
                await picker.selectOption(otherPath);
                await expect(graph.locator('.commit-row').filter({ hasText: 'other repository work' })).toBeVisible();
                await expect(workspace).toHaveCount(0);
                await expect(graph.getByTestId('graph-workspace-label')).toHaveText('default');
                for (const theme of ['pierre-dark-soft', 'pierre-light']) {
                    await page.evaluate(async (theme) => {
                        await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', theme);
                    }, theme);
                    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
                    await graph.screenshot({ path: path.join(ARTIFACT_DIR, `repository-focus-${theme}.png`) });
                    await capture();
                }
                await follow.click();
                await page.evaluate(async (root) => {
                    const repo = window.__JJ_VIEW_REPO_MANAGER__?.repositories.find(
                        (repo) => repo.rootUri.fsPath === root,
                    );
                    if (!repo || !window.__JJ_VIEW_ENV__) {
                        throw new Error('Expected environment');
                    }
                    await window.__JJ_VIEW_ENV__.nav.openFile(
                        repo.rootUri.with({ path: `${repo.rootUri.path}/main.txt` }),
                    );
                }, mainPath);
                await expect(picker).toHaveValue(mainPath);
                await expect(graph.locator(`.commit-row[data-change-id="${selectedChange}"]`)).toHaveAttribute(
                    'aria-selected',
                    'true',
                );
                await expect
                    .poll(() => graph.locator('.scroll-container').evaluate((element) => element.scrollTop))
                    .toBeGreaterThan(80);
                await picker.selectOption(otherPath);
                await expect(graph.locator('.commit-row').filter({ hasText: 'other repository work' })).toBeVisible();
                await page.reload();
                await waitForScmReady(page);
                await expect(picker).toHaveValue(otherPath);
                await expect(follow).toHaveAttribute('aria-pressed', 'true');
                await picker.selectOption(mainPath);
                await expect(graph.locator('.commit-row').filter({ hasText: 'main repository work' })).toBeVisible();
                await expect(workspace).toHaveValue('default');
                await capture();
            },
            { outputPath: path.join(ARTIFACT_DIR, 'repository-focus.gif') },
        );
        expect(pageErrors).toEqual([]);
    });
    test('should recursively discover nested sub-repositories using host fastwalk findFiles', async ({
        page,
        server,
        testRepo,
    }) => {
        // Create root repo commit
        testRepo.writeFile('root_file.txt', 'root content\n');
        testRepo.describe('root commit');
        testRepo.new();

        // Create subprojects nested at different directory levels
        const sub1Path = path.join(testRepo.path, 'subproject1');
        const sub2Path = path.join(testRepo.path, 'nested', 'subproject2');

        const sub1Repo = new ScopedTestRepo(sub1Path);
        sub1Repo.init();
        sub1Repo.writeFile('sub1_file.txt', 'sub1 content\n');
        sub1Repo.describe('sub1 commit');
        sub1Repo.new();

        sub1Repo.writeFile('sub1_dirty.txt', 'uncommitted sub1 change\n');

        const sub2Repo = new ScopedTestRepo(sub2Path);
        sub2Repo.init();
        sub2Repo.writeFile('sub2_file.txt', 'sub2 content\n');
        sub2Repo.describe('sub2 commit');
        sub2Repo.new();
        sub2Repo.writeFile('sub2_dirty.txt', 'uncommitted sub2 change\n');

        try {
            await page.goto(server.serverUrl);
            await waitForScmReady(page);

            // Wait for repositoryManager to complete recursive scanning and discover all repositories
            await page.waitForFunction(
                () => {
                    const manager = window.__JJ_VIEW_REPO_MANAGER__;
                    return manager && manager.repositories.length >= 3;
                },
                { timeout: 10000 },
            );

            // Query discovered repository roots from repoManager
            const discoveredRoots = await page.evaluate((): string[] => {
                const manager = window.__JJ_VIEW_REPO_MANAGER__;
                return manager ? manager.repositories.map((r) => r.rootUri.fsPath) : [];
            });

            // URI serialization canonicalizes Windows drive letters to lowercase.
            const normalize = (p: string) =>
                p.replace(/[\\/]+/g, '/').replace(/^[A-Z]:/, (drive) => drive.toLowerCase());
            const normDiscovered = discoveredRoots.map(normalize);
            const normRoot = normalize(testRepo.path);
            const normSub1 = normalize(sub1Path);
            const normSub2 = normalize(sub2Path);

            expect(normDiscovered).toContain(normRoot);
            expect(normDiscovered).toContain(normSub1);
            expect(normDiscovered).toContain(normSub2);

            // Verify multi-repository SCM sections are rendered with each repository's working copy changes
            const repoSections = page.getByTestId('scm-repository-section');
            await expect(repoSections).toHaveCount(3);
            await expect(page.getByTestId('scm-pane')).toContainText('subproject1');
            await expect(page.getByTestId('scm-pane')).toContainText('subproject2');
            await expect(page.getByTestId('scm-pane')).toContainText('sub1_dirty.txt');
            await expect(page.getByTestId('scm-pane')).toContainText('sub2_dirty.txt');

            // Click "Show Repository in JJ Log" on subproject1 and verify focusedRepository updates
            const sub1Section = page.locator('[data-testid="scm-repository-section"]', {
                hasText: 'subproject1',
            });
            await sub1Section.getByTestId('scm-title-action-jj-view.focusRepository').click();
            await expect(sub1Section.getByTestId('scm-repository-focused-badge')).toBeVisible();
            await expect(page.getByTestId('log-pane')).toContainText('sub1 commit');

            // Capture screenshot for walkthrough
            await page.screenshot({
                path: path.join(ARTIFACT_DIR, 'multirepo-workspace-discovery.png'),
                fullPage: true,
            });
        } finally {
            sub1Repo.dispose();
            sub2Repo.dispose();
        }
    });

    test('should auto-collapse empty repositories and auto-expand on dirty transitions', async ({
        page,
        server,
        testRepo,
    }) => {
        // Create root repo commit and dirty working copy so the workspace is multi-repo
        testRepo.writeFile('root_file.txt', 'root content\n');
        testRepo.describe('root commit');
        testRepo.new();
        testRepo.writeFile('root_dirty.txt', 'uncommitted root change\n');

        // Create a subproject that has ONLY an empty working copy on root() (no mutable ancestors, no changes)
        const cleanSubPath = path.join(testRepo.path, 'clean_sub');
        const cleanSubRepo = new ScopedTestRepo(cleanSubPath);
        cleanSubRepo.init();

        try {
            await page.goto(server.serverUrl);
            await waitForScmReady(page);

            // Wait for repositoryManager to complete recursive scanning and discover both repositories
            await page.waitForFunction(
                () => {
                    const manager = window.__JJ_VIEW_REPO_MANAGER__;
                    return manager && manager.repositories.length >= 2;
                },
                { timeout: 10000 },
            );

            const cleanSection = page.locator('[data-testid="scm-repository-section"]', {
                hasText: 'clean_sub',
            });
            const cleanHeader = cleanSection.getByTestId('scm-repository-header');

            // 1. Initial state: clean_sub has only an empty working copy, so it should be auto-collapsed
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'false');
            await expect(cleanSection.locator('[data-testid="scm-group-working-copy"]')).toHaveCount(0);

            // Manually expand clean_sub while it is still empty and verify manual toggle is preserved across refreshes
            await cleanHeader.click();
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'true');

            await page.evaluate(async () => {
                const manager = window.__JJ_VIEW_REPO_MANAGER__;
                if (manager) {
                    await Promise.all(manager.repositories.map((r) => r.refresh({ forceSnapshot: true })));
                }
            });
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'true');

            // Manually collapse clean_sub back before testing the auto-expand dirty transition
            await cleanHeader.click();
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'false');

            // 2. Add a new file in clean_sub so it becomes dirty
            cleanSubRepo.writeFile('new_file.txt', 'new sub content\n');

            // Refresh repositories
            await page.evaluate(async () => {
                const manager = window.__JJ_VIEW_REPO_MANAGER__;
                if (manager) {
                    await Promise.all(manager.repositories.map((r) => r.refresh({ forceSnapshot: true })));
                }
            });

            // clean_sub should auto-expand and show the modified/added file
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'true');
            const cleanWorkingCopy = cleanSection.locator('[data-testid="scm-group-working-copy"]');
            await expect(cleanWorkingCopy).toBeVisible();
            await expect(cleanSection.getByTestId('scm-resource-item')).toContainText('new_file.txt');

            // 3. Restore/delete the file so clean_sub returns to only an empty working copy
            cleanSubRepo.deleteFile('new_file.txt');

            // Refresh repositories
            await page.evaluate(async () => {
                const manager = window.__JJ_VIEW_REPO_MANAGER__;
                if (manager) {
                    await Promise.all(manager.repositories.map((r) => r.refresh({ forceSnapshot: true })));
                }
            });

            // clean_sub should auto-collapse again
            await expect(cleanHeader).toHaveAttribute('aria-expanded', 'false');
            await expect(cleanSection.locator('[data-testid="scm-group-working-copy"]')).toHaveCount(0);
        } finally {
            cleanSubRepo.dispose();
        }
    });
});
