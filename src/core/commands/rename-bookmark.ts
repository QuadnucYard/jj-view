/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CommandContext } from '../host/command-context';
import { showJjError } from '../host/ui-helpers';
import { t } from '../l10n';
import type { RefPillPayload } from './ref-pill-payload';

export async function renameBookmarkCommand(ctx: CommandContext, payload?: RefPillPayload): Promise<void> {
    const { kind, name, isRemote } = payload ?? {};
    if (kind !== 'bookmark' || !name || isRemote) {
        return;
    }

    try {
        const { jj } = ctx.repo;
        const bookmarks = await ctx.host.ui.withProgress(t('Fetching bookmarks...'), () => jj.getBookmarks());
        const localNames = new Set(bookmarks.filter((bookmark) => !bookmark.remote).map((bookmark) => bookmark.name));
        const value = await ctx.host.ui.showInputBox({
            prompt: `Rename bookmark "${name}"`,
            value: name,
            placeHolder: 'New bookmark name',
            validateInput: (value) => {
                const newName = value.trim();
                if (value === name || newName === name) {
                    return undefined;
                }
                if (!newName) {
                    return 'Enter a bookmark name.';
                }
                if (localNames.has(newName)) {
                    return 'A local bookmark with this name already exists.';
                }
                return undefined;
            },
        });
        const newName = value?.trim();
        if (!newName || value === name || newName === name) {
            return;
        }

        await ctx.host.ui.withProgress(t('Renaming bookmark "{0}"...', name), () => jj.renameBookmark(name, newName));
        await ctx.repo.refresh({ reason: 'after bookmark rename' });
        await ctx.host.commands.executeCommand('jj-view.refreshGraph');
    } catch (e: unknown) {
        await showJjError(ctx.host.ui, e, 'Failed to rename bookmark', ctx.repo.jj, ctx.log);
    }
}
