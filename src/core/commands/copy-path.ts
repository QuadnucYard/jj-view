/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CommandContext } from '../host/command-context';
import { isWindowsPlatform, pathJoin, pathRelative } from '../path-utils';
import { getFsPathFromUri, type Uri } from '../uri-utils';
import { extractUriFromArgs } from './command-utils';

export interface CopyPathPayload {
    relativePath?: string;
    resourceUri?: Uri;
}

export function createCopyPathPayload(args: unknown[]): CopyPathPayload {
    const resource = args[0];
    const relativePath =
        resource &&
        typeof resource === 'object' &&
        'relativePath' in resource &&
        typeof resource.relativePath === 'string'
            ? resource.relativePath
            : undefined;
    return { relativePath, resourceUri: extractUriFromArgs(args) };
}

export async function copyPathCommand(ctx: CommandContext, payload: CopyPathPayload): Promise<void> {
    const platform = ctx.host.system?.platform;
    const absolutePath = payload.resourceUri
        ? getFsPathFromUri(payload.resourceUri, platform)
        : payload.relativePath !== undefined
          ? pathJoin([ctx.repo.rootUri.fsPath, payload.relativePath], platform)
          : undefined;
    if (absolutePath !== undefined) {
        await ctx.host.nav.copyToClipboard(
            isWindowsPlatform(platform) ? absolutePath.replace(/\//g, '\\') : absolutePath,
        );
    }
}

export async function copyRelativePathCommand(ctx: CommandContext, payload: CopyPathPayload): Promise<void> {
    const platform = ctx.host.system?.platform;
    const relativePath =
        payload.relativePath ??
        (payload.resourceUri
            ? pathRelative(ctx.repo.rootUri.fsPath, getFsPathFromUri(payload.resourceUri, platform), platform)
            : undefined);
    if (relativePath === undefined) {
        return;
    }
    await ctx.host.nav.copyToClipboard(relativePath);
}
