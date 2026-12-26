/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AbandonPayload } from '../../../../src/core/commands/abandon';
import { extractSelectedOrArgRevisions } from '../../../../src/core/commands/command-utils';

export function createAbandonPayload(args: unknown[], selectedCommitIds?: string[]): AbandonPayload {
    // Web SCM group actions carry a groupId instead of a native resource group.
    if (args.some((arg) => typeof arg === 'object' && arg && 'groupId' in arg && arg.groupId === 'working-copy')) {
        return { revisions: ['@'] };
    }
    const revisions = extractSelectedOrArgRevisions(args, selectedCommitIds);
    return { revisions: revisions.length ? revisions : ['@'] };
}
