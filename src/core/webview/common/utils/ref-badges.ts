/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
interface NamedRef {
    name: string;
    remote?: string | null;
}

export interface RefBadge<T extends NamedRef> {
    ref: T;
    syncedRemotes: string[];
}

export interface TrunkPill {
    remote?: string;
}

export function getTrunkBadge<T extends NamedRef>(
    badges: readonly RefBadge<T>[],
    trunkBookmarks: readonly NamedRef[],
): { ref: T; trunk: TrunkPill } | undefined {
    const matches = badges.flatMap(({ ref, syncedRemotes }) => {
        const represented = trunkBookmarks.filter(
            ({ name, remote }) =>
                name === ref.name && (remote ? remote === ref.remote || syncedRemotes.includes(remote) : !ref.remote),
        );
        if (represented.length === 0) {
            return [];
        }
        const remotes = represented.flatMap(({ remote }) => (remote ? [remote] : []));
        return [{ ref, trunk: { remote: remotes.length === 1 ? remotes[0] : undefined } }];
    });
    return matches.length === 1 ? matches[0] : undefined;
}

export function getRefBadges<T extends NamedRef>(
    refs: readonly T[] = [],
    canGroupRemote: (name: string, remote: string) => boolean = () => true,
): RefBadge<T>[] {
    const localNames = new Set(refs.filter((ref) => !ref.remote).map((ref) => ref.name));
    const remotesByName = new Map<string, Set<string>>();
    for (const ref of refs) {
        if (ref.remote && canGroupRemote(ref.name, ref.remote)) {
            const remotes = remotesByName.get(ref.name) ?? new Set<string>();
            remotes.add(ref.remote);
            remotesByName.set(ref.name, remotes);
        }
    }
    return refs
        .filter((ref) => !ref.remote || !localNames.has(ref.name) || !remotesByName.get(ref.name)?.has(ref.remote))
        .map((ref) => ({
            ref,
            syncedRemotes: ref.remote ? [] : [...(remotesByName.get(ref.name) ?? [])],
        }));
}
