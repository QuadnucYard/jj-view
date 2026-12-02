/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { getLocale, t } from '../../../l10n';
import { getRelativeTimeString, type RelativeTimeOptions } from './time-utils';

export interface PersonInfoProps {
    person?: { name: string; email: string; timestamp: string };
    label: string;
    locale?: string;
}

export interface PersonDisplayStrings {
    nameToDisplay: string;
    emailToDisplay: string;
    fullTime: string;
    relTime: string;
    hasEmail: boolean;
}

export function getPersonDisplayStrings(
    person: { name: string; email: string; timestamp: string },
    relativeTimeOptions?: RelativeTimeOptions,
): PersonDisplayStrings {
    const hasName = !!person.name && person.name !== '•';
    const hasEmail = !!person.email;

    const nameToDisplay = hasName ? person.name : hasEmail ? person.email : t('(no name set)');
    const emailToDisplay = hasEmail ? person.email : t('(no email set)');

    const fullTime = new Date(person.timestamp).toLocaleString(getLocale());
    let relTime = person.timestamp;
    try {
        relTime = getRelativeTimeString(person.timestamp, undefined, relativeTimeOptions);
    } catch {
        // fallback to just rendering the timestamp string
    }

    return { nameToDisplay, emailToDisplay, fullTime, relTime, hasEmail };
}
