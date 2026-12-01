/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from 'zod';
import { MenuCommandSchema, MenuContributionSchema } from './menu-types';

export const GRAPH_MENU_ID = 'webview/context';

const graphMenusSchema = z.object({ [GRAPH_MENU_ID]: z.array(MenuContributionSchema).nonempty() });

const graphContributionsSchema = z
    .object({ commands: z.array(MenuCommandSchema), menus: graphMenusSchema })
    .refine(({ commands, menus }) => {
        const commandIds = new Set(commands.map(({ command }) => command));
        return menus[GRAPH_MENU_ID].every(({ command }) => commandIds.has(command));
    }, 'Graph menu references an undeclared command');

export const GraphMenuManifestSchema = z
    .object({
        contributes: z.object({
            commands: z.array(z.looseObject({ command: z.string() })),
            menus: graphMenusSchema,
        }),
    })
    .transform(({ contributes: { commands, menus } }) => {
        const graphCommandIds = new Set(menus[GRAPH_MENU_ID].map(({ command }) => command));
        return { commands: commands.filter(({ command }) => graphCommandIds.has(command)), menus };
    })
    .pipe(graphContributionsSchema);
