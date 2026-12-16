import '@testing-library/jest-dom/vitest';

import { readFileSync } from 'node:fs';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Accordion, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

// The layout itself: its header, footer and providers of data have tests of their own.
const { through, nothing } = vi.hoisted(() => ({
    through: ({ children }: { children?: ReactNode }) => children,
    nothing: () => null,
}));
vi.mock('next/font/google', () => ({ Inter: () => ({ className: 'font-inter' }) }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/auth', () => ({ getSession: async () => null }));
vi.mock('@/lib/appearance-server', () => ({
    getServerAppearancePreferences: async () => ({ uiTheme: 'onia-v2', colorMode: 'light' }),
}));
vi.mock('@/app/(protected)/layout', () => ({ default: through }));
vi.mock('@/components/session-provider', () => ({ default: through }));
vi.mock('@/components/providers/appearance-provider', () => ({ AppearanceProvider: through }));
vi.mock('@/components/providers/current-user-provider', () => ({ CurrentUserProvider: through }));
vi.mock('@/components/submission-notification-provider', () => ({
    SubmissionNotificationProvider: through,
}));
vi.mock('@/components/comment-notification-provider', () => ({
    CommentNotificationProvider: through,
}));
vi.mock('@/components/achievements/achievement-notification-provider', () => ({
    AchievementNotificationProvider: through,
}));
vi.mock('@/components/notifications-provider', () => ({ NotificationsProvider: through }));
vi.mock('@/components/disqualification-notification-provider', () => ({
    DisqualificationNotificationProvider: through,
}));
vi.mock('@/components/level/level-notification-provider', () => ({
    LevelNotificationProvider: through,
}));
vi.mock('@/components/level/level-up-integration', () => ({ LevelUpIntegration: nothing }));
vi.mock('@/components/header', () => ({ Header: nothing }));
vi.mock('@/components/footer', () => ({ Footer: nothing }));
vi.mock('@/components/site-switcher', () => ({ SiteSwitcher: nothing }));
vi.mock('@/components/live/live-competition-notice', () => ({ LiveCompetitionNotice: nothing }));
vi.mock('@/components/skip-to-content', () => ({ SkipToContent: nothing }));
vi.mock('@/components/keyboard-shortcuts', () => ({ KeyboardShortcuts: nothing }));
vi.mock('@/components/translation-dev-tools', () => ({ TranslationDevTools: nothing }));
vi.mock('@/components/onboarding/onboarding-provider', () => ({ OnboardingProvider: nothing }));
vi.mock('@/components/deferred-chrome', () => ({ DeferredChrome: nothing }));

import LocaleLayout from '@/app/[locale]/layout';

async function renderPage(locale: string, page: ReactNode) {
    const layout = await LocaleLayout({ children: page, params: Promise.resolve({ locale }) });
    render(layout, { container: document as unknown as HTMLElement });
}

const directions = [
    ['ar', 'rtl'],
    ['he', 'rtl'],
    ['ro', 'ltr'],
    ['en', 'ltr'],
] as const;

describe('the direction of the page', () => {
    afterEach(cleanup);

    it.each(directions)('reaches every Radix component: %s is %s', async (locale, direction) => {
        await renderPage(
            locale,
            <>
                <Tabs defaultValue="a" data-testid="tabs">
                    <TabsList>
                        <TabsTrigger value="a">A</TabsTrigger>
                    </TabsList>
                </Tabs>
                <RadioGroup data-testid="radio group">
                    <RadioGroupItem value="a" aria-label="A" />
                </RadioGroup>
                <Slider data-testid="slider" />
                <ScrollArea data-testid="scroll area" />
                <Select defaultValue="a" open>
                    <SelectTrigger data-testid="select">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent data-testid="select list">
                        <SelectItem value="a">A</SelectItem>
                    </SelectContent>
                </Select>
                <DropdownMenu open modal={false}>
                    <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
                    <DropdownMenuContent data-testid="menu">
                        <DropdownMenuItem>A</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </>,
        );

        expect(document.documentElement).toHaveAttribute('dir', direction);
        for (const component of [
            'tabs',
            'radio group',
            'slider',
            'scroll area',
            'select',
            'select list',
            'menu',
        ]) {
            expect(screen.getByTestId(component), component).toHaveAttribute('dir', direction);
        }
    });

    it.each(directions)('turns the arrow keys too: %s is %s', async (locale, direction) => {
        const user = userEvent.setup();
        await renderPage(
            locale,
            <>
                <Tabs defaultValue="first">
                    <TabsList>
                        <TabsTrigger value="first">First tab</TabsTrigger>
                        <TabsTrigger value="second">Second tab</TabsTrigger>
                        <TabsTrigger value="third">Third tab</TabsTrigger>
                    </TabsList>
                </Tabs>
                <RadioGroup defaultValue="first">
                    <RadioGroupItem value="first" aria-label="First choice" />
                    <RadioGroupItem value="second" aria-label="Second choice" />
                    <RadioGroupItem value="third" aria-label="Third choice" />
                </RadioGroup>
                <Slider defaultValue={[50]} />
                <Accordion type="single" orientation="horizontal">
                    <AccordionItem value="first">
                        <AccordionTrigger>First section</AccordionTrigger>
                    </AccordionItem>
                    <AccordionItem value="second">
                        <AccordionTrigger>Second section</AccordionTrigger>
                    </AccordionItem>
                    <AccordionItem value="third">
                        <AccordionTrigger>Third section</AccordionTrigger>
                    </AccordionItem>
                </Accordion>
            </>,
        );
        const forward = direction === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}';

        screen.getByRole('tab', { name: 'First tab' }).focus();
        await user.keyboard(forward);
        expect(screen.getByRole('tab', { name: 'Second tab' })).toHaveFocus();

        screen.getByRole('radio', { name: 'First choice' }).focus();
        await user.keyboard(forward);
        expect(screen.getByRole('radio', { name: 'Second choice' })).toHaveFocus();

        screen.getByRole('slider').focus();
        await user.keyboard(forward);
        expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '51');

        screen.getByRole('button', { name: 'First section' }).focus();
        await user.keyboard(forward);
        expect(screen.getByRole('button', { name: 'Second section' })).toHaveFocus();
    });

    // Every Radix package asks for one exact version of this one. With a second copy installed,
    // the components that use it no longer hear from the layout and fall back to left to right.
    it('comes from the only copy of the direction package', () => {
        const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'));
        const copies = Object.keys(packages).filter((path) =>
            path.endsWith('node_modules/@radix-ui/react-direction'),
        );
        expect(copies).toEqual(['node_modules/@radix-ui/react-direction']);
    });
});
