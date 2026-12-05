/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { copyPathCommand, copyRelativePathCommand, createCopyPathPayload } from '../../core/commands/copy-path';
import type { CommandContext } from '../../core/host/command-context';
import { t } from '../../core/l10n';
import { posixDirname } from '../../core/path-utils';
import { getUriParams, Uri } from '../../core/uri-utils';
import type { VsCodeScmProvider } from '../providers/vscode-scm-provider';

interface CopyFolderPathPayload {
    rootUri?: Uri;
    candidates: string[];
}

export function createCopyFolderPathPayload(args: unknown[], scm?: VsCodeScmProvider): CopyFolderPathPayload {
    const [first, ...rest] = args.map((arg) => createCopyPathPayload([arg]));
    if (!first?.relativePath) {
        return { candidates: [] };
    }
    const root = first.resourceUri && getUriParams(first.resourceUri).get('root');
    const rootUri = root ? Uri.file(root) : scm?.repo.rootUri;
    const files = [first, ...rest].flatMap(({ relativePath }) => (relativePath === undefined ? [] : [relativePath]));

    // VS Code passes all changed descendants, and two folder rows can share the same descendants.
    let folder = posixDirname(first.relativePath);
    for (const file of files) {
        while (folder !== '.' && !file.startsWith(`${folder}/`)) {
            folder = posixDirname(folder);
        }
    }
    if (folder === '.') {
        const directories = new Set(files.map(posixDirname));
        directories.delete('.');
        return { rootUri, candidates: [...directories] };
    }

    const selected = new Set(files);
    const group = scm?.getResourceGroupStates(args[0]);
    const otherFiles = (group ?? [])
        .map((state) => createCopyPathPayload([state]).relativePath)
        .filter((file): file is string => file !== undefined && !selected.has(file));
    const candidates = [folder];
    for (let parent = posixDirname(folder); parent !== '.'; parent = posixDirname(parent)) {
        if (otherFiles.some((file) => file.startsWith(`${parent}/`))) {
            break;
        }
        candidates.push(parent);
    }
    return { rootUri, candidates };
}

export async function copyScmFolderPath(
    ctx: CommandContext,
    payload: CopyFolderPathPayload,
    format: 'absolute' | 'relative',
): Promise<void> {
    const { rootUri, candidates } = payload;
    const relativePath =
        candidates.length > 1
            ? (
                  await ctx.host.ui.showQuickPick(
                      candidates.map((label) => ({ label })),
                      {
                          placeHolder: t('Select the folder whose path to copy'),
                      },
                  )
              )?.label
            : candidates[0];
    if (relativePath === undefined) {
        return;
    }
    if (format === 'relative') {
        await copyRelativePathCommand(ctx, { relativePath });
    } else {
        const resourceUri = rootUri && Uri.joinPath(rootUri, relativePath);
        await copyPathCommand(ctx, { relativePath, resourceUri });
    }
}
