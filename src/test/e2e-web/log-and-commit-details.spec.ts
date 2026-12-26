/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { ROOT_ID } from '../test-repo';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady } from './standalone-fixture';

test('switches to compact changed-file folders and splits only visible selections', async ({
    page,
    server,
    testRepo,
}) => {
    testRepo.writeFile('old/original.txt', 'rename fixture\n');
    testRepo.describe('Tree parent');
    testRepo.new();
    testRepo.moveFile('old/original.txt', 'src/core/ui/renamed.txt');
    testRepo.writeFile('src/core/ui/widget.ts', 'export const widget = 1;\n');
    testRepo.writeFile('docs/one/a.txt', 'a\n');
    testRepo.writeFile('docs/two/b.txt', 'b\n');
    testRepo.writeFile('README.md', 'root\n');
    testRepo.describe('Compact changed files');
    const changeId = testRepo.getChangeId('@');

    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
        if (!error.message.includes('agentapi binary not found')) {
            pageErrors.push(error.message);
        }
    });
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await page.getByTestId('log-content').locator('.commit-desc', { hasText: 'Compact changed files' }).click();
    const details = page.getByTestId('commit-details-view');
    const treeToggle = details.getByRole('button', { name: 'View as Tree' });
    const listToggle = details.getByRole('button', { name: 'View as List' });
    const folder = details.getByRole('button', { name: 'src/core/ui', exact: true });
    const renamed = details.locator('[data-file-path="src/core/ui/renamed.txt"]');
    const widget = details.locator('[data-file-path="src/core/ui/widget.ts"]');
    const root = details.locator('[data-file-path="README.md"]');
    await expect(details.getByRole('heading', { name: 'Changed Files (5)' })).toBeVisible();
    await expect(renamed).toHaveText(/src\/core\/ui\/renamed\.txt ← old\/original\.txt/);

    await recordGifFlow(
        page,
        async (capture) => {
            await capture();
            await treeToggle.click();
            await expect(folder).toHaveAttribute('aria-expanded', 'true');
            await expect(renamed).toHaveText(/renamed\.txt ← old\/original\.txt/);
            await expect(details.getByRole('button', { name: 'docs', exact: true })).toBeVisible();
            await expect(details.getByRole('button', { name: 'one', exact: true })).toBeVisible();
            await expect(details.getByRole('button', { name: 'two', exact: true })).toBeVisible();
            await expect(details.getByRole('button', { name: 'src', exact: true })).toHaveCount(0);
            await details.screenshot({ path: path.join(ARTIFACT_DIR, 'changed-files-tree-dark.png') });
            await capture();

            await page.evaluate(async () => {
                await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
            });
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
            await details.screenshot({ path: path.join(ARTIFACT_DIR, 'changed-files-tree-light.png') });

            await widget.click({ modifiers: ['ControlOrMeta'] });
            await root.click({ modifiers: ['Shift'] });
            await expect(widget).toHaveAttribute('data-selected', 'true');
            await expect(root).toHaveAttribute('data-selected', 'true');
            await folder.press('Enter');
            await expect(folder).toHaveAttribute('aria-expanded', 'false');
            await expect(widget).toHaveCount(0);
            await expect(root).toHaveAttribute('data-selected', 'true');
            await capture();
            await listToggle.click();
            await expect(widget).toHaveAttribute('data-selected', 'false');
            await capture();
        },
        { outputPath: path.join(ARTIFACT_DIR, 'changed-files-tree-toggle.gif') },
    );

    await treeToggle.click();
    await expect(folder).toHaveAttribute('aria-expanded', 'false');
    const detailsTab = page.getByRole('tab').filter({ has: page.locator('.codicon-git-commit') });
    await root.click();
    await expect(page.getByTestId('pierre-diff-viewer')).toBeVisible();
    await detailsTab.click();
    await expect(folder).toHaveAttribute('aria-expanded', 'false');

    await folder.press('Space');
    await expect(widget).toBeVisible();
    await widget.click({ modifiers: ['ControlOrMeta'] });
    await root.click({ modifiers: ['Shift'] });
    await folder.click();
    await expect(widget).toHaveCount(0);
    await root.click({ button: 'right' });
    await details.getByTestId('details-split-before').click();
    await expect
        .poll(() => testRepo.getLog(changeId, 'diff.files().map(|f| f.path()).join("\n")'))
        .not.toContain('README.md');
    await expect
        .poll(() => testRepo.getLog(changeId, 'diff.files().map(|f| f.path()).join("\n")'))
        .toContain('src/core/ui/widget.ts');
    expect(pageErrors).toEqual([]);
});

test('remembers the changed-files layout across tabs and reloads', async ({ page, server, testRepo }) => {
    testRepo.writeFile('src/ui/first.ts', 'one\n');
    testRepo.describe('First layout change');
    const firstChange = testRepo.getChangeId('@');
    testRepo.new();
    testRepo.writeFile('src/ui/second.ts', 'two\n');
    testRepo.describe('Second layout change');

    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const details = page.getByTestId('commit-details-view');
    const toTree = details.getByRole('button', { name: 'View as Tree' });
    const toList = details.getByRole('button', { name: 'View as List' });
    const folder = details.getByRole('button', { name: 'src/ui', exact: true });
    const firstTab = page.getByRole('tab').and(page.locator(`[title="Commit ${firstChange}"]`));
    const openDetails = async (description: string): Promise<void> => {
        await page.getByTestId('log-content').getByText(description, { exact: true }).click();
        await expect(details.locator('textarea')).toHaveValue(description);
    };

    await openDetails('First layout change');
    await firstTab.dblclick();
    await toTree.click();
    await expect(folder).toHaveAttribute('aria-expanded', 'true');
    await folder.click();
    await expect(folder).toHaveAttribute('aria-expanded', 'false');

    await openDetails('Second layout change');
    await expect(folder).toHaveAttribute('aria-expanded', 'true');
    await toList.click();
    await firstTab.click();
    await expect(toTree).toBeVisible();
    await toTree.click();
    await expect(folder).toHaveAttribute('aria-expanded', 'false');

    await page.reload();
    await waitForScmReady(page);
    await openDetails('Second layout change');
    await expect(toList).toBeVisible();
    await expect(folder).toHaveAttribute('aria-expanded', 'true');
    const diskState: unknown = JSON.parse(await fs.readFile(path.join(server.userDataDir, 'state.json'), 'utf-8'));
    expect(diskState).toHaveProperty(['commitDetails.changedFilesViewMode'], 'tree');
});

test('keeps an omitted-history marker clear of the next graph node', async ({ page, server, testRepo }) => {
    testRepo.new(['root()'], 'Lower tree');
    const lowerCommit = testRepo.getCommitId('@');
    testRepo.new(['root()'], 'Upper tree');
    const jjConfigDir = path.join(server.userDataDir, 'jj');
    await fs.mkdir(jjConfigDir, { recursive: true });
    await fs.writeFile(
        path.join(jjConfigDir, 'config.toml'),
        `revsets.log = '@ | ${lowerCommit}'\nrevset-aliases."immutable_heads()" = '${lowerCommit}'\n`,
    );

    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const graph = page.locator('svg.graph-svg');
    const markers = graph.locator(':scope > g[transform]');
    const edges = graph.locator(':scope > path');
    const lowerNode = graph.locator(`[data-commit-id="${lowerCommit}"] polygon`);
    await expect(markers).toHaveCount(2);
    await expect(edges).toHaveCount(2);
    await expect(lowerNode).toBeVisible();

    await recordGifFlow(
        page,
        async (capture) => {
            for (const theme of ['pierre-dark-soft', 'pierre-light']) {
                await page.evaluate(async (theme) => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', theme);
                }, theme);
                await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

                const markerBottom = await markers.first().evaluate((marker) => marker.getBoundingClientRect().bottom);
                const edgeBottom = await edges.first().evaluate((edge) => edge.getBoundingClientRect().bottom);
                const lowerNodeTop = await lowerNode.evaluate((node) => node.getBoundingClientRect().top);
                expect(markerBottom).toBeLessThan(lowerNodeTop);
                expect(edgeBottom).toBeLessThan(lowerNodeTop);
                await page.locator('.commit-graph').screenshot({
                    path: path.join(ARTIFACT_DIR, `graph-disconnected-${theme}.png`),
                });
                await capture();
            }
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-disconnected.gif') },
    );
});

test.describe('Commit Details timestamps', () => {
    test.use({ locale: 'zh-CN', timezoneId: 'Asia/Shanghai' });

    test('shows localized author and committer ages first and adapts exact times to pane width', async ({
        page,
        server,
        testRepo,
    }) => {
        const authorTime = '2024-06-15T07:08:09Z';
        const commitTime = '2024-06-15T07:08:42Z';
        testRepo.config('debug.commit-timestamp', authorTime);
        testRepo.new(undefined, 'Draft timestamp example');
        testRepo.removeConfig('debug.commit-timestamp');
        testRepo.config('debug.commit-timestamp', commitTime);
        testRepo.writeFile('timestamps.txt', 'timestamp example\n');
        testRepo.describe('Add timestamp example');
        testRepo.removeConfig('debug.commit-timestamp');
        testRepo.new();

        const pageErrors: Error[] = [];
        page.on('pageerror', (error) => {
            if (!error.message.includes('agentapi binary not found')) {
                pageErrors.push(error);
            }
        });
        await page.clock.setFixedTime(new Date('2024-06-22T07:08:30Z'));
        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const commit = page.getByTestId('log-content').getByText('Add timestamp example', { exact: true });
        const people = page.getByTestId('commit-details-view').locator('.people-rows');
        const authorRow = people.locator('.person-info').filter({ hasText: '作者:' });
        const committerRow = people.locator('.person-info').filter({ hasText: '提交者:' });
        const author = authorRow.locator('time');
        const committer = committerRow.locator('time');
        const authorDateTime = '2024年6月15日 GMT+8 15:08:09';
        const committerDateTime = '2024年6月15日 GMT+8 15:08:42';
        const authorAbsolute = authorRow.locator('time + bdi');
        const committerAbsolute = committerRow.locator('time + bdi');
        const authorTimestampsWrap = () =>
            authorRow.locator('.time-row').evaluate((row) => {
                const age = row.querySelector('time');
                const absolute = row.querySelector('bdi');
                if (!age || !absolute) {
                    return undefined;
                }
                return absolute.getBoundingClientRect().top >= age.getBoundingClientRect().bottom;
            });

        await recordGifFlow(
            page,
            async (capture) => {
                await expect(commit).toBeVisible();
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'commit-details-timestamps-log.png') });
                await capture();
                await commit.click();
                await expect(author).toHaveText('7天前');
                await expect(committer).toHaveText('6天前');
                expect(Date.parse((await author.getAttribute('datetime')) ?? '')).toBe(Date.parse(authorTime));
                expect(Date.parse((await committer.getAttribute('datetime')) ?? '')).toBe(Date.parse(commitTime));
                await expect(authorAbsolute).toHaveText(`(${authorDateTime})`);
                await expect(committerAbsolute).toHaveText(`(${committerDateTime})`);
                await expect.poll(authorTimestampsWrap).toBe(false);
                await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-dark-soft');
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'commit-details-timestamps-dark.png') });
                await capture();

                await page.evaluate(async () => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
                });
                await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
                await page.setViewportSize({ width: 560, height: 680 });
                await expect(author).toBeInViewport({ ratio: 1 });
                await expect(committer).toBeInViewport({ ratio: 1 });
                await expect(authorAbsolute).toBeInViewport({ ratio: 1 });
                await expect(committerAbsolute).toBeInViewport({ ratio: 1 });
                await expect.poll(authorTimestampsWrap).toBe(true);
                expect(await people.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'commit-details-timestamps-light.png') });

                await page.setViewportSize({ width: 1280, height: 720 });
                await expect.poll(authorTimestampsWrap).toBe(false);
            },
            { outputPath: path.join(ARTIFACT_DIR, 'commit-details-timestamps.gif') },
        );
        expect(pageErrors).toEqual([]);
    });
});

test.describe('Standalone Web Log and Commit Details', () => {
    test('reflows Changed Files as the Details pane narrows and widens', async ({ page, server, testRepo }) => {
        const description = 'Responsive commit details';
        for (let index = 0; index < 40; index++) {
            testRepo.writeFile(`src/file-${index}.ts`, 'export const value = 1;\n');
        }
        testRepo.describe(description);

        const pageErrors: string[] = [];
        page.on('pageerror', (error) => {
            if (!error.message.includes('agentapi binary not found')) {
                pageErrors.push(error.message);
            }
        });
        await page.setViewportSize({ width: 1600, height: 720 });
        await page.goto(server.serverUrl);
        await waitForScmReady(page);
        await page.getByTestId('log-content').getByText(description, { exact: true }).click();

        const details = page.getByTestId('commit-details-view');
        const metadata = details.locator('.top-section');
        const editor = details.locator('.editor-section');
        const textarea = editor.locator('textarea');
        const bodyRuler = editor.locator('.body-ruler');
        const files = details.locator('.files-section');
        const fileList = files.locator('.files-list');
        await expect(files.locator('.file-row')).toHaveCount(40);

        const sections = async () => {
            const [metadataBox, editorBox, filesBox] = await Promise.all([
                metadata.boundingBox(),
                editor.boundingBox(),
                files.boundingBox(),
            ]);
            if (!metadataBox || !editorBox || !filesBox) {
                throw new Error('Commit Details sections are missing');
            }
            return {
                sideBySide: filesBox.x > editorBox.x + editorBox.width && filesBox.y === metadataBox.y,
                stacked: filesBox.x === editorBox.x && filesBox.y >= editorBox.y + editorBox.height,
            };
        };

        /** The body ruler stays inside the editor's visible width while the draft is empty. */
        const rulerFits = async () => {
            const [rulerBox, textareaBox] = await Promise.all([bodyRuler.boundingBox(), textarea.boundingBox()]);
            if (!rulerBox || !textareaBox) {
                throw new Error('Commit Details body ruler is missing');
            }
            return rulerBox.x + rulerBox.width <= textareaBox.x + textareaBox.width - 12;
        };

        await expect.poll(sections).toEqual({ sideBySide: true, stacked: false });
        await expect.poll(rulerFits).toBe(true);
        const editorTop = await editor.evaluate((element) => element.getBoundingClientRect().top);
        await fileList.hover();
        await page.mouse.wheel(0, 300);
        await expect.poll(() => fileList.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
        expect(await editor.evaluate((element) => element.getBoundingClientRect().top)).toBe(editorTop);
        await textarea.fill('Unsaved draft');

        await page.setViewportSize({ width: 1400, height: 720 });
        await expect.poll(sections).toEqual({ sideBySide: true, stacked: false });
        await expect.poll(rulerFits).toBe(true);

        await page.setViewportSize({ width: 1050, height: 720 });
        await expect.poll(sections).toEqual({ sideBySide: false, stacked: true });
        await expect(textarea).toHaveValue('Unsaved draft');
        await expect(textarea).toBeFocused();

        await page.setViewportSize({ width: 1600, height: 720 });
        await expect.poll(sections).toEqual({ sideBySide: true, stacked: false });
        await expect.poll(rulerFits).toBe(true);
        await expect(textarea).toHaveValue('Unsaved draft');
        await expect(textarea).toBeFocused();
        expect(pageErrors).toEqual([]);
    });

    test('limits Commit Details tabs by recent use and keeps unsaved drafts', async ({ page, server, testRepo }) => {
        const changeIds = new Map<string, string>();
        for (const description of ['First change', 'Second change', 'Third change']) {
            testRepo.writeFile('example.txt', `${description}\n`);
            testRepo.describe(description);
            changeIds.set(description, testRepo.getChangeId('@'));
            testRepo.new();
        }
        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const detailsTabs = page.getByRole('tab').filter({ has: page.locator('.codicon-git-commit') });
        const detailsTab = (description: string) =>
            detailsTabs.and(page.locator(`[title="Commit ${changeIds.get(description)}"]`));
        const textarea = page.getByTestId('commit-details-view').locator('.commit-textarea');
        const openDetails = async (description: string) => {
            await page.getByTestId('log-content').getByText(description, { exact: true }).click();
            await expect(textarea).toHaveValue(description);
        };
        const setLimit = async (value: string, previous: string) => {
            await page.getByTestId('scm-settings-button').click();
            await page.getByTestId('settings-search-input').fill('maxOpenDetails');
            const input = page.getByTestId('setting-control-commit.maxOpenDetails');
            await expect(input).toHaveValue(previous);
            if (previous === '10') {
                await input.fill('0');
                await input.press('Tab');
                await expect(input).toHaveValue('10');
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'commit-details-tab-limit-setting.png') });
            }
            await input.fill(value);
            await input.press('Tab');
            await expect(input).toHaveValue(value);
            await page.keyboard.press('Escape');
        };

        await recordGifFlow(
            page,
            async (capture) => {
                await setLimit('2', '10');
                await openDetails('First change');
                await detailsTab('First change').dblclick();
                await openDetails('Second change');
                await detailsTab('Second change').dblclick();
                await detailsTab('First change').click();
                await expect(textarea).toHaveValue('First change');
                await capture();

                await openDetails('Third change');
                await expect(detailsTabs).toHaveCount(2);
                await expect(detailsTab('First change')).toBeVisible();
                await expect(detailsTab('Second change')).toHaveCount(0);
                await expect(detailsTab('Third change')).toHaveAttribute('aria-selected', 'true');
                await capture();

                await detailsTab('First change').click();
                await textarea.fill('First change draft');
                await expect(detailsTab('First change')).toHaveClass(/dirty/);
                await detailsTab('Third change').click();
                await setLimit('1', '2');
                await expect(detailsTabs).toHaveCount(2);
                await detailsTab('First change').click();
                await expect(textarea).toHaveValue('First change draft');
                await expect(detailsTabs).toHaveCount(1);
                await expect(detailsTab('Third change')).toHaveCount(0);
                await capture();
                await page.screenshot({ path: path.join(ARTIFACT_DIR, 'commit-details-tab-limit-draft.png') });
            },
            { outputPath: path.join(ARTIFACT_DIR, 'commit-details-tab-limit.gif') },
        );
    });

    test('should display log graph, select commit, open commit details, and click file diff', async ({
        page,
        server,
        testRepo,
    }) => {
        // Set up commits with descriptions and files
        testRepo.writeFile('file1.txt', 'commit 1 contents\n');
        testRepo.describe('feat: initial commit');
        testRepo.new();

        testRepo.writeFile('file2.txt', 'commit 2 original\n');
        testRepo.describe('feat: add second file');
        testRepo.new();

        testRepo.writeFile('file2.txt', 'commit 2 updated\n');
        testRepo.describe('fix: update second file');
        testRepo.writeFile('file3.txt', 'working copy uncommitted\n');

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        // 1. Verify Log Pane is visible below SCM pane
        const logPane = page.locator('[data-testid="log-pane"]');
        await expect(logPane).toBeVisible({ timeout: 10000 });

        // 2. Verify graph nodes and descriptions are rendered in JJ Log
        const logContent = page.locator('[data-testid="log-content"]');
        await expect(logContent).toBeVisible();

        // Wait for commit rows to render
        const commitRows = logContent.locator('.commit-row');
        await expect(commitRows.first()).toBeVisible({ timeout: 10000 });
        await expect(commitRows).toHaveCount(4);

        // Verify descriptions in log graph
        await expect(logContent.getByText('feat: add second file')).toBeVisible();
        await expect(logContent.getByText('feat: initial commit')).toBeVisible();

        // 3. Click the description of the second commit ('feat: add second file')
        const targetRow = logContent.locator('.commit-row').filter({ hasText: 'feat: add second file' });
        await targetRow.locator('.commit-desc').click();

        // 4. Verify Commit Details pane is mounted in main editor view
        const detailsView = page.locator('[data-testid="commit-details-view"]');
        await expect(detailsView).toBeVisible({ timeout: 5000 });

        // Verify commit details header & description
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: add second file');

        // Verify author metadata is rendered
        await expect(detailsView.locator('.people-rows')).toBeVisible();

        // Verify changed files list contains 'file2.txt'
        const fileRow = detailsView.locator('.file-row').filter({ hasText: 'file2.txt' });
        await expect(fileRow).toBeVisible();

        // Verify consistent typography and foreground colors between SCM, Log, and Commit Details
        const scmItem = page.locator('[data-testid="scm-resource-item"]').first();
        await expect(scmItem).toBeVisible();
        const scmFontSize = await scmItem.evaluate((el) => window.getComputedStyle(el).fontSize);
        const logDesc = targetRow.locator('.commit-desc');
        const logFontSize = await logDesc.evaluate((el) => window.getComputedStyle(el).fontSize);
        expect(scmFontSize).toBe('13px');
        expect(logFontSize).toBe('13px');

        const scmFileName = scmItem.locator('.file-name');
        const scmColor = await scmFileName.evaluate((el) => window.getComputedStyle(el).color);
        const logColor = await logDesc.evaluate((el) => window.getComputedStyle(el).color);
        const detailsFileName = fileRow.locator('.file-name');
        const detailsColor = await detailsFileName.evaluate((el) => window.getComputedStyle(el).color);
        expect(scmColor).toBe(detailsColor);
        expect(logColor).toBe(detailsColor);

        // Verify description foreground has muted contrast in Commit Details
        const authorLabel = detailsView.locator('.people-rows .label').first();
        const labelColor = await authorLabel.evaluate((el) => window.getComputedStyle(el).color);
        expect(labelColor).not.toBe(detailsColor);

        // 5. Click the changed file in Commit Details to open its diff
        const detailsTab = page.locator('[data-testid="tab-bar-container"] .tab.active');
        const detailsTabId = await detailsTab.getAttribute('data-testid');
        if (!detailsTabId) {
            throw new Error('Details tab is missing its test ID');
        }
        await expect(detailsTab).toHaveClass(/preview/);
        await fileRow.click();

        // Verify Pierre Diff Viewer opens
        const diffViewer = page.locator('[data-testid="pierre-diff-viewer"]');
        await expect(diffViewer).toBeVisible({ timeout: 5000 });
        const activeTab = page.locator('[data-testid="tab-bar-container"] .tab.active');
        await expect(activeTab).toContainText('file2.txt');

        // Verify diff content contains the file content
        const diffContainer = diffViewer.locator('[data-testid="diff-content-container"]');
        await expect(diffContainer).toBeVisible();
        await expect(diffContainer.getByText('commit 2 original')).toBeVisible({ timeout: 5000 });

        // Opening a diff pins the originating details tab so it can be revisited.
        const keptDetailsTab = page.getByTestId(detailsTabId);
        await expect(keptDetailsTab).toBeVisible();
        await expect(keptDetailsTab).not.toHaveClass(/preview/);
        await keptDetailsTab.click();
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: add second file');
        await expect(fileRow).toBeVisible();
    });

    test('should replace the contents of the preview details tab when another commit is clicked', async ({
        page,
        server,
        testRepo,
    }) => {
        testRepo.writeFile('first.txt', 'first\n');
        testRepo.describe('feat: first commit');
        testRepo.new();
        testRepo.writeFile('second.txt', 'second\n');
        testRepo.describe('feat: second commit');
        testRepo.new();

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const logContent = page.locator('[data-testid="log-content"]');
        const detailsView = page.locator('[data-testid="commit-details-view"]');
        const tabs = page.locator('[data-testid="tab-bar-container"] .tab');

        await logContent
            .locator('.commit-row')
            .filter({ hasText: 'feat: first commit' })
            .locator('.commit-desc')
            .click();
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: first commit', { timeout: 10000 });
        await expect(detailsView.locator('.file-row').filter({ hasText: 'first.txt' })).toBeVisible();
        await expect(tabs).toHaveCount(1);
        const firstTabTitle = await tabs.first().innerText();

        // Clicking another commit reuses the preview tab. The tab title and
        // the rendered details must both move to the new commit.
        await logContent
            .locator('.commit-row')
            .filter({ hasText: 'feat: second commit' })
            .locator('.commit-desc')
            .click();
        await expect(tabs).toHaveCount(1);
        await expect(tabs.first()).not.toHaveText(firstTabTitle);
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: second commit', { timeout: 10000 });
        await expect(detailsView.locator('.file-row').filter({ hasText: 'second.txt' })).toBeVisible();
        await expect(detailsView.locator('.file-row').filter({ hasText: 'first.txt' })).toHaveCount(0);
    });

    test('should keep an edited description draft in its own tab when another commit is opened', async ({
        page,
        server,
        testRepo,
    }) => {
        testRepo.writeFile('first.txt', 'first\n');
        testRepo.describe('feat: first commit');
        testRepo.new();
        testRepo.writeFile('second.txt', 'second\n');
        testRepo.describe('feat: second commit');
        testRepo.new();

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const logContent = page.locator('[data-testid="log-content"]');
        const textarea = page.locator('[data-testid="commit-details-view"] .commit-textarea');
        const tabs = page.locator('[data-testid="tab-bar-container"] .tab');

        await logContent
            .locator('.commit-row')
            .filter({ hasText: 'feat: first commit' })
            .locator('.commit-desc')
            .click();
        await expect(textarea).toHaveValue('feat: first commit', { timeout: 10000 });
        await expect(tabs.first()).toHaveClass(/preview/);

        // Editing the description marks the tab dirty and pins it.
        await textarea.fill('feat: first commit (draft)');
        await expect(tabs.first()).toHaveClass(/dirty/);
        await expect(tabs.first()).not.toHaveClass(/preview/);

        // The next commit therefore opens in a second tab instead of
        // replacing the one holding the draft.
        await logContent
            .locator('.commit-row')
            .filter({ hasText: 'feat: second commit' })
            .locator('.commit-desc')
            .click();
        await expect(tabs).toHaveCount(2);
        await expect(textarea).toHaveValue('feat: second commit', { timeout: 10000 });

        // Switching back shows the draft, not a reloaded description.
        await tabs.first().click();
        await expect(textarea).toHaveValue('feat: first commit (draft)');
    });

    test('should render colorful graph lanes and allow vertical scrolling for long log history', async ({
        page,
        server,
        testRepo,
    }) => {
        // Create 20 revisions to ensure the log history overflows the viewport
        for (let i = 1; i <= 20; i++) {
            testRepo.writeFile('log-scroll-test.txt', `revision ${i} line\n`);
            testRepo.describe(`feat: commit number ${i} for scrolling`);
            if (i < 20) {
                testRepo.new();
            }
        }

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const logPane = page.locator('[data-testid="log-pane"]');
        await expect(logPane).toBeVisible({ timeout: 10000 });

        const logContent = page.locator('[data-testid="log-content"]');
        await expect(logContent).toBeVisible();

        const scrollContainer = logContent.locator('.scroll-container');
        await expect(scrollContainer).toBeVisible();

        // Verify commit rows are rendered
        const commitRows = logContent.locator('.commit-row');
        await expect(commitRows.first()).toBeVisible({ timeout: 10000 });
        const rowCount = await commitRows.count();
        expect(rowCount).toBeGreaterThanOrEqual(20);

        // Verify graph circles are colored with CSS lane variables
        const graphCircles = logContent.locator('.graph-svg [data-commit-id] circle');
        await expect(graphCircles.first()).toBeVisible();
        const circleCount = await graphCircles.count();
        expect(circleCount).toBeGreaterThan(0);

        // Verify circles use lane color variable (e.g. var(--jj-lane-0))
        const hasLaneColor = await graphCircles.evaluateAll((circles) =>
            circles.some((el) => {
                const fill = el.getAttribute('fill') || '';
                const stroke = el.getAttribute('stroke') || '';
                return fill.includes('--jj-lane-') || stroke.includes('--jj-lane-');
            }),
        );
        expect(hasLaneColor).toBe(true);

        // Verify scrollability: scrollHeight exceeds clientHeight
        const isScrollable = await scrollContainer.evaluate((el) => el.scrollHeight > el.clientHeight);
        expect(isScrollable).toBe(true);

        // Scroll down
        await scrollContainer.evaluate((el) => {
            el.scrollTop = 300;
        });

        // Verify scrollTop changed
        const scrollTop = await scrollContainer.evaluate((el) => el.scrollTop);
        expect(scrollTop).toBeGreaterThan(0);
    });

    test('renders root() cleanly, does not open Commit Details for root, and hides diff/duplicate menu items', async ({
        page,
        server,
        testRepo,
    }) => {
        const pageErrors: Error[] = [];
        page.on('pageerror', (err) => {
            if (err.message.includes('agentapi failed') || err.message.includes('agentapi binary not found')) {
                return;
            }
            pageErrors.push(err);
        });

        testRepo.config('revsets.log', 'all()');
        testRepo.writeFile('app.txt', 'hello\n');
        testRepo.describe('feat: normal commit');
        testRepo.new();

        await page.goto(server.serverUrl);
        await waitForScmReady(page);

        const logContent = page.locator('[data-testid="log-content"]');
        const rootRow = logContent.locator(`.commit-row[data-change-id="${ROOT_ID}"]`);
        await expect(rootRow).toBeVisible({ timeout: 10000 });

        // Root commit displays `root()` rather than `(empty) (no description)`
        const rootDesc = rootRow.locator('.commit-desc');
        await expect(rootDesc).toHaveText('root()');
        await expect(rootRow).not.toContainText('(empty)');
        await expect(rootRow).not.toContainText('(no description)');

        // Graph node renders a solid diamond <polygon> filled with lane color
        const rootPolygon = logContent.locator(
            `.graph-svg g[data-commit-id="0000000000000000000000000000000000000000"] polygon`,
        );
        await expect(rootPolygon).toBeVisible();
        await expect(rootPolygon).toHaveAttribute('fill', /--jj-lane-/);

        // Clicking root commit does not open Commit Details
        const detailsView = page.locator('[data-testid="commit-details-view"]');
        const tabs = page.locator('[data-testid="tab-bar-container"] .tab');
        await rootRow.click();
        await expect(rootRow).toHaveAttribute('aria-selected', 'true');
        await expect(detailsView).toHaveCount(0);
        await expect(tabs).toHaveCount(0);

        const normalRow = logContent.locator('.commit-row').filter({ hasText: 'feat: normal commit' });
        await expect(rootRow).not.toHaveAttribute('data-draggable', 'true');
        await expect(normalRow).toHaveAttribute('data-draggable', 'true');

        // Attempting to drag root() does not activate drag preview
        const rootBox = await rootRow.boundingBox();
        const normalBox = await normalRow.boundingBox();
        expect(rootBox).not.toBeNull();
        expect(normalBox).not.toBeNull();
        if (rootBox && normalBox) {
            await page.mouse.move(rootBox.x + rootBox.width / 2, rootBox.y + rootBox.height / 2);
            await page.mouse.down();
            await page.mouse.move(normalBox.x + normalBox.width / 2, normalBox.y + normalBox.height / 2, { steps: 5 });
            await expect(page.locator('.drag-preview-overlay')).toHaveCount(0);
            await page.mouse.up();
        }

        // Open Commit Details on a normal commit, then click root() — existing details remain intact
        await normalRow.locator('.commit-desc').click();
        await expect(detailsView).toBeVisible({ timeout: 10000 });
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: normal commit');
        await expect(tabs).toHaveCount(1);

        await rootRow.click();
        await expect(rootRow).toHaveAttribute('aria-selected', 'true');
        await expect(tabs).toHaveCount(1);
        await expect(detailsView.locator('.commit-textarea')).toHaveValue('feat: normal commit');

        // Right-clicking root commit hides Show Multi-File Diff and Duplicate while keeping New Child
        await rootRow.click({ button: 'right' });
        const contextMenu = page.locator('[data-testid="context-menu"]');
        await expect(contextMenu).toBeVisible();
        await expect(page.locator('[data-testid="menu-item-jj-view.showMultiFileDiff"]')).toHaveCount(0);
        await expect(page.locator('[data-testid="menu-item-jj-view.duplicate"]')).toHaveCount(0);
        await expect(page.locator('[data-testid="menu-item-jj-view.graph.newChild"]')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(contextMenu).toHaveCount(0);

        // Capture dark & light theme screenshots of the log pane with root()
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'root-commit-log-dark.png') });
        await page.evaluate(async () => {
            await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', 'pierre-light');
        });
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'pierre-light');
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'root-commit-log-light.png') });

        expect(pageErrors).toEqual([]);
    });
});
