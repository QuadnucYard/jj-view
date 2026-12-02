/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CommandContext } from '../host/command-context';
import { showJjError } from '../host/ui-helpers';
import { t } from '../l10n';
import { resolveWorkspaceName, type WorkspaceNamePayload } from './workspace-utils';

export async function workspaceRefreshCommand(ctx: CommandContext, payload?: WorkspaceNamePayload): Promise<void> {
    let workspaceName: string | undefined;
    try {
        workspaceName = await resolveWorkspaceName(ctx, payload?.workspaceName);
        if (!workspaceName) {
            return;
        }
        const targetName = workspaceName;
        await ctx.host.ui.withProgress(t('Refreshing workspace "{0}"...', workspaceName), async () => {
            await ctx.repo.jj.workspaceRefresh(targetName);
            await ctx.repo.refresh({ reason: 'workspace refresh command' });
        });
    } catch (error: unknown) {
        const prefix = workspaceName ? `Failed to refresh workspace "${workspaceName}"` : 'Failed to resolve workspace';
        await showJjError(ctx.host.ui, error, prefix, ctx.repo.jj, ctx.log);
    }
}
