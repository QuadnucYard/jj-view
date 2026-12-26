/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'pathe';
import { toError } from '../utils/error-utils';
import type { LoggerChannel } from '../utils/output-channel';
import type { HostDiffTab, HostEnvironment } from './host/host-environment';
import type { JjService } from './jj-service';
import type { JjLogEntry, JjStatusEntry } from './jj-types';
import type { ScmSnapshotUpdate } from './scm-model';
import { createJjResourceState } from './scm-resource-state';
import {
    createDiffUris,
    fnv1aHash,
    getRepoRelativePath,
    getRevisionFromUri,
    getUriParams,
    isJjScheme,
    type Uri,
} from './uri-utils';

const HEX_ID_PATTERN = /^[0-9a-f]{8,64}$/;
const CHANGE_ID_PATTERN = /^[k-z]{8,32}(?:\/\d+)?$/;
const VALIDITY_BATCH_SIZE = 50;

function matchesLogEntry(rev: string, entry: JjLogEntry): boolean {
    if (
        entry.bookmarks.some((b) => !b.remote && b.name === rev) ||
        entry.tags?.some((tag) => !tag.remote && tag.name === rev)
    ) {
        return true;
    }
    if (HEX_ID_PATTERN.test(rev)) {
        return entry.commit_id.startsWith(rev);
    }
    const slashIdx = rev.indexOf('/');
    if (slashIdx !== -1) {
        if (!entry.change_id.includes('/')) {
            return false;
        }
        const revBase = rev.slice(0, slashIdx);
        const revOffset = rev.slice(slashIdx + 1);
        const entrySlashIdx = entry.change_id.indexOf('/');
        const entryBase = entry.change_id.slice(0, entrySlashIdx);
        const entryOffset = entry.change_id.slice(entrySlashIdx + 1);
        return entryBase.startsWith(revBase) && entryOffset === revOffset;
    }
    const entryBase = entry.change_id.split('/', 1)[0];
    return entryBase.startsWith(rev);
}

interface CollectedTabs {
    uniqueRevisions: Set<string>;
    tabToRevisions: Map<HostDiffTab, string[]>;
}

export class DiffTabCleaner {
    private readonly revisionsCache = new Map<string, boolean>();
    private lastOpHeadsSignature = '';
    private validationGeneration = 0;

    constructor(
        private readonly jj: JjService,
        private readonly belongsToRepo: (uri: Uri) => boolean,
        private readonly host: HostEnvironment,
        private readonly outputChannel?: LoggerChannel,
    ) {}

    /**
     * Move live file diffs to the committed change before retiring stale tabs.
     * A diff editor tab is considered invalid if it is displaying a revision or
     * change ID that is no longer valid (e.g., because the revision has been
     * squashed, abandoned, or no longer exists in the Jujutsu repository history),
     * or if a current working-copy change requires different diff URIs.
     */
    public async refreshDiffEditors({
        workingCopyChanges,
        committedWorkingCopy,
    }: Partial<Pick<ScmSnapshotUpdate, 'workingCopyChanges' | 'committedWorkingCopy'>> = {}): Promise<void> {
        try {
            const diffTabs = this.host.documents.getOpenDiffTabs?.() ?? [];
            if (!diffTabs.length) {
                return;
            }
            if (workingCopyChanges?.length || committedWorkingCopy?.changes?.length) {
                const root = this.jj.workspaceRoot;
                const platform = this.jj.system.platform;
                const relativePath = (uri: Uri) => getRepoRelativePath(uri, root, platform);
                const sideKey = (uri: Uri) => {
                    // The display path can use a workspace symlink. Compare the file and revision it represents.
                    const params = getUriParams(uri);
                    params.delete('path');
                    params.delete('relative');
                    params.sort();
                    return [uri.scheme, relativePath(uri), params.toString()];
                };
                const diffKey = (left: Uri, right: Uri) => JSON.stringify([sideKey(left), sideKey(right)]);
                const affectedPaths = new Set<string>();
                const expected = new Set<string>();
                for (const entry of workingCopyChanges ?? []) {
                    const { leftUri, rightUri } = createDiffUris(entry, '@', root, { platform });
                    affectedPaths.add(relativePath(rightUri));
                    if (entry.status === 'renamed') {
                        affectedPaths.add(relativePath(leftUri));
                    }
                    expected.add(diffKey(leftUri, rightUri));
                }
                const committed = new Map<string, JjStatusEntry>();
                for (const entry of committedWorkingCopy?.changes ?? []) {
                    const { leftUri, rightUri } = createDiffUris(entry, '@', root, { platform });
                    committed.set(diffKey(leftUri, rightUri), entry);
                }
                for (const tab of diffTabs) {
                    if (
                        tab.isDirty ||
                        tab.originalUri.scheme !== 'jj-view' ||
                        !this.belongsToRepo(tab.originalUri) ||
                        getUriParams(tab.originalUri).get('side') !== 'left' ||
                        getRevisionFromUri(tab.originalUri) !== '@'
                    ) {
                        continue;
                    }
                    const key = diffKey(tab.originalUri, tab.modifiedUri);
                    const entry = committed.get(key);
                    if (entry && committedWorkingCopy && tab.replace) {
                        const mutable = !committedWorkingCopy.is_immutable;
                        await tab.replace(
                            createJjResourceState(entry, committedWorkingCopy.change_id, root, {
                                editable: mutable && this.host.config.get('editableMutableDiffs', true),
                                mutableCommit: mutable,
                                platform,
                            }),
                        );
                        continue;
                    }
                    if (affectedPaths.has(relativePath(tab.modifiedUri)) && !expected.has(key)) {
                        await tab.close();
                    }
                }
            }
            const { uniqueRevisions, tabToRevisions } = this.collectDiffTabs(diffTabs);
            if (uniqueRevisions.size === 0) {
                return;
            }

            const invalidRevisions = await this.checkRevisionsValidity(uniqueRevisions);
            const tabsToClose = this.filterTabsToClose(tabToRevisions, invalidRevisions);

            this.closeTabs(tabsToClose);
        } catch (err) {
            this.outputChannel?.error('[DiffTabCleaner] Failed to check/close invalid diff editors', toError(err));
        }
    }

    /**
     * Clears the validation cache and signature.
     */
    public clearCache(): void {
        this.validationGeneration++;
        this.revisionsCache.clear();
        this.lastOpHeadsSignature = '';
    }

    /**
     * Helper to read the current op heads and generate a hash of their filenames.
     */
    private async getOpHeadsSignature(): Promise<string> {
        try {
            const hostFs = this.host.system?.fs;
            if (!hostFs) {
                return '';
            }
            const storePath = await this.jj.getRepoStorePath();
            const opHeadsDir = path.join(storePath, 'op_heads', 'heads');
            const files = await hostFs.readdir(opHeadsDir);
            files.sort();
            return fnv1aHash(files.join(','));
        } catch {
            return '';
        }
    }

    /**
     * Scans all open tabs and collects those displaying diffs for this repository,
     * returning their associated revisions.
     */
    private collectDiffTabs(diffTabs: readonly HostDiffTab[]): CollectedTabs {
        const uniqueRevisions = new Set<string>();
        const tabToRevisions = new Map<HostDiffTab, string[]>();

        for (const tab of diffTabs) {
            const revs = this.getRevisionsForTab(tab);
            if (revs.length > 0) {
                tabToRevisions.set(tab, revs);
                for (const rev of revs) {
                    uniqueRevisions.add(rev);
                }
            }
        }

        return { uniqueRevisions, tabToRevisions };
    }

    /**
     * Extracts a revision from a URI if it belongs to this repository and is not a working copy revision.
     */
    private getRevisionIfRelevant(uri: Uri): string | undefined {
        if (isJjScheme(uri) && this.belongsToRepo(uri)) {
            const rev = getRevisionFromUri(uri);
            if (rev && rev !== '@' && rev !== '@-') {
                return rev;
            }
        }
        return undefined;
    }

    /**
     * Extracts revision IDs from the original/modified URIs of a diff tab if they belong to this repo.
     */
    private getRevisionsForTab(tab: HostDiffTab): string[] {
        const revs: string[] = [];
        const originalRev = this.getRevisionIfRelevant(tab.originalUri);
        if (originalRev) {
            revs.push(originalRev);
        }
        const modifiedRev = this.getRevisionIfRelevant(tab.modifiedUri);
        if (modifiedRev) {
            revs.push(modifiedRev);
        }
        return revs;
    }

    /**
     * Evaluates revision validity against JjService, utilizing and maintaining the local cache.
     */
    private async checkRevisionsValidity(revisions: Set<string>): Promise<Set<string>> {
        const invalidRevisions = new Set<string>();
        if (revisions.size === 0) {
            return invalidRevisions;
        }

        const currentSignature = await this.getOpHeadsSignature();
        const signatureChanged = currentSignature !== this.lastOpHeadsSignature;
        if (signatureChanged) {
            this.validationGeneration++;
            this.revisionsCache.clear();
            this.lastOpHeadsSignature = currentSignature;
        }
        const generation = this.validationGeneration;
        // Only trust jj._logEntryCache when op_heads did not change since our last validated
        // signature; a cacheEpoch delta alone cannot prove entries match `currentSignature`.
        const canTrustJjCache = currentSignature !== '' && !signatureChanged;

        const batchableRevs: string[] = [];
        const fallbackRevs: string[] = [];

        for (const rev of revisions) {
            const cached = this.revisionsCache.get(rev);
            if (cached !== undefined) {
                if (!cached) {
                    invalidRevisions.add(rev);
                }
                continue;
            }
            if (canTrustJjCache && this.jj.hasCachedLogEntry(rev)) {
                this.revisionsCache.set(rev, true);
                continue;
            }
            if (HEX_ID_PATTERN.test(rev) || CHANGE_ID_PATTERN.test(rev)) {
                batchableRevs.push(rev);
            } else {
                fallbackRevs.push(rev);
            }
        }

        const recordResult = (rev: string, isValid: boolean): void => {
            if (generation === this.validationGeneration && currentSignature !== '') {
                this.revisionsCache.set(rev, isValid);
            }
            if (!isValid) {
                invalidRevisions.add(rev);
            }
        };

        for (let i = 0; i < batchableRevs.length; i += VALIDITY_BATCH_SIZE) {
            const chunk = batchableRevs.slice(i, i + VALIDITY_BATCH_SIZE);
            try {
                const revset = chunk.map((r) => `present(${r})`).join(' | ');
                const entries = await this.jj.getLog({ revision: revset, omitChanges: true });
                for (const rev of chunk) {
                    recordResult(
                        rev,
                        entries.some((entry) => matchesLogEntry(rev, entry)),
                    );
                }
            } catch {
                fallbackRevs.push(...chunk);
            }
        }

        if (fallbackRevs.length > 0) {
            await Promise.all(
                fallbackRevs.map(async (rev) => {
                    try {
                        const logs = await this.jj.getLogIds({ revision: rev, limit: 1 });
                        recordResult(rev, logs.length > 0);
                    } catch {
                        recordResult(rev, false);
                    }
                }),
            );
        }

        return invalidRevisions;
    }

    /**
     * Identifies which tabs need to be closed based on invalid revisions.
     */
    private filterTabsToClose(
        tabToRevisions: Map<HostDiffTab, string[]>,
        invalidRevisions: Set<string>,
    ): HostDiffTab[] {
        const tabsToClose: HostDiffTab[] = [];
        for (const [tab, revs] of tabToRevisions.entries()) {
            if (revs.some((r) => invalidRevisions.has(r))) {
                tabsToClose.push(tab);
            }
        }
        return tabsToClose;
    }

    /**
     * Closes the specified tabs asynchronously.
     */
    private closeTabs(tabs: HostDiffTab[]): void {
        tabs.forEach((tab) => {
            tab.close().catch((err) => {
                this.outputChannel?.error('[DiffTabCleaner] Failed to close tab', toError(err));
            });
        });
    }
}
