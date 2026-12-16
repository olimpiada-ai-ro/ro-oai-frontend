import { expect, it, vi } from 'vitest';

import { announceNotification, onNotificationArrival } from '@/lib/realtime/notification-arrivals';
import type { Notification } from '@/lib/types';

const notification = (id: number) => ({ id, type: 'APPEAL_REVIEWED' }) as Notification;

it('tells everybody who listens, until they stop', () => {
    const page = vi.fn();
    const other = vi.fn();
    const stopPage = onNotificationArrival(page);
    const stopOther = onNotificationArrival(other);

    announceNotification(notification(1));
    stopPage();
    announceNotification(notification(2));
    stopOther();
    announceNotification(notification(3));

    expect(page.mock.calls).toEqual([[notification(1)]]);
    expect(other.mock.calls).toEqual([[notification(1)], [notification(2)]]);
});
