/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import * as path from 'node:path';
import { ARTIFACT_DIR, expect, recordGifFlow, test, waitForScmReady, widenLogPane } from './standalone-fixture';

test('keeps the graph drop target visible while dragging a commit', async ({ page, server, testRepo }) => {
    testRepo.writeFile('source.txt', 'source');
    testRepo.describe('drag source');
    testRepo.new();
    testRepo.describe('drag target');

    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => {
        if (!error.message.includes('agentapi binary not found')) {
            pageErrors.push(error);
        }
    });
    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await widenLogPane(page);

    const source = page.getByRole('option', { name: /drag source/ }).getByText('drag source', { exact: true });
    const target = page.locator('.commit-row').filter({ hasText: 'drag target' });
    const preview = page.locator('.drag-preview-overlay');

    await recordGifFlow(
        page,
        async (capture) => {
            for (const { width, theme, narrow } of [
                { width: 1280, theme: 'pierre-dark-soft', narrow: false },
                { width: 450, theme: 'pierre-light', narrow: true },
            ]) {
                const height = 720;
                await page.setViewportSize({ width, height });
                if (narrow) {
                    await page.getByTestId('pill-log').click();
                }
                await page.evaluate(async (themeName) => {
                    await window.__JJ_VIEW_ENV__?.config.update?.('appearance.theme', themeName);
                }, theme);
                await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

                await source.hover();
                const targetBounds = await target.boundingBox();
                if (!targetBounds) {
                    throw new Error('Missing graph drop target bounds');
                }
                await capture();
                await page.mouse.down();
                try {
                    await page.mouse.move(targetBounds.x + targetBounds.width - 20, targetBounds.y + 4, { steps: 8 });
                    await expect(target).toHaveCSS('outline-style', 'dashed');
                    await expect(preview).toBeVisible();
                    await expect(preview).toContainText('drag source');
                    await expect(async () => {
                        const bounds = await preview.boundingBox();
                        if (!bounds) {
                            throw new Error('Missing drag preview bounds');
                        }
                        expect(bounds.x).toBeGreaterThanOrEqual(0);
                        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
                        expect(bounds.y).toBeGreaterThanOrEqual(0);
                        expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
                        if (narrow) {
                            expect(bounds.y).toBeGreaterThan(targetBounds.y + targetBounds.height);
                        } else {
                            expect(bounds.y + bounds.height).toBeLessThan(targetBounds.y);
                        }
                    }).toPass();
                    await page.screenshot({ path: path.join(ARTIFACT_DIR, `graph-drag-preview-${theme}.png`) });
                    await capture();
                } finally {
                    await page.keyboard.press('Escape');
                    await page.mouse.up();
                }
                await expect(preview).toHaveCount(0);
            }
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-drag-preview.gif') },
    );

    expect(pageErrors).toEqual([]);
});

test('keeps bookmark and tag previews under the pointer', async ({ page, server, testRepo }) => {
    testRepo.writeFile('source.txt', 'source');
    testRepo.describe('ref source');
    testRepo.bookmark('drag-bookmark', '@');
    testRepo.tag('drag-tag', '@');
    testRepo.new();
    testRepo.describe('ref destination');

    await page.goto(server.serverUrl);
    await waitForScmReady(page);
    await widenLogPane(page);

    const source = page.getByRole('option', { name: /ref source/ });
    const target = page.getByRole('option', { name: /ref destination/ });
    const preview = page.locator('.drag-preview-overlay');
    const destination = await target.boundingBox();
    if (!destination) {
        throw new Error('Missing graph drop target bounds');
    }

    await recordGifFlow(
        page,
        async (capture) => {
            for (const name of ['drag-bookmark', 'drag-tag']) {
                await source.getByText(name, { exact: true }).hover();
                await capture();
                await page.mouse.down();
                try {
                    const x = Math.round(destination.x + destination.width / 2);
                    for (const inset of [8, 18]) {
                        const y = Math.round(destination.y + inset);
                        await page.mouse.move(x, y, { steps: 5 });
                        await expect(preview).toHaveText(name);
                        await expect(preview).toHaveCSS('left', `${x - 10}px`);
                        await expect(preview).toHaveCSS('top', `${y - 11}px`);
                        await capture();
                    }
                    await page.screenshot({ path: path.join(ARTIFACT_DIR, `graph-drag-preview-${name}.png`) });
                } finally {
                    await page.keyboard.press('Escape');
                    await page.mouse.up();
                }
                await expect(preview).toHaveCount(0);
            }
        },
        { outputPath: path.join(ARTIFACT_DIR, 'graph-ref-drag-preview.gif') },
    );
});
