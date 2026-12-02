/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'pathe';
import { z } from 'zod';
import type { CommandContext } from '../host/command-context';
import { createQuickPickHighlightTracker, promptForRevision, showJjError } from '../host/ui-helpers';
import type { JjRepository } from '../jj-repository';
import type { JjLogEntry } from '../jj-types';
import { t } from '../l10n';
import { fnv1aHash, Uri } from '../uri-utils';
import { RevisionQuery } from './command-utils';

const SquashMetaSchema = z.object({
    revision: z.string(),
    parentRev: z.string(),
    descendantCommitIds: z.array(z.string()).optional(),
});
type SquashMeta = z.infer<typeof SquashMetaSchema>;

export interface SquashRevisionIntoParentPayload {
    revision?: string;
    targetParent?: string;
}

export interface SquashRevisionIntoAncestorPayload {
    revision?: string;
    ancestorRevision?: string;
}

export interface PerformSquashRevisionOptions {
    useDestinationMessage?: boolean;
}

function getDefaultTempDir(): string {
    if (typeof process !== 'undefined' && process.env) {
        return process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
    }
    return '/tmp';
}

export function getSquashStorageDir(workspaceRoot: string, tempDir?: string): string {
    const normRoot = path.normalize(workspaceRoot).toLowerCase();
    const hash = fnv1aHash(normRoot);
    return path.join(tempDir ?? getDefaultTempDir(), `jj-view-squash-${hash}`);
}

export function getSquashEditorScope(
    repositories: readonly JjRepository[],
    uri: Uri | undefined,
    tempDir?: string,
): { repo: JjRepository | undefined } | undefined {
    if (uri?.scheme !== 'file' || path.basename(uri.fsPath) !== 'SQUASH_MSG') {
        return undefined;
    }
    const repo = repositories.find((candidate) => {
        const storageDir = getSquashStorageDir(candidate.rootUri.fsPath, tempDir);
        return Uri.file(path.join(storageDir, 'SQUASH_MSG')).toString() === uri.toString();
    });
    return { repo };
}

const inProgressSquashOperations = new Set<string>();

export function isSquashInProgress(workspaceRoot: string): boolean {
    const normRoot = path.normalize(workspaceRoot).toLowerCase();
    return inProgressSquashOperations.has(normRoot);
}

async function resolveTargetParent(
    ctx: CommandContext,
    sourceEntry: JjLogEntry,
    explicitTargetParent?: string,
): Promise<string | undefined> {
    if (explicitTargetParent) {
        return explicitTargetParent;
    }

    if (!sourceEntry.parents || sourceEntry.parents.length === 0) {
        await showJjError(
            ctx.host.ui,
            new Error(t('Cannot squash a root revision.')),
            t('Squash Revision Error'),
            ctx.repo.jj,
            ctx.log,
        );
        return undefined;
    }

    if (sourceEntry.parents.length === 1) {
        return sourceEntry.parents[0].commit_id;
    }

    const items = sourceEntry.parents.map((p) => ({
        label: p.change_id.substring(0, 8),
        description: p.commit_id.substring(0, 8),
        value: p.commit_id,
        changeId: p.change_id,
    }));

    const tracker = createQuickPickHighlightTracker({
        repoRoot: ctx.repo.rootUri,
        nav: ctx.host.nav,
        getItemRevision: (item) => item.changeId ?? String(item.value ?? item.label),
    });

    let selected: (typeof items)[number] | undefined;

    try {
        selected = await ctx.host.ui.showQuickPick(items, {
            placeHolder: t('Select which parent to squash into'),
            matchOnDescription: true,
            onDidChangeActive: tracker.onDidChangeActive,
            onDidChangeValue: tracker.onDidChangeValue,
        });
    } finally {
        tracker.cleanup();
    }

    return selected?.value;
}

async function resolveTargetAncestor(
    ctx: CommandContext,
    revision: string,
    explicitAncestor?: string,
): Promise<string | undefined> {
    if (explicitAncestor) {
        return explicitAncestor;
    }

    return await promptForRevision(ctx.host.ui, ctx.repo.jj, {
        placeHolder: t('Select which ancestor to squash into'),
        revisionQuery: RevisionQuery.mutableAncestorsExcluding(revision),
        repoRoot: ctx.repo.rootUri,
        nav: ctx.host.nav,
    });
}

async function executeSquashIntoParent(
    ctx: CommandContext,
    payload: SquashRevisionIntoParentPayload | undefined,
    options: PerformSquashRevisionOptions,
): Promise<void> {
    const revision = payload?.revision || '@';

    try {
        const [sourceEntry] = await ctx.repo.jj.getLog({ revision, omitChanges: true });
        if (!sourceEntry) {
            return;
        }

        const targetParent = await resolveTargetParent(ctx, sourceEntry, payload?.targetParent);
        if (!targetParent) {
            return;
        }

        await performSquashRevision(ctx, revision, targetParent, sourceEntry.description, options);
        await ctx.repo.refresh({ reason: 'after squash revision into parent' });
    } catch (e: unknown) {
        await showJjError(ctx.host.ui, e, t('Error squashing revision into parent'), ctx.repo.jj, ctx.log);
    }
}

async function executeSquashIntoAncestor(
    ctx: CommandContext,
    payload: SquashRevisionIntoAncestorPayload | undefined,
    options: PerformSquashRevisionOptions,
): Promise<void> {
    const revision = payload?.revision || '@';

    try {
        const selectedAncestorRev = await resolveTargetAncestor(ctx, revision, payload?.ancestorRevision);
        if (!selectedAncestorRev) {
            return;
        }

        const sourceDescription = options.useDestinationMessage
            ? undefined
            : (await ctx.repo.jj.getLog({ revision, omitChanges: true }))[0]?.description;

        await performSquashRevision(ctx, revision, selectedAncestorRev, sourceDescription, options);
        await ctx.repo.refresh({ reason: 'after squash revision into ancestor' });
    } catch (e: unknown) {
        await showJjError(ctx.host.ui, e, t('Error squashing revision into ancestor'), ctx.repo.jj, ctx.log);
    }
}

/**
 * Squashes a revision into its parent, prompting to merge descriptions if both have one.
 */
export async function squashRevisionIntoParentCommand(
    ctx: CommandContext,
    payload?: SquashRevisionIntoParentPayload,
): Promise<void> {
    await executeSquashIntoParent(ctx, payload, { useDestinationMessage: false });
}

/**
 * Squashes a revision into its parent while keeping the parent's description.
 */
export async function squashRevisionIntoParentKeepMessageCommand(
    ctx: CommandContext,
    payload?: SquashRevisionIntoParentPayload,
): Promise<void> {
    await executeSquashIntoParent(ctx, payload, { useDestinationMessage: true });
}

/**
 * Squashes a revision into a selected mutable ancestor, prompting to merge descriptions if both have one.
 */
export async function squashRevisionIntoAncestorCommand(
    ctx: CommandContext,
    payload?: SquashRevisionIntoAncestorPayload,
): Promise<void> {
    await executeSquashIntoAncestor(ctx, payload, { useDestinationMessage: false });
}

/**
 * Squashes a revision into a selected mutable ancestor while keeping the ancestor's description.
 */
export async function squashRevisionIntoAncestorKeepMessageCommand(
    ctx: CommandContext,
    payload?: SquashRevisionIntoAncestorPayload,
): Promise<void> {
    await executeSquashIntoAncestor(ctx, payload, { useDestinationMessage: true });
}

async function performSquashRevision(
    ctx: CommandContext,
    revision: string,
    intoRevision: string,
    sourceDescription?: string,
    options: PerformSquashRevisionOptions = {},
): Promise<void> {
    if (options.useDestinationMessage) {
        await ctx.host.ui.withProgress(t('Squashing revision...'), () =>
            ctx.repo.jj.squashRevision({ revision, intoRevision, useDestinationMessage: true }),
        );
        return;
    }

    const hasSourceDesc = sourceDescription && sourceDescription.trim().length > 0;
    const [parentEntry] = await ctx.repo.jj.getLog({ revision: intoRevision, omitChanges: true });
    if (!parentEntry) {
        throw new Error(t('Failed to fetch log for revision {0}', intoRevision));
    }
    const parentDescription = parentEntry.description || '';
    const hasParentDesc = parentDescription.trim().length > 0;

    if (hasSourceDesc && hasParentDesc) {
        const message = `${parentDescription.trim()}\n\n${sourceDescription.trim()}`;
        await openSquashDescriptionEditor(ctx, { revision, parentRev: intoRevision }, message);
        return;
    }

    await ctx.host.ui.withProgress(t('Squashing revision...'), () =>
        ctx.repo.jj.squashRevision({ revision, intoRevision }),
    );
}

export async function openSquashDescriptionEditor(
    ctx: CommandContext,
    meta: SquashMeta,
    message: string,
): Promise<void> {
    const hostFs = ctx.host.system?.fs;
    if (!hostFs) {
        throw new Error(t('Host filesystem not available'));
    }

    const storageDir = getSquashStorageDir(ctx.repo.rootUri.fsPath, hostFs.tempDir);
    const normRoot = path.normalize(ctx.repo.rootUri.fsPath).toLowerCase();
    const squashMsgPath = path.join(storageDir, 'SQUASH_MSG');
    const squashMsgUri = Uri.file(squashMsgPath);
    if (
        inProgressSquashOperations.has(normRoot) ||
        ctx.host.documents.getOpenDocumentUris?.().some((uri) => uri.toString() === squashMsgUri.toString())
    ) {
        throw new Error('Finish the pending squash before starting another.');
    }

    const instructions = [
        `JJ: ${t('Please enter the commit message for your changes.')}`,
        `JJ: ${t('Lines starting with "JJ:" will be ignored.')}`,
        `JJ: ${t('When finished, save this file to complete the squash, or click the checkmark button in the editor title.')}`,
    ].join('\n');
    const content = meta.descendantCommitIds ? message : `${message}\n\n${instructions}`;

    inProgressSquashOperations.add(normRoot);
    try {
        await hostFs.mkdir(storageDir, { recursive: true });
        await hostFs.writeTextFile(squashMsgPath, content);
        await hostFs.writeTextFile(path.join(storageDir, 'SQUASH_META.json'), JSON.stringify(meta));
        await ctx.host.nav.openFile(squashMsgUri, { preview: false });
    } finally {
        inProgressSquashOperations.delete(normRoot);
    }
}

export interface CompleteSquashRevisionPayload {
    message?: string;
}

export async function completeSquashRevisionCommand(
    ctx: CommandContext,
    payload?: CompleteSquashRevisionPayload,
): Promise<void> {
    const hostFs = ctx.host.system?.fs;
    if (!hostFs) {
        throw new Error(t('Host filesystem not available'));
    }

    const normRoot = path.normalize(ctx.repo.rootUri.fsPath).toLowerCase();
    const storageDir = getSquashStorageDir(ctx.repo.rootUri.fsPath, hostFs.tempDir);
    const metaPath = path.join(storageDir, 'SQUASH_META.json');
    const msgPath = path.join(storageDir, 'SQUASH_MSG');
    const msgUri = Uri.file(msgPath);

    if (inProgressSquashOperations.has(normRoot)) {
        return;
    }

    inProgressSquashOperations.add(normRoot);

    try {
        const metaContent = await hostFs.readTextFile(metaPath);
        const parsed = JSON.parse(metaContent);
        const validation = SquashMetaSchema.safeParse(parsed);
        if (!validation.success) {
            throw new Error(t('Invalid squash metadata.'));
        }
        const { revision, parentRev, descendantCommitIds } = validation.data;

        await ctx.host.documents.saveIfDirty(msgUri);

        let rawMessage = payload?.message;
        if (rawMessage === undefined || (!descendantCommitIds && rawMessage.trim().length === 0)) {
            const openMessage = descendantCommitIds ? undefined : ctx.host.documents.getOpenDocumentText(msgUri);
            rawMessage = openMessage ?? (await hostFs.readTextFile(msgPath));
        }

        const finalMessage = descendantCommitIds
            ? rawMessage
            : rawMessage
                  .split(/\r?\n/)
                  .filter((line) => !line.startsWith('JJ:'))
                  .join('\n')
                  .trim();

        if (!descendantCommitIds && finalMessage.length === 0) {
            await ctx.host.ui.showWarning(t('Squash message is empty. Aborting.'));
            return;
        }

        if (descendantCommitIds) {
            await ctx.repo.jj.snapshotWorkingCopy();
            const expectedIds = new Set([parentRev, ...descendantCommitIds]);
            const current = await ctx.repo.jj.getLog({
                revision: `${parentRev}:: & ::visible_heads()`,
                omitChanges: true,
                skipLogEntryCache: true,
            });
            if (current.length !== expectedIds.size || current.some((entry) => !expectedIds.has(entry.commit_id))) {
                throw new Error('The selected change or its descendants changed. Run Squash Descendants again.');
            }
        }

        // If a reviewed head becomes hidden before jj starts, resolve no destination.
        const intoRevision = descendantCommitIds
            ? `coalesce(heads(${revision}) ~ ::visible_heads(), ${parentRev} & ::visible_heads()) & ${parentRev}`
            : parentRev;
        await ctx.host.ui.withProgress(t('Squashing revision...'), () =>
            ctx.repo.jj.squashRevision({ revision, intoRevision, message: finalMessage }),
        );

        await ctx.repo.refresh({ reason: 'after complete squash revision' });
        if (descendantCommitIds) {
            await ctx.host.commands.executeCommand('jj-view.refreshGraph');
        }
        void ctx.host.ui.showInformation(t('Squash completed.'));
    } catch (e: unknown) {
        if (e && typeof e === 'object' && 'code' in e && e.code === 'ENOENT') {
            await showJjError(ctx.host.ui, e, t('No pending squash operation found.'), ctx.repo.jj, ctx.log);
        } else {
            await showJjError(ctx.host.ui, e, t('Failed to complete squash revision.'), ctx.repo.jj, ctx.log);
        }
    } finally {
        await hostFs.unlink(metaPath).catch(() => {});
        await hostFs.unlink(msgPath).catch(() => {});
        try {
            await ctx.host.nav.closeTab(msgUri);
        } finally {
            inProgressSquashOperations.delete(normRoot);
        }
    }
}
