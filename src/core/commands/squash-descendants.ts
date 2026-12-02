/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CommandContext } from '../host/command-context';
import { showJjError } from '../host/ui-helpers';
import { t } from '../l10n';
import type { AbandonPayload } from './abandon';
import { openSquashDescriptionEditor } from './squash-revision';

export async function squashDescendantsCommand(ctx: CommandContext, payload?: AbandonPayload): Promise<void> {
    if ((payload?.revisions?.length ?? 0) > 1) {
        await ctx.host.ui.showErrorMessage(t('Select a single revision to squash descendants into.'));
        return;
    }
    const revision =
        payload?.revisions?.[0] ??
        (await ctx.host.ui.showInputBox({
            prompt: 'Enter revision to squash descendants into',
            placeHolder: 'Revision ID (e.g. @, change_id)',
        }));
    if (!revision) {
        return;
    }
    try {
        await ctx.repo.jj.snapshotWorkingCopy();
        const roots = await ctx.repo.jj.getLog({ revision: `(${revision})`, limit: 2, omitChanges: true });
        if (roots.length !== 1 || roots[0].is_immutable) {
            await ctx.host.ui.showErrorMessage(t('Choose one mutable revision whose descendants are all mutable.'));
            return;
        }
        const root = roots[0];
        const descendantRevset = `(${root.commit_id}:: ~ ${root.commit_id}) & ::visible_heads()`;
        const descendants = await ctx.repo.jj.getLog({ revision: descendantRevset, omitChanges: true });
        if (descendants.some((entry) => entry.is_immutable)) {
            await ctx.host.ui.showErrorMessage(t('Choose one mutable revision whose descendants are all mutable.'));
            return;
        }
        if (descendants.length === 0) {
            await ctx.host.ui.showInformation(t('No mutable descendants found for {0}.', revision));
            return;
        }
        const lines = descendants
            .slice(0, 10)
            .map((entry) => `  ${entry.change_id_shortest}  ${entry.description.split('\n')[0] || '(no description)'}`);
        if (descendants.length > 10) {
            lines.push(`  ...and ${descendants.length - 10} more`);
        }
        const label = `${revision} and ${descendants.length} descendant(s)`;
        const confirmation = `Squash ${label}?\n\nReview the combined description and click the editor checkmark to complete the squash.\n\n${lines.join('\n')}`;
        const showWarning =
            ctx.host.ui.showModalWarning?.bind(ctx.host.ui) ?? ctx.host.ui.showWarning.bind(ctx.host.ui);
        if ((await showWarning(confirmation, 'Squash')) !== 'Squash') {
            return;
        }
        const message = [root, ...descendants.toReversed()]
            .map((entry) => entry.description.replace(/\r?\n$/, ''))
            .filter((description) => description.length > 0)
            .join('\n\n');
        const parents = new Set(descendants.flatMap((entry) => entry.parents.map((parent) => parent.commit_id)));
        const heads = descendants.filter((entry) => !parents.has(entry.commit_id)).map((entry) => entry.commit_id);
        await openSquashDescriptionEditor(
            ctx,
            {
                revision: `${root.commit_id}::(${heads.join(' | ')}) ~ ${root.commit_id}`,
                parentRev: root.commit_id,
                descendantCommitIds: descendants.map((entry) => entry.commit_id),
            },
            message,
        );
    } catch (error: unknown) {
        await showJjError(ctx.host.ui, error, 'Failed to squash descendants', ctx.repo.jj, ctx.log);
    }
}
