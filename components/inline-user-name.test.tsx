import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { InlineProblemAuthors } from '@/components/inline-problem-authors';
import { InlineUserName } from '@/components/inline-user-name';
import { normalizeIdentityPresentation } from '@/lib/identity-presentation';

const staff = normalizeIdentityPresentation({
    title: { name: 'Platform staff', color: 'CYAN' },
    usernameStyle: { color: 'CYAN' },
    badgeIcon: 'SHIELD_CHECK',
});

describe('inline user identities', () => {
    it('decorates the person inside a localized phrase while leaving other occurrences alone', () => {
        const { container } = render(
            <InlineUserName
                name="Alex"
                identityPresentation={staff}
                formatName={(name) => `Alex and ${name} contributed`}
            />,
        );
        expect(container).toHaveTextContent('Alex and AlexPlatform staff contributed');
        expect(screen.getByText('Alex')).toHaveClass('user-identity-color--cyan');
        expect(screen.getByTestId('user-identity-title').querySelector('svg')).toHaveAttribute(
            'aria-hidden',
            'true',
        );
    });

    it('keeps plain names as text when the server omits the presentation', () => {
        const { container } = render(
            <InlineUserName name="Alex" formatName={(name) => `By ${name}`} />,
        );
        expect(container.innerHTML).toBe('By Alex');
    });

    it('only decorates linked authors, keeping localized list order even with identical names', () => {
        const author = {
            displayName: 'Alex',
            firstName: 'Alex',
            lastName: null,
            identityPresentation: staff,
        };
        const { container } = render(
            <InlineProblemAuthors
                authors={[
                    { ...author, userId: null },
                    { ...author, userId: 'id-2' },
                ]}
                locale="ro"
                formatNames={(authors) => `Autori: ${authors}`}
            />,
        );
        expect(container).toHaveTextContent('Autori: Alex și AlexPlatform staff');
        expect(screen.getAllByTestId('user-identity-title')).toHaveLength(1);
        expect(screen.getByText('Alex').parentElement).toHaveAttribute(
            'data-identity-surface',
            'AUTHOR',
        );
    });
});
