/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as vscode from 'vscode';
import { getCommitDetailsTabLimit, MAX_OPEN_COMMIT_DETAILS_SETTING } from '../core/commit-details-tab-limit';
import type { HostConfig } from '../core/host/host-environment';
import { parseCommitDetailsUri } from '../core/uri-utils';
import { toError } from '../utils/error-utils';
import type { LoggerChannel } from '../utils/output-channel';
import { VsCodeCommitDetailsEditorProvider } from './providers/vscode-commit-details-editor-provider';

function isCommitDetailsInput(input: unknown): input is vscode.TabInputCustom {
    return input instanceof vscode.TabInputCustom && input.viewType === VsCodeCommitDetailsEditorProvider.viewType;
}

export class VsCodeCommitDetailsTabLimiter implements vscode.Disposable {
    private readonly subscriptions: vscode.Disposable[];
    private readonly recency = new Set<vscode.Tab>();
    private selectedTabs = new Set<vscode.Tab>();
    private activeTab: vscode.Tab | undefined;
    private trimming = false;
    private needsTrim = false;
    private disposed = false;

    constructor(
        private readonly config: HostConfig,
        private readonly provider: VsCodeCommitDetailsEditorProvider,
        private readonly logger: LoggerChannel,
    ) {
        const groups = vscode.window.tabGroups;
        this.subscriptions = [
            groups.onDidChangeTabs(() => this.update()),
            groups.onDidChangeTabGroups(() => this.update()),
        ];
        const configSubscription = config.onDidChangeConfiguration?.((event) => {
            if (event.affectsConfiguration(`jj-view.${MAX_OPEN_COMMIT_DETAILS_SETTING}`)) {
                this.update();
            }
        });
        if (configSubscription) {
            this.subscriptions.push(configSubscription);
        }
        this.update();
    }

    private touch(tab: vscode.Tab): void {
        if (isCommitDetailsInput(tab.input)) {
            this.recency.delete(tab);
            this.recency.add(tab);
        }
    }

    private update(): void {
        const groups = vscode.window.tabGroups;
        const openTabs = new Set(
            groups.all.flatMap((group) => group.tabs.filter((tab) => isCommitDetailsInput(tab.input))),
        );
        for (const tab of this.recency) {
            if (!openTabs.has(tab)) {
                this.recency.delete(tab);
            }
        }
        for (const tab of openTabs) {
            this.recency.add(tab);
        }

        // An open command can select an editor in another group while preserving focus.
        const selectedTabs = new Set<vscode.Tab>();
        for (const group of groups.all) {
            if (group.activeTab) {
                selectedTabs.add(group.activeTab);
                if (!this.selectedTabs.has(group.activeTab)) {
                    this.touch(group.activeTab);
                }
            }
        }
        this.selectedTabs = selectedTabs;
        const activeTab = groups.activeTabGroup.activeTab;
        if (activeTab && activeTab !== this.activeTab) {
            this.touch(activeTab);
        }
        this.activeTab = activeTab;

        this.needsTrim = true;
        if (!this.trimming) {
            void this.trim();
        }
    }

    private async trim(): Promise<void> {
        this.trimming = true;
        try {
            while (this.needsTrim && !this.disposed) {
                this.needsTrim = false;
                const excess = this.recency.size - getCommitDetailsTabLimit(this.config);
                if (excess <= 0) {
                    continue;
                }
                const toClose: vscode.Tab[] = [];
                for (const tab of this.recency) {
                    if (this.selectedTabs.has(tab) || tab.isDirty || !isCommitDetailsInput(tab.input)) {
                        continue;
                    }
                    // Drafts reach the controller before VS Code marks the custom document dirty.
                    const { changeId, repoRoot } = parseCommitDetailsUri(tab.input.uri);
                    if (this.provider.getController(changeId, repoRoot)?.hasUnsavedDraft) {
                        continue;
                    }
                    toClose.push(tab);
                    if (toClose.length === excess) {
                        break;
                    }
                }
                if (toClose.length > 0) {
                    await vscode.window.tabGroups.close(toClose, true);
                }
            }
        } catch (error) {
            this.logger.warn(`Failed to close least recently used Commit Details tabs: ${toError(error).message}`);
        } finally {
            this.trimming = false;
        }
    }

    dispose(): void {
        this.disposed = true;
        for (const subscription of this.subscriptions) {
            subscription.dispose();
        }
    }
}
