/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import * as path from 'node:path';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady, widenLogPane } from './standalone-fixture';

test('describes a graph revision and persists hover-action visibility', async ({ page, server, testRepo }) => {
    testRepo.writeFile('feature.txt', 'feature content\n');
    testRepo.describe('feature to describe with enough text for the actions row');
    const changeId = testRepo.getChangeId('@');
    testRepo.new();
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    // Full action buttons need the wide layout; narrow panes keep one entry point.
    await widenLogPane(page);
    const row = page.locator(`.commit-row[data-change-id="${changeId}"]`);
    await expect(row).toBeVisible();
    await recordGifFlow(
        page,
        async (capture) => {
            let frame = 0;
            const captureFrame = async () => {
                await capture();
                await page.screenshot({ path: path.join(ARTIFACT_DIR, `local-features-frame-${frame++}.png`) });
            };
            await row.hover();
            const describeButton = row.getByRole('button', { name: 'Describe', exact: true });
            await expect(describeButton).toBeVisible();
            await expect(row.getByRole('button', { name: 'Edit Commit', exact: true })).toHaveCount(1);
            await captureFrame();
            await describeButton.click();
            const input = page.getByTestId('quick-input-text-input');
            await expect(input).toHaveValue('feature to describe with enough text for the actions row');
            await input.fill('updated feature description');
            await captureFrame();
            await input.press('Enter');
            await expect.poll(() => testRepo.getDescription(changeId)).toBe('updated feature description');
            await expect(row).toContainText('updated feature description');
            await row.hover();
            await describeButton.click({ button: 'right' });
            await page.getByTestId('menu-item-jj-view.hideCommitAction.describe').click();
            await expect(describeButton).toHaveCount(0);
            await captureFrame();
            await page.reload();
            await expect(row).toBeVisible();
            await row.hover();
            await expect(describeButton).toHaveCount(0);
            await row.click({ button: 'right' });
            await expect(page.getByTestId('menu-item-jj-view.abandonDescendants')).toBeVisible();
            await expect(page.getByTestId('menu-item-jj-view.graph.squashDescendants')).toBeVisible();
            await page.keyboard.press('Escape');
            await page.screenshot({ path: path.join(ARTIFACT_DIR, 'local-features.png') });
        },
        { outputPath: path.join(ARTIFACT_DIR, 'local-features.gif') },
    );
});

test('opens the combined description editor before squashing descendants', async ({ page, server, testRepo }) => {
    testRepo.describe('parent summary');
    const parent = testRepo.getChangeId('@');
    testRepo.new([], 'child summary');
    testRepo.writeFile('child.txt', 'child content');
    const child = testRepo.getChangeId('@');

    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await page.locator(`.commit-row[data-change-id="${parent}"]`).click({ button: 'right' });
    await page.getByTestId('menu-item-jj-view.graph.squashDescendants').click();
    await page.getByTestId('notification-action-Squash').click();

    const editor = page.getByRole('tab', { name: /SQUASH_MSG/ });
    await expect(editor).toBeVisible();
    const content = page.getByTestId('file-content-container').locator('diffs-container');
    await expect(content).toContainText('parent summary');
    await expect(content).toContainText('child summary');
    expect(testRepo.getDescription(parent)).toBe('parent summary');

    await content.getByText('child summary', { exact: true }).click();
    const textbox = content.getByRole('textbox');
    await textbox.press('End');
    await textbox.pressSequentially(' updated', { delay: 50 });
    await expect(content).toContainText('child summary updated');

    await page.getByTestId('editor-title-action-jj-view.completeSquashRevision').click();
    await expect.poll(() => testRepo.getDescription(parent)).toBe('parent summary\n\nchild summary updated');
    expect(testRepo.getLog('all()', 'change_id')).not.toContain(child);
    expect(testRepo.getFileContent(parent, 'child.txt')).toBe('child content');
    await expect(editor).toHaveCount(0);
});

test('keeps actions hidden after a plain click until hovered', async ({ page, server, testRepo }) => {
    testRepo.writeFile('a.txt', 'a\n');
    testRepo.describe('click actions');
    const changeId = testRepo.getChangeId('@');
    testRepo.new();
    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const row = page.locator(`.commit-row[data-change-id="${changeId}"]`);
    await expect(row).toBeVisible();
    const describeButton = row.getByRole('button', { name: 'Describe', exact: true });

    await row.click();
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await page.mouse.move(4, 4);
    await expect(describeButton).toBeHidden();

    await row.hover();
    await expect(describeButton).toBeVisible();
    // No references on this row, so every action button fits.
    await expect(row.getByRole('button', { name: 'Edit Commit', exact: true })).toBeVisible();
    await page.mouse.move(4, 4);
    await expect(describeButton).toBeHidden();
    await expect(row).toHaveAttribute('aria-selected', 'true');
});

test('never shows actions under a pointer that is already there', async ({ page, server, testRepo }) => {
    testRepo.writeFile('a.txt', 'a\n');
    testRepo.describe('guard against accidental actions');
    const changeId = testRepo.getChangeId('@');
    testRepo.new();
    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const row = page.locator(`.commit-row[data-change-id="${changeId}"]`);
    await expect(row).toBeVisible();
    const describeButton = row.getByRole('button', { name: 'Describe', exact: true });

    // Learn where the actions would show up, then hide them again.
    await row.hover();
    await expect(describeButton).toBeVisible();
    const target = await describeButton.boundingBox();
    if (!target) {
        throw new Error('Missing action button bounds');
    }
    await page.mouse.move(4, 4);
    await expect(describeButton).toBeHidden();

    // The pointer arrives first and stays still: the actions stay hidden.
    const x = target.x + target.width / 2;
    const y = target.y + target.height / 2;
    await page.mouse.move(x, y);
    await page.waitForTimeout(400);
    await expect(describeButton).toBeHidden();

    // Moving off the area lets them appear; moving back onto them works.
    await row.hover({ position: { x: 60, y: 10 } });
    await expect(describeButton).toBeVisible();
    await page.mouse.move(x, y);
    await describeButton.click();
    await expect(page.getByTestId('quick-input-text-input')).toHaveValue('guard against accidental actions');
});

test('compact actions list the row actions without moving the layout', async ({ page, server, testRepo }) => {
    testRepo.writeFile('a.txt', 'a\n');
    // A short subject leaves more space for badges, forcing the row actions to fold.
    testRepo.describe('compact');
    for (const name of [
        'feature/compact-actions-check',
        'refactor/another-long-name',
        'release/candidate-branch',
        'hotfix/widen-the-actions-region',
        'experiment/second-idea',
        'feature/fill-the-row-with-references',
        'chore/longer-name-for-the-test',
        'bugfix/one-more-reference',
        'docs/another-reference',
        'test/final-reference',
    ]) {
        testRepo.bookmark(name, '@');
    }
    const changeId = testRepo.getChangeId('@');
    testRepo.new();
    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const row = page.locator(`.commit-row[data-change-id="${changeId}"]`);
    await expect(row).toBeVisible();
    const more = row.getByRole('button', { name: 'More Actions' });
    await expect(more).toBeHidden();

    const before = await row.evaluate((el) => ({
        chips: el.querySelector('.pills-group')?.textContent ?? '',
        rowWidth: (el.querySelector('.desc-row') as HTMLElement | null)?.clientWidth,
        subjectWidth: (el.querySelector('.commit-desc') as HTMLElement | null)?.clientWidth,
    }));

    await row.hover();
    await expect(more).toBeVisible();
    await more.click();
    const menu = row.getByRole('menu');
    await expect(menu).toBeVisible();
    // Only folded row actions: never the whole commit context menu.
    const menuNames = (await menu.getByRole('menuitem').allTextContents()).map((name) => name.trim());
    const shownNames = (
        await row
            .locator('.commit-row-actions > button.icon-button:not(.actions-more)')
            .evaluateAll((elements) => elements.map((element) => element.getAttribute('title') ?? ''))
    ).map((name) => name.trim());
    const known = ['Describe', 'New Child', 'Edit Commit', 'Squash', 'Abandon'];
    expect(menuNames.length).toBeGreaterThan(0);
    // Leading buttons stay, the tail folds away: the same order, split once.
    const order = [...shownNames, ...menuNames].map((name) => known.indexOf(name));
    expect(order.every((index) => index >= 0)).toBe(true);
    for (let index = 1; index < order.length; index += 1) {
        expect(order[index]).toBeGreaterThan(order[index - 1]);
    }
    await expect(page.getByTestId('menu-item-jj-view.graph.squashDescendants')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);

    const after = await row.evaluate((el) => ({
        chips: el.querySelector('.pills-group')?.textContent ?? '',
        rowWidth: (el.querySelector('.desc-row') as HTMLElement | null)?.clientWidth,
        subjectWidth: (el.querySelector('.commit-desc') as HTMLElement | null)?.clientWidth,
    }));
    expect(after).toEqual(before);
});

test('double-clicking graph items keeps details tabs open', async ({ page, server, testRepo }) => {
    testRepo.writeFile('first.txt', 'first content\n');
    testRepo.describe('first graph item');
    const firstId = testRepo.getChangeId('@');
    testRepo.new();
    testRepo.writeFile('second.txt', 'second content\n');
    testRepo.describe('second graph item');
    const secondId = testRepo.getChangeId('@');
    testRepo.new();
    testRepo.writeFile('third.txt', 'third content\n');
    testRepo.describe('third graph item');
    const thirdId = testRepo.getChangeId('@');
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    const firstRow = page.locator(`.commit-row[data-change-id="${firstId}"]`);
    const secondRow = page.locator(`.commit-row[data-change-id="${secondId}"]`);
    const thirdRow = page.locator(`.commit-row[data-change-id="${thirdId}"]`);
    const tabs = page.locator('[data-testid="tab-bar-container"] .tab');
    const firstTab = tabs.filter({ hasText: `Commit ${firstId.slice(0, 8)}` });
    const secondTab = tabs.filter({ hasText: `Commit ${secondId.slice(0, 8)}` });
    const thirdTab = tabs.filter({ hasText: `Commit ${thirdId.slice(0, 8)}` });
    await recordGifFlow(
        page,
        async (capture) => {
            await firstRow.getByText('first graph item', { exact: true }).click();
            await expect(firstTab).toHaveClass(/preview/);
            await capture();
            await firstRow.getByText('first graph item', { exact: true }).dblclick();
            await expect(firstTab).not.toHaveClass(/preview/);
            await expect(firstRow).toHaveAttribute('aria-selected', 'true');
            await expect(firstTab).toHaveCount(1);
            await capture();
            await secondRow.getByText('second graph item', { exact: true }).click();
            await expect(secondTab).toHaveClass(/preview/);
            await expect(firstTab).toBeVisible();
            await thirdRow.getByText('third graph item', { exact: true }).click();
            await expect(thirdTab).toHaveClass(/preview/);
            await expect(secondTab).toHaveCount(0);
            await expect(firstTab).toBeVisible();
            await thirdRow.getByText('third graph item', { exact: true }).dblclick();
            await expect(thirdTab).not.toHaveClass(/preview/);
            await expect(tabs).toHaveCount(2);
            await capture();
            await page.screenshot({ path: path.join(ARTIFACT_DIR, 'graph-keep-open.png') });
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-keep-open.gif') },
    );
});
