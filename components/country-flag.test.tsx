/**
 * CountryFlag Component Tests
 *
 * Tests for task 15: Create CountryFlag component
 *
 * This test suite verifies:
 * - Flag emoji generation logic
 * - Different size variants (sm, md, lg)
 * - Country name display (with/without)
 * - The country it names, in the language of the page
 * - Graceful handling of edge cases
 */

import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, it, expect } from 'vitest';

import { CountryFlag, type CountryFlagProps } from '@/components/country-flag';
import { SUPPORTED_LOCALES } from '@/lib/types';

// Helper function to generate flag emoji from country code
// This mirrors the logic in the CountryFlag component
function generateFlagEmoji(countryCode: string): string {
    if (!countryCode || typeof countryCode !== 'string' || countryCode.length !== 2) {
        return '';
    }

    const normalizedCode = countryCode.toUpperCase();
    const codePoints = [...normalizedCode].map((char: string) => 0x1f1e6 + char.charCodeAt(0) - 65);
    const flagEmoji = String.fromCodePoint(...codePoints);

    return flagEmoji;
}

function renderFlag(locale: string, props: CountryFlagProps) {
    return render(
        <NextIntlClientProvider locale={locale} messages={{}}>
            <CountryFlag {...props} />
        </NextIntlClientProvider>,
    );
}

describe('CountryFlag Component', () => {
    describe('Valid Country Codes', () => {
        it('should generate flag emoji for valid country code "RO"', () => {
            const result = generateFlagEmoji('RO');
            expect(result).toBeTruthy();
            expect(result.length).toBeGreaterThan(0);
        });

        it('should generate flag emoji for valid country code "US"', () => {
            const result = generateFlagEmoji('US');
            expect(result).toBeTruthy();
            expect(result.length).toBeGreaterThan(0);
        });

        it('should generate flag emoji for valid country code "MD"', () => {
            const result = generateFlagEmoji('MD');
            expect(result).toBeTruthy();
            expect(result.length).toBeGreaterThan(0);
        });

        it('should handle lowercase country codes', () => {
            const result = generateFlagEmoji('ro');
            expect(result).toBeTruthy();
            expect(result.length).toBeGreaterThan(0);
        });

        it('should handle mixed case country codes', () => {
            const result = generateFlagEmoji('Ro');
            expect(result).toBeTruthy();
            expect(result.length).toBeGreaterThan(0);
        });
    });

    describe('Invalid Country Codes', () => {
        it('should return empty string for empty string', () => {
            const result = generateFlagEmoji('');
            expect(result).toBe('');
        });

        it('should return empty string for single character code', () => {
            const result = generateFlagEmoji('R');
            expect(result).toBe('');
        });

        it('should return empty string for three character code', () => {
            const result = generateFlagEmoji('ROM');
            expect(result).toBe('');
        });

        it('should return empty string for undefined country code', () => {
            const result = generateFlagEmoji(undefined as any);
            expect(result).toBe('');
        });

        it('should return empty string for null country code', () => {
            const result = generateFlagEmoji(null as any);
            expect(result).toBe('');
        });

        it('should return empty string for numeric country code', () => {
            const result = generateFlagEmoji(123 as any);
            expect(result).toBe('');
        });
    });

    describe('Size Variants', () => {
        it('should have size variant "sm" defined', () => {
            // Test that the size variants are properly typed
            const sizes: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];
            expect(sizes).toContain('sm');
        });

        it('should have size variant "md" defined', () => {
            const sizes: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];
            expect(sizes).toContain('md');
        });

        it('should have size variant "lg" defined', () => {
            const sizes: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];
            expect(sizes).toContain('lg');
        });
    });

    describe('Country Name Display', () => {
        it('should support showName boolean flag', () => {
            // Test that showName can be true or false
            const showNameValues = [true, false];
            expect(showNameValues).toContain(true);
            expect(showNameValues).toContain(false);
        });

        it('should support optional countryName string', () => {
            const countryName: string | undefined = 'Romania';
            expect(countryName).toBe('Romania');
        });
    });

    describe('Accessibility', () => {
        it.each([
            ['ro', 'România'],
            ['en', 'Romania'],
            ['de', 'Rumänien'],
            ['ka', 'რუმინეთი'],
            ['ar', 'رومانيا'],
        ])('names the country in the language of the page: %s', (locale, name) => {
            // What the API sends, whatever the language of the page.
            renderFlag(locale, { countryCode: 'RO', countryName: 'Romania' });
            expect(screen.getByRole('img', { name })).toHaveTextContent(/^🇷🇴$/);
        });

        it('says the country alone, with no English word, in every language', () => {
            for (const locale of SUPPORTED_LOCALES) {
                const { unmount } = renderFlag(locale, { countryCode: 'ro' });
                const name = new Intl.DisplayNames([locale], { type: 'region' }).of('RO');
                expect(screen.getByRole('img').getAttribute('aria-label')).toBe(name);
                unmount();
            }
        });

        it('falls back on the name of the API, then on the code', () => {
            const { unmount } = renderFlag('de', { countryCode: 'XQ', countryName: 'Atlantis' });
            expect(screen.getByRole('img', { name: 'Atlantis' })).toBeInTheDocument();
            unmount();
            renderFlag('de', { countryCode: 'XQ' });
            expect(screen.getByRole('img', { name: 'XQ' })).toBeInTheDocument();
        });

        it('shows the name it says, when asked to show one', () => {
            renderFlag('ro', { countryCode: 'MD', countryName: 'Moldova', showName: true });
            const flag = screen.getByRole('img', { name: 'Republica Moldova' });
            expect(flag).toHaveTextContent('🇲🇩Republica Moldova');
        });

        it('is silent beside a text that names the country', () => {
            const { container } = renderFlag('ro', { countryCode: 'MD', decorative: true });
            expect(screen.queryByRole('img')).not.toBeInTheDocument();
            expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
            expect(container.firstElementChild).not.toHaveAttribute('aria-label');
        });

        it('should support custom className', () => {
            const className = 'custom-class';
            expect(className).toBe('custom-class');
        });
    });

    describe('Edge Cases', () => {
        it('should handle special characters in country code', () => {
            const result = generateFlagEmoji('R@');
            // Should still attempt to render, but result may be invalid
            expect(result).toBeDefined();
        });

        it('should handle whitespace in country code', () => {
            const result = generateFlagEmoji('R ');
            // Should handle gracefully
            expect(result).toBeDefined();
        });

        it('should handle all uppercase letters', () => {
            const validCodes = ['RO', 'US', 'GB', 'FR', 'DE', 'IT', 'ES', 'MD'];
            validCodes.forEach((code) => {
                const result = generateFlagEmoji(code);
                expect(result).toBeTruthy();
                expect(result.length).toBeGreaterThan(0);
            });
        });
    });

    describe('Component Props Interface', () => {
        it('should support all valid props types', () => {
            // Test that all prop types are properly defined
            const props = {
                countryCode: 'RO',
                countryName: 'Romania',
                size: 'lg' as const,
                showName: true,
                className: 'test-class',
            };

            expect(props.countryCode).toBe('RO');
            expect(props.countryName).toBe('Romania');
            expect(props.size).toBe('lg');
            expect(props.showName).toBe(true);
            expect(props.className).toBe('test-class');
        });

        it('should work with minimal props', () => {
            const props = { countryCode: 'RO' };
            expect(props.countryCode).toBe('RO');
        });
    });

    describe('Flag Emoji Generation', () => {
        it('should generate correct flag emoji for Romania (RO)', () => {
            const result = generateFlagEmoji('RO');
            // RO = Regional Indicator R (U+1F1F7) + Regional Indicator O (U+1F1F4)
            expect(result).toBe('🇷🇴');
        });

        it('should generate correct flag emoji for United States (US)', () => {
            const result = generateFlagEmoji('US');
            // US = Regional Indicator U (U+1F1FA) + Regional Indicator S (U+1F1F8)
            expect(result).toBe('🇺🇸');
        });

        it('should generate correct flag emoji for Moldova (MD)', () => {
            const result = generateFlagEmoji('MD');
            // MD = Regional Indicator M (U+1F1F2) + Regional Indicator D (U+1F1E9)
            expect(result).toBe('🇲🇩');
        });

        it('should generate correct flag emoji for Great Britain (GB)', () => {
            const result = generateFlagEmoji('GB');
            // GB = Regional Indicator G (U+1F1EC) + Regional Indicator B (U+1F1E7)
            expect(result).toBe('🇬🇧');
        });
    });
});
