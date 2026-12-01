/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from 'zod';

export const MenuCommandSchema = z.object({
    command: z.string(),
    title: z.string(),
    category: z.string().optional(),
    icon: z.union([z.string(), z.object({ light: z.string().optional(), dark: z.string().optional() })]).optional(),
});
export type RawCommandContribution = z.infer<typeof MenuCommandSchema>;

export const MenuContributionSchema = z.object({
    command: z.string(),
    when: z.string().optional(),
    group: z.string().optional(),
});
export type RawMenuItemContribution = z.infer<typeof MenuContributionSchema>;

export interface PackageJsonContributes {
    readonly commands?: readonly RawCommandContribution[];
    readonly menus?: Readonly<Record<string, readonly RawMenuItemContribution[]>>;
}

const ContextMenuItemSchema = z.object({
    command: z.string(),
    title: z.string(),
    iconClass: z.string().optional(),
});
export const ContextMenuGroupsSchema = z.array(
    z.object({
        groupName: z.string(),
        items: z.array(ContextMenuItemSchema),
    }),
);

export interface ContextMenuGroup {
    readonly groupName: string;
    readonly items: readonly z.infer<typeof ContextMenuItemSchema>[];
}

export interface ResolvedMenuItem extends z.infer<typeof ContextMenuItemSchema> {
    readonly category?: string;
    readonly groupName: string;
    readonly order: number;
    readonly isInline: boolean;
    readonly when?: string;
}

export interface ResolvedMenuItemGroup {
    readonly groupName: string;
    readonly items: readonly ResolvedMenuItem[];
}
