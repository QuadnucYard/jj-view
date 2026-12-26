/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'node:path';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady } from './standalone-fixture';

test('progressively reveals a long bookmark while resizing the log', async ({ page, server, testRepo }) => {
    const name = 'feature/JJV-142-responsive-badge-layout';
    testRepo.writeFile('a.txt', 'a\n');
    testRepo.describe('Preserve the description while the log grows and the bookmark expands');
    testRepo.bookmark(name, '@');
    testRepo.new();
    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const log = page.getByTestId('log-content');
    const badge = log.locator(`.bookmark-wrapper[data-ref-name="${name}"]`);
    const label = badge.locator('.pill-label');
    await expect(badge).toBeVisible();
    const handle = page.locator('[data-testid="split-pane"].horizontal > [data-testid="split-handle"]');
    const box = await handle.boundingBox();
    if (!box) {
        throw new Error('Missing log divider');
    }
    const y = box.y + box.height / 2;
    const labels = new Set<string>();
    let narrowLabel = '';
    await recordGifFlow(
        page,
        async (capture) => {
            await page.mouse.move(box.x + box.width / 2, y);
            await page.mouse.down();
            try {
                for (const x of [350, 390, 430, 470, 500, 530, 560, 600, 650]) {
                    await page.mouse.move(x, y, { steps: 3 });
                    await capture();
                    await expect(label).toContainText('JJV-142');
                    labels.add(await label.innerText());
                    expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
                    if (x === 430) {
                        narrowLabel = await label.innerText();
                        expect(narrowLabel).toContain('…');
                        await log.screenshot({ path: path.join(ARTIFACT_DIR, 'pill-resize-dark.png') });
                    }
                }
                await expect(label).toHaveText(name);
                await page.mouse.move(430, y, { steps: 6 });
                await expect(label).toHaveText(narrowLabel);
                await capture();
            } finally {
                await page.mouse.up();
            }
        },
        { outputPath: path.join(ARTIFACT_DIR, 'pill-resize.gif'), scale: 1280 },
    );
    expect(labels.size).toBeGreaterThanOrEqual(5);

    await page.keyboard.press('Control+Shift+P');
    const input = page.getByTestId('quick-input-text-input');
    await input.fill('Color Theme');
    await page.getByTestId('quick-pick-item-workbench.action.selectTheme').click();
    await input.fill('github-light');
    await page.getByTestId('quick-pick-item-github-light').click();
    await expect(page.locator('body')).toHaveClass(/\bvscode-light\b/);
    await expect(label).toHaveText(narrowLabel);
    await log.screenshot({ path: path.join(ARTIFACT_DIR, 'pill-resize-light.png') });
});

test('folds low-priority references into an expandable +N chip', async ({ page, server, testRepo }) => {
    testRepo.writeFile('a.txt', 'a\n');
    testRepo.describe('many refs');
    for (const name of [
        'alpha',
        'beta',
        'gamma',
        'delta',
        'epsilon',
        'zeta',
        'eta',
        'theta',
        'iota',
        'kappa',
        'lambda',
        'mu',
    ]) {
        testRepo.bookmark(name, '@');
    }
    testRepo.tag('release-1.0', '@');

    await page.goto(server.serverUrl);
    await waitForScmReady(page);

    const log = page.getByTestId('log-content');
    const row = log.locator('.commit-row').filter({ hasText: 'many refs' });
    const chipCount = () => row.locator('.pills-group .bookmark-wrapper, .pills-group .tag-wrapper').count();

    const more = row.getByTestId('pill-overflow');
    await expect(more).toBeVisible();
    const hidden = Number((await more.textContent())?.replace('+', ''));
    expect(hidden).toBeGreaterThan(0);

    const chipsBefore = await chipCount();
    const heightBefore = (await row.boundingBox())?.height ?? 0;
    // Degrading to icon-only keeps the kind and its interaction target; a lone
    // `+1` must never replace a single reference.
    await expect(log.getByText('+1', { exact: true })).toHaveCount(0);
    await expect(row.locator('.bookmark-wrapper .codicon').first()).toBeVisible();
    const hiddenNames = ((await more.getAttribute('data-hidden-refs')) ?? '').split('\n').filter(Boolean);
    expect(hiddenNames).toHaveLength(hidden);
    const hiddenName = hiddenNames[0];
    await expect(row.getByText(hiddenName, { exact: true })).toHaveCount(0);

    await more.click();
    await expect(row.getByText(hiddenName, { exact: true })).toBeVisible();
    expect(await chipCount()).toBe(chipsBefore + hidden);
    const heightAfter = (await row.boundingBox())?.height ?? 0;
    expect(Math.round(heightAfter)).toBe(Math.round(heightBefore));

    await more.click();
    expect(await chipCount()).toBe(chipsBefore);
});
