<!--
  Copyright 2026 Google LLC
  SPDX-License-Identifier: Apache-2.0
-->
<script lang="ts">
import { getLocale } from '../../../l10n';
import { getPersonDisplayStrings, type PersonInfoProps } from '../utils/person-utils';
import { formatCommitTimestamp } from '../utils/time-utils';

let { person, label, locale }: PersonInfoProps = $props();

const timestampLocale = $derived(locale ?? getLocale());
const relativeTimeFormatter = $derived(new Intl.RelativeTimeFormat(timestampLocale, { numeric: 'auto' }));
const displayStrings = $derived(
    person ? getPersonDisplayStrings(person, { formatter: relativeTimeFormatter, precision: 'fine' }) : null,
);
const timestamp = $derived(person ? formatCommitTimestamp(person.timestamp, timestampLocale) : '');
const relativeTime = $derived(displayStrings?.relTime === person?.timestamp ? undefined : displayStrings?.relTime);
</script>

{#if person && displayStrings}
    <div class="person-info">
        <span class="label">{label}:</span>
        <strong class="name">{displayStrings.nameToDisplay}</strong>
        <span
            class="email"
            class:no-email={!displayStrings.hasEmail}
            title="<{displayStrings.emailToDisplay}>"
        >
            &lt;{displayStrings.emailToDisplay}&gt;
        </span>
        {#if timestamp}
            <span class="timestamp" lang={relativeTimeFormatter.resolvedOptions().locale}>
                <span aria-hidden="true" class="dot-separator">•</span>
                <span class="time-row">
                    <time dateTime={person.timestamp} dir="auto">{relativeTime ?? timestamp}</time>
                    {#if relativeTime}
                        <bdi>({timestamp})</bdi>
                    {/if}
                </span>
            </span>
        {/if}
    </div>
{/if}

<style>
    .person-info {
        display: flex;
        align-items: baseline;
        font-size: 12px;
        line-height: 1.5;
        gap: 2px;
        flex-wrap: wrap;
    }

    .label {
        color: var(--vscode-descriptionForeground);
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        margin-right: 4px;
        flex-shrink: 0;
    }

    .name {
        color: var(--vscode-foreground);
        font-weight: 600;
        margin-right: 4px;
        flex-shrink: 0;
    }

    .email {
        color: var(--vscode-descriptionForeground);
        opacity: 0.75;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex-shrink: 1;
        min-width: 0;
    }

    .email.no-email {
        color: var(--vscode-errorForeground);
    }

    .dot-separator {
        color: var(--vscode-descriptionForeground);
        opacity: 0.4;
        margin: 0 4px;
        flex-shrink: 0;
    }

    .timestamp {
        display: flex;
        flex-grow: 1;
        min-width: 0;
    }

    .time-row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 5px;
        flex: 1;
        min-width: 0;
        color: var(--vscode-descriptionForeground);
        overflow-wrap: anywhere;
    }

    .time-row > * {
        min-width: 0;
    }
</style>
