'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, CheckCircle2, Copy, Link2, MessageCircle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { fetchApi } from '@/lib/api';

const inviteUrl = 'https://discord.gg/Mb2Dxzw8EV';
const guideUrl = 'https://discord.com/channels/1442589406413459611/1582843624302059610';
const endpoint = `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/discord/link`;
const button = 'h-auto min-h-11 whitespace-normal rounded-none';
const primary = `${button} bg-[var(--platform-violet)] text-white shadow-[3px_3px_0_var(--platform-coral)] hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]`;
const secondary = `${button} border-[var(--platform-line-strong)] bg-[var(--platform-paper)] text-[var(--platform-ink)] hover:bg-[var(--platform-paper-strong)]`;

type LinkCode = { code: string; expiresAt: number };
type Action = 'GET' | 'POST' | 'DELETE';

function command(text: ReactNode) {
    return (
        <code dir="ltr" className="font-bold text-[var(--platform-violet)]">
            {text}
        </code>
    );
}

async function readStatus(): Promise<boolean | null> {
    const response = await fetchApi(endpoint, { method: 'GET' }, { background: true });
    const data = response.ok ? await response.json() : null;
    return typeof data?.linked === 'boolean' ? data.linked : null;
}

/** Never put the single-use code in a URL, a settings draft or analytics. */
export function DiscordLinkSection() {
    const t = useTranslations('settings.discord');
    const common = useTranslations('common');
    const locale = useLocale();
    const card = useRef<HTMLElement>(null);
    const [linked, setLinked] = useState<boolean | null>(null);
    const [pending, setPending] = useState<LinkCode | null>(null);
    const [busy, setBusy] = useState<Action | null>(null);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        let cancelled = false;
        // An older server, or one without the ONIA integration, has no link endpoint.
        void readStatus()
            .catch(() => null)
            .then((status) => {
                if (!cancelled) setLinked(status);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const visible = linked !== null;
    useEffect(() => {
        if (visible && window.location.hash === '#discord') {
            card.current?.scrollIntoView({ block: 'center' });
        }
    }, [visible]);

    useEffect(() => {
        if (!pending) return;
        const timer = window.setTimeout(() => {
            setPending(null);
            setNotice(t('expired'));
        }, pending.expiresAt - Date.now());
        return () => window.clearTimeout(timer);
    }, [pending, t]);

    if (!visible) return null;

    async function update(method: Action) {
        setBusy(method);
        setNotice('');
        try {
            if (method === 'GET') {
                const status = await readStatus();
                if (status === null) {
                    setNotice(t('error'));
                    return;
                }
                setLinked(status);
                if (status) setPending(null);
                setNotice(status ? '' : t('unlinked'));
                return;
            }

            const response = await fetchApi(endpoint, { method });
            if (method === 'POST' && response.status === 409) {
                setLinked(true);
                return;
            }
            if (!response.ok) {
                setNotice(t('error'));
                return;
            }
            if (method === 'DELETE') {
                setPending(null);
                setLinked(false);
                setNotice(t('unlinked'));
                return;
            }
            const { code, expiresAt } = await response.json();
            const expiry = Date.parse(expiresAt);
            if (typeof code !== 'string' || !code || !(expiry > Date.now())) {
                setNotice(t('error'));
                return;
            }
            setPending({ code, expiresAt: expiry });
        } catch {
            setNotice(t('error'));
        } finally {
            setBusy(null);
        }
    }

    async function copy() {
        if (!pending || pending.expiresAt <= Date.now()) return;
        try {
            await navigator.clipboard.writeText(pending.code);
            setNotice(common('codeCopied'));
        } catch {
            setNotice(t('copyFailed'));
        }
    }

    return (
        <section
            id="discord"
            ref={card}
            aria-labelledby="discord-title"
            className="platform-panel mt-6 scroll-mt-24 text-sm text-[var(--platform-ink)]"
        >
            <header className="flex items-start gap-3 px-4 py-5 sm:px-6">
                <MessageCircle aria-hidden="true" className="mt-3 size-5 shrink-0" />
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <h2
                            id="discord-title"
                            className="inline-flex min-h-11 items-center text-lg font-semibold"
                        >
                            Discord
                        </h2>
                        {linked && (
                            <span
                                role="status"
                                className="inline-flex items-center gap-1 font-semibold text-[var(--platform-violet)]"
                            >
                                <CheckCircle2 aria-hidden="true" className="size-4" />
                                {t('linked')}
                            </span>
                        )}
                        <a
                            href={inviteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--platform-violet)] underline underline-offset-4 hover:text-[var(--platform-violet-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            {t('join')}
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-4 shrink-0 rtl:-rotate-90"
                            />
                        </a>
                    </div>
                    {!linked && (
                        <ol className="mt-1 max-w-2xl list-decimal ps-5 leading-6 marker:font-bold">
                            <li aria-live="polite">
                                {pending
                                    ? t('expiresAt', {
                                          time: new Intl.DateTimeFormat(locale, {
                                              timeStyle: 'medium',
                                          }).format(pending.expiresAt),
                                      })
                                    : t('generate')}
                            </li>
                            <li>{t.rich('instructions', { command, field: command })}</li>
                        </ol>
                    )}
                </div>
            </header>
            {pending && (
                <div className="border-t border-[var(--platform-line)] bg-[var(--platform-paper-strong)] px-4 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-3">
                        <code
                            dir="ltr"
                            data-sentry-mask=""
                            className="select-all break-all border border-dashed border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-2.5 font-mono text-base font-semibold"
                        >
                            {pending.code}
                        </code>
                        <Button type="button" className={primary} onClick={copy} disabled={!!busy}>
                            <Copy aria-hidden="true" />
                            {common('copyCode')}
                        </Button>
                    </div>
                </div>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--platform-line)] px-4 py-4 sm:px-6">
                {!pending && !linked && (
                    <Button
                        type="button"
                        className={primary}
                        onClick={() => update('POST')}
                        disabled={!!busy}
                        loading={busy === 'POST'}
                    >
                        <Link2 aria-hidden="true" />
                        {t('create')}
                    </Button>
                )}
                <Button asChild variant="outline" className={secondary}>
                    <a href={guideUrl} target="_blank" rel="noopener noreferrer">
                        {t('guide')} <ArrowUpRight className="rtl:-rotate-90" aria-hidden="true" />
                    </a>
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className={secondary}
                    onClick={() => update('GET')}
                    disabled={!!busy}
                    loading={busy === 'GET'}
                >
                    <RefreshCw aria-hidden="true" />
                    {t('check')}
                </Button>
                {(linked || pending) && (
                    <Button
                        type="button"
                        variant="ghost"
                        className={button}
                        onClick={() => update('DELETE')}
                        disabled={!!busy}
                        loading={busy === 'DELETE'}
                    >
                        {linked ? t('unlink') : common('cancel')}
                    </Button>
                )}
                <p
                    role="status"
                    className="basis-full text-[var(--platform-ink-muted)] empty:hidden"
                >
                    {notice}
                </p>
            </div>
            <div className="border-t border-[var(--platform-line)] px-4 py-4 leading-6 text-[var(--platform-ink-muted)] sm:px-6">
                <p>
                    {t.rich('description', { command, share: (text) => <strong>{text}</strong> })}
                </p>
                <p>{t.rich('commands', { command })}</p>
                <p className="mt-1 text-xs">{t('retention')}</p>
            </div>
        </section>
    );
}
