import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { PracticePreferences } from '@/lib/practice-preferences';

const mocks = vi.hoisted(() => ({
    fetchPracticePreferences: vi.fn(),
    updatePracticePreferences: vi.fn(),
}));

vi.mock('@/lib/practice-preferences', () => ({
    fetchPracticePreferences: mocks.fetchPracticePreferences,
    updatePracticePreferences: mocks.updatePracticePreferences,
}));

import { PracticePreferencesSection } from '@/components/settings/practice-preferences-section';

const preferences: PracticePreferences = {
    weeklyDigest: false,
    digestAvailable: true,
    roundRecap: true,
    streakMode: 'DAILY',
};

function renderSection() {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <PracticePreferencesSection />
        </NextIntlClientProvider>,
    );
}

describe('PracticePreferencesSection', () => {
    beforeEach(() => {
        mocks.fetchPracticePreferences.mockReset();
        mocks.updatePracticePreferences.mockReset();
        mocks.fetchPracticePreferences.mockResolvedValue(preferences);
    });

    it('offers the recap email after each round, on by default (R-06)', async () => {
        renderSection();

        const recap = await screen.findByRole('switch', {
            name: 'Rezumat pe e-mail după fiecare rundă',
        });
        expect(recap).toBeChecked();
        // The sentence under the switch says what the email holds.
        expect(recap).toHaveAccessibleDescription(
            /locul și scorul tău, schimbarea de rating și linkuri către pagina rundei/,
        );
        // The digest stays off until the student turns it on.
        expect(
            screen.getByRole('switch', { name: 'Rezumatul săptămânal pe email' }),
        ).not.toBeChecked();
    });

    it('saves the recap preference at once and says so', async () => {
        mocks.updatePracticePreferences.mockResolvedValue({ ...preferences, roundRecap: false });
        renderSection();

        await userEvent.click(
            await screen.findByRole('switch', { name: 'Rezumat pe e-mail după fiecare rundă' }),
        );

        expect(mocks.updatePracticePreferences).toHaveBeenCalledWith({ roundRecap: false });
        expect(await screen.findByText('Salvat.')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Salvat.');
        expect(
            screen.getByRole('switch', { name: 'Rezumat pe e-mail după fiecare rundă' }),
        ).not.toBeChecked();
    });

    it('puts the switch back when saving fails', async () => {
        mocks.updatePracticePreferences.mockResolvedValue(null);
        renderSection();

        const recap = await screen.findByRole('switch', {
            name: 'Rezumat pe e-mail după fiecare rundă',
        });
        await userEvent.click(recap);

        expect(await screen.findByText('Nu am putut salva. Încearcă din nou.')).toBeInTheDocument();
        await waitFor(() => expect(recap).toBeChecked());
    });

    it('still saves the weekly digest on its own', async () => {
        mocks.updatePracticePreferences.mockResolvedValue({ ...preferences, weeklyDigest: true });
        renderSection();

        await userEvent.click(
            await screen.findByRole('switch', { name: 'Rezumatul săptămânal pe email' }),
        );

        expect(mocks.updatePracticePreferences).toHaveBeenCalledWith({ weeklyDigest: true });
    });

    it('gives each switch a tap target of at least 44px', async () => {
        renderSection();

        const recap = await screen.findByRole('switch', {
            name: 'Rezumat pe e-mail după fiecare rundă',
        });
        expect(recap.parentElement).toHaveClass('h-11', 'w-14');
    });

    it('says when the preferences cannot be loaded', async () => {
        mocks.fetchPracticePreferences.mockResolvedValue(null);
        renderSection();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Nu am putut încărca preferințele. Reîncarcă pagina.',
        );
        expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    });
});
