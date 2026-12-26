/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { realpath } from 'node:fs/promises';
import path from 'node:path';
import * as vscode from 'vscode';
import { getUriParams, isInsideRelativePath, isJjScheme, toAbsoluteEditorUri, Uri } from '../core/uri-utils';

function editorFileUri(uri: Uri): Uri {
    return uri.with({ scheme: 'file', query: '', fragment: '' });
}

export function getWorkspaceRelativeEditorPath(uri: Uri): string | undefined {
    const file = editorFileUri(uri);
    return vscode.workspace.getWorkspaceFolder(file) ? vscode.workspace.asRelativePath(file) : undefined;
}

// Keep the repository path for JJ lookups while giving VS Code the path it opened in the workspace.
export function withEditorFilePath(uri: Uri, file: Uri): Uri {
    if (uri.path === file.path && uri.authority === file.authority) {
        return uri;
    }
    const displayPath = { path: file.path, authority: file.authority };
    if (!isJjScheme(uri)) {
        return uri.with(displayPath);
    }
    const params = getUriParams(uri);
    params.set('path', params.get('path') ?? editorFileUri(uri).fsPath);
    return uri.query
        ? uri.with({ ...displayPath, query: params.toString(), fragment: '' })
        : uri.with({ ...displayPath, fragment: params.toString() });
}

export async function createWorkspaceEditorPathResolver(): Promise<(uri: Uri) => Uri> {
    const candidates = await Promise.all(
        (vscode.workspace.workspaceFolders ?? [])
            .filter((folder) => folder.uri.scheme === 'file')
            .map(async ({ uri }) => ({ uri, realPath: await realpath(uri.fsPath).catch(() => uri.fsPath) })),
    );
    candidates.sort((a, b) => b.realPath.length - a.realPath.length);

    return (uri) => {
        const absolute = toAbsoluteEditorUri(uri);
        if (absolute.scheme !== 'file' && !isJjScheme(absolute)) {
            return absolute;
        }
        const file = editorFileUri(absolute);
        if (vscode.workspace.getWorkspaceFolder(file)) {
            return absolute;
        }
        for (const { uri: folder, realPath } of candidates) {
            const relative = path.relative(realPath, file.fsPath);
            if (isInsideRelativePath(relative)) {
                const alias = Uri.joinPath(folder, ...relative.split(path.sep));
                return withEditorFilePath(absolute, alias);
            }
        }
        return absolute;
    };
}
