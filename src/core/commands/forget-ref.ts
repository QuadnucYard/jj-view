/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CommandContext } from '../host/command-context';
import { showJjError } from '../host/ui-helpers';
import { t } from '../l10n';
import type { RefPillPayload } from './ref-pill-payload';

export async function forgetRefCommand(ctx: CommandContext, payload?: RefPillPayload): Promise<void> {
    const { kind, name, isRemote } = payload ?? {};
    if (!kind || !name || isRemote) {
        return;
    }

    try {
        const { jj } = ctx.repo;
        await ctx.host.ui.withProgress(t('Forgetting {0} "{1}"...', kind, name), async () => {
            if (kind === 'bookmark') {
                await jj.forgetBookmark(name);
            } else {
                await jj.forgetTag(name);
            }
        });
        await ctx.repo.refresh({ reason: `after ${kind} forget` });
        await ctx.host.commands.executeCommand('jj-view.refreshGraph');
    } catch (e: unknown) {
        await showJjError(ctx.host.ui, e, `Failed to forget ${kind}`, ctx.repo.jj, ctx.log);
    }
}
