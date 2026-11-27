/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HostConfig } from './host/host-environment';

export const MAX_OPEN_COMMIT_DETAILS_SETTING = 'commit.maxOpenDetails';

export function getCommitDetailsTabLimit(config?: HostConfig): number {
    const value = config?.get<unknown>(MAX_OPEN_COMMIT_DETAILS_SETTING);
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : 10;
}
