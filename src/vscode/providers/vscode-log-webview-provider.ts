/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'node:path';
import * as vscode from 'vscode';
import { LogViewController } from '../../core/controllers/log-view-controller';
import type { JjRepository } from '../../core/jj-repository';
import type { JjRepositoryManager } from '../../core/jj-repository-manager';
import { GraphMenuManifestSchema } from '../../core/menu/graph-menu-contributions';
import { MenuRegistry } from '../../core/menu/menu-registry';
import type { Uri } from '../../core/uri-utils';
import type { LoggerChannel } from '../../utils/output-channel';
import { VsCodeHostEnvironment } from '../vscode-host-environment';
import { getWebviewHtml } from '../vscode-webview-html';

export class VsCodeLogWebviewProvider implements vscode.WebviewViewProvider, vscode.Disposable {
    public static readonly viewType = 'jj-view.logView';
    private _view?: vscode.WebviewView;
    private readonly _disposables: vscode.Disposable[] = [];
    private _viewDisposables: vscode.Disposable[] = [];

    public readonly controller: LogViewController;
    public readonly outputChannel?: LoggerChannel;

    constructor(
        private readonly _extensionUri: Uri,
        initialRepo: JjRepository | undefined,
        onSelectionChange: (commits: string[]) => void,
        context: vscode.ExtensionContext,
        outputChannel?: LoggerChannel,
        repositoryManager?: JjRepositoryManager,
    ) {
        this.outputChannel = outputChannel;

        const host = new VsCodeHostEnvironment({
            context,
            logger: outputChannel,
        });
        const manifest = GraphMenuManifestSchema.safeParse(context.extension?.packageJSON);
        if (!manifest.success) {
            outputChannel?.warn(
                `[JJ Log] Using the VS Code context menu. Invalid graph menu contributions: ${manifest.error.message}`,
            );
        }

        this.controller = new LogViewController(initialRepo, host, {
            repositoryManager,
            logger: outputChannel,
            onSelectionChange,
            contextMenu: manifest.success
                ? {
                      registry: new MenuRegistry(manifest.data),
                      webviewId: VsCodeLogWebviewProvider.viewType,
                  }
                : undefined,
        });
        if (repositoryManager) {
            this._disposables.push(repositoryManager.onDidChangeGraphFocus(() => this._updateTitle()));
        }

        let previousState = vscode.window.state;
        this._disposables.push(
            vscode.window.onDidChangeWindowState((state) => {
                const resumed = (state.focused && !previousState.focused) || (state.active && !previousState.active);
                previousState = state;
                if (resumed) {
                    this._refreshVisibleView('windowResumed');
                }
            }),
        );
    }

    public get repository(): JjRepository | undefined {
        return this.controller.repository;
    }

    public async updateRepository(repo: JjRepository | undefined): Promise<void> {
        this.controller.repository = repo;
        this._updateTitle();
    }

    private _updateTitle(): void {
        if (this._view) {
            if (this.controller.repository) {
                const folderName = path.basename(this.controller.repository.rootUri.fsPath);
                this._view.title = `JJ Log (${folderName})`;
            } else {
                this._view.title = 'JJ Log';
            }
        }
    }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ): void {
        this._clearViewDisposables();
        this._view = webviewView;
        this._updateTitle();

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri],
        };

        this.controller.setMessenger(webviewView.webview);

        const initialHtml = this._getHtmlForWebview(webviewView.webview);
        webviewView.webview.html = initialHtml;

        this._viewDisposables.push(
            webviewView.onDidDispose(() => {
                this._view = undefined;
                this.controller.setMessenger(undefined);
                this._clearViewDisposables();
            }),
            webviewView.onDidChangeVisibility(() => {
                this._refreshVisibleView('becameVisible');
            }),
            webviewView.webview.onDidReceiveMessage(async (message: unknown) => {
                return await this.controller.handleMessage(message);
            }),
        );
    }

    private _refreshVisibleView(reason: string): void {
        if (!this._view?.visible) {
            return;
        }
        // An idle webview can miss updates even though its view stays visible.
        this.controller.resendState();
        this.controller.refresh(reason).catch((e) => {
            this.outputChannel?.error(`[VsCodeLogWebviewProvider] View recovery refresh error: ${e}`);
        });
    }

    private _clearViewDisposables(): void {
        for (const d of this._viewDisposables) {
            d.dispose();
        }
        this._viewDisposables = [];
    }

    private _getHtmlForWebview(webview: vscode.Webview): string {
        return getWebviewHtml({
            webview,
            extensionUri: this._extensionUri,
            scriptPath: ['dist', 'webview', 'index.js'],
            title: 'JJ Log',
            includeCustomIcons: true,
        });
    }

    public dispose(): void {
        this._clearViewDisposables();
        for (const d of this._disposables) {
            d.dispose();
        }
        this._disposables.length = 0;
        this.controller.dispose();
    }
}
