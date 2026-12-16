import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';

import { NotificationList } from '@/components/notification-list';
import type { Notification } from '@/lib/types';
import messages from '@/locales/en.json';

const push = vi.hoisted(() => vi.fn());
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ push }) }));

/** As the backend sends it once the committee has answered an appeal. */
const answered: Notification = {
    id: 71,
    userId: 'ana',
    type: 'APPEAL_REVIEWED',
    title: 'Your appeal was accepted',
    message:
        'The committee accepted your appeal for "Irises" in "National stage". See the details on the round page.',
    relatedEntityType: 'COMPETITION',
    relatedEntityId: 9005,
    link: '/competitions/9005',
    isRead: false,
    createdAt: '2026-12-16T02:00:00',
    readAt: null,
};

it('tells how an appeal was decided and leads to its round', () => {
    const onMarkAsRead = vi.fn().mockResolvedValue(undefined);
    render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <NotificationList
                notifications={[answered]}
                isLoading={false}
                error={null}
                onMarkAsRead={onMarkAsRead}
                onMarkAllAsRead={vi.fn()}
                onRetry={vi.fn()}
            />
        </NextIntlClientProvider>,
    );

    screen.getByText(answered.message);
    fireEvent.click(screen.getByRole('button', { name: /^Your appeal was accepted/ }));

    expect(onMarkAsRead).toHaveBeenCalledWith(71);
    expect(push).toHaveBeenCalledWith('/competitions/9005');
});
