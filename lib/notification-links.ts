import type { Notification } from '@/lib/types';

/**
 * Where opening a notification leads: its own link when it has one (task T-13), else the
 * page of the entity it is about. Only paths within the site are followed.
 */
export function notificationHref(
    notification: Pick<Notification, 'link' | 'relatedEntityType' | 'relatedEntityId'>,
): string | null {
    const { link, relatedEntityType, relatedEntityId } = notification;
    if (isSitePath(link)) {
        return link;
    }
    if (relatedEntityType === 'PROBLEM' && relatedEntityId) {
        return `/problems/${relatedEntityId}`;
    }
    if (relatedEntityType === 'COMPETITION' && relatedEntityId) {
        return `/competitions/${relatedEntityId}`;
    }
    if (relatedEntityType === 'INSTITUTION' && relatedEntityId) {
        return `/institutions/${relatedEntityId}`;
    }
    if (relatedEntityType === 'ACHIEVEMENT') {
        return '/achievements';
    }
    return null;
}

/** A path on this site: one leading slash, no scheme, host or backslash. */
function isSitePath(link: string | null | undefined): link is string {
    return typeof link === 'string' && /^\/(?![/\\])/.test(link) && !link.includes('\\');
}
