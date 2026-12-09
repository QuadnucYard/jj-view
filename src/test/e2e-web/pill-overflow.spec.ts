/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { expect, test, waitForScmReady } from './standalone-fixture';

test('folds low-priority references into an expandable +N chip', async ({ page, server, testRepo }) => {
    testRepo.writeFile('a.txt', 'a\n');
    testRepo.describe('many refs');
    for (const name of ['alpha', 'beta', 'gamma', 'delta', 'epsilon']) {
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
    await expect(row.getByText('epsilon', { exact: true })).toHaveCount(0);

    await more.click();
    await expect(row.getByText('epsilon', { exact: true })).toBeVisible();
    expect(await chipCount()).toBe(chipsBefore + hidden);
    const heightAfter = (await row.boundingBox())?.height ?? 0;
    expect(Math.round(heightAfter)).toBe(Math.round(heightBefore));

    await more.click();
    expect(await chipCount()).toBe(chipsBefore);
});
