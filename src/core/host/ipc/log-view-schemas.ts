/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { z } from 'zod';
import { JjBookmarkSchema, JjLogEntrySchema, JjWorkspaceSchema } from '../../jj-schemas';

export const CommitActionSchema = z.enum([
    'newChild',
    'edit',
    'squash',
    'abandon',
    'openCodeForge',
    'upload',
    'describe',
    'compareWithUploaded',
]);
export type CommitAction = z.infer<typeof CommitActionSchema>;

export const TOGGLEABLE_COMMIT_ACTIONS = ['newChild', 'edit', 'squash', 'abandon', 'describe'] as const;
export type ToggleableCommitAction = (typeof TOGGLEABLE_COMMIT_ACTIONS)[number];

export const ActionPayloadSchema = z.object({
    changeId: z.string(),
    isImmutable: z.boolean().optional(),
    url: z.string().optional(),
    multiSelect: z.boolean().optional(),
    preview: z.boolean().optional(),
    changeIdShortest: z.string().optional(),
    isDivergent: z.boolean().optional(),
    changeIdOffset: z.number().optional(),
});
export type ActionPayload = z.infer<typeof ActionPayloadSchema>;

const GraphMenuContextSchema = z.record(z.string(), z.unknown());
export type GraphMenuContext = z.infer<typeof GraphMenuContextSchema>;
const GraphContextMenuSchema = z.object({ context: GraphMenuContextSchema });

export const LogViewToHostMessageSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('webviewLoaded') }),
    z.object({ type: z.literal('setGraphShowCommitId'), payload: z.object({ enabled: z.boolean() }) }),
    z.object({ type: z.literal('setFollowEditor'), payload: z.object({ enabled: z.boolean() }) }),
    z.object({
        type: z.literal('showWorkspace'),
        payload: z.object({ repositoryPath: z.string(), name: z.string() }),
    }),
    z.object({ type: z.literal('showRepository'), payload: z.object({ path: z.string() }) }),
    z.object({ type: z.literal('new') }),
    z.object({
        type: z.literal('newChild'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('newBefore'),
        payload: z.object({ changeIds: z.array(z.string()).optional() }),
    }),
    z.object({
        type: z.literal('newAfter'),
        payload: z.object({ changeIds: z.array(z.string()).optional() }),
    }),
    z.object({
        type: z.literal('edit'),
        payload: ActionPayloadSchema,
    }),
    z.object({ type: z.literal('describe'), payload: ActionPayloadSchema }),
    z.object({
        type: z.literal('squash'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('abandon'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('select'),
        payload: ActionPayloadSchema,
    }),
    z.object({ type: z.literal('undo') }),
    z.object({ type: z.literal('redo') }),
    z.object({
        type: z.literal('getDetails'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('resolve'),
        payload: z.object({ path: z.string() }),
    }),
    z.object({
        type: z.literal('moveTag'),
        payload: z.object({ tag: z.string(), targetChangeId: z.string() }),
    }),
    z.object({
        type: z.literal('moveBookmark'),
        payload: z.object({ bookmark: z.string(), targetChangeId: z.string() }),
    }),
    z.object({
        type: z.literal('rebaseCommit'),
        payload: z.object({
            sourceChangeId: z.string().trim().min(1),
            targetChangeId: z.string().trim().min(1),
            mode: z.enum(['revision', 'source']),
            placement: z.enum(['onto', 'before', 'after']).optional(),
        }),
    }),
    z.object({
        type: z.literal('squashCommit'),
        payload: z.object({
            sourceChangeId: z.string(),
            targetChangeId: z.string(),
            mode: z.enum(['into', 'onto']),
        }),
    }),
    z.object({
        type: z.literal('duplicateCommit'),
        payload: z.object({
            sourceChangeId: z.string(),
            targetChangeId: z.string().optional(),
        }),
    }),
    z.object({
        type: z.literal('mergeCommit'),
        payload: z.object({
            sourceChangeId: z.string(),
            targetChangeId: z.string(),
        }),
    }),
    z.object({
        type: z.literal('upload'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('compareWithUploaded'),
        payload: ActionPayloadSchema,
    }),
    z.object({
        type: z.literal('showComments'),
        payload: z.object({ changeId: z.string() }),
    }),
    z.object({
        type: z.literal('selectionChange'),
        payload: z.object({
            commitIds: z.array(z.string()),
            hasImmutableSelection: z.boolean().optional(),
        }),
    }),
    z.object({
        type: z.literal('setContextKey'),
        payload: z.object({ key: z.string(), value: z.unknown() }),
    }),
    z.object({
        type: z.literal('openCodeForge'),
        payload: z.object({ url: z.string() }),
    }),
    z.object({ type: z.literal('getContextMenu'), payload: GraphContextMenuSchema }),
    z.object({
        type: z.literal('runContextMenuCommand'),
        payload: GraphContextMenuSchema.extend({ command: z.string() }),
    }),
]);
export type LogViewToHostMessage = z.infer<typeof LogViewToHostMessageSchema>;

export const LogViewPayloadSchema = z.object({
    commits: z.array(JjLogEntrySchema),
    trunkBookmark: z.object({ commitId: z.string(), bookmarks: z.array(JjBookmarkSchema) }).optional(),
    workspaces: z.array(JjWorkspaceSchema).optional(),
    workspaceName: z.string().optional(),
    repositoryPath: z.string().optional(),
    graphContextMenuEnabled: z.boolean().optional(),
    selectedCommitIds: z.array(z.string()).optional(),
    loading: z.boolean().optional(),
    minChangeIdLength: z.number().optional(),
    theme: z.string().optional(),
    graphLabelAlignment: z.string().optional(),
    graphShowCommitId: z.boolean().optional(),
    hiddenActions: z.array(CommitActionSchema).optional(),
    hasRepository: z.boolean().optional(),
    errorMessage: z.string().optional(),
});
export type LogViewPayload = z.infer<typeof LogViewPayloadSchema>;

export const LogViewHostToWebviewMessageSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('repositoryFocus'),
        payload: z.object({
            followEditor: z.boolean(),
            focusedPath: z.string().optional(),
            repositories: z.array(z.object({ path: z.string(), name: z.string() })),
        }),
    }),
    z.object({
        type: z.literal('update'),
        payload: LogViewPayloadSchema,
    }),
    z.object({
        type: z.literal('updateHiddenActions'),
        payload: z.object({ hiddenActions: z.array(CommitActionSchema) }),
    }),
    z.object({
        type: z.literal('panelClosed'),
        payload: z.object({ changeId: z.string() }),
    }),
    z.object({
        type: z.literal('setSelection'),
        payload: z.object({ ids: z.array(z.string()) }),
    }),
    z.object({
        type: z.literal('setHighlight'),
        payload: z.object({ changeId: z.string().optional() }),
    }),
]);
export type LogViewHostToWebviewMessage = z.infer<typeof LogViewHostToWebviewMessageSchema>;
