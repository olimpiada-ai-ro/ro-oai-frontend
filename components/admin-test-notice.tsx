import { FlaskConical } from 'lucide-react';
import { useLocale } from 'next-intl';

/** Use English for interface languages other than Romanian. */
export function AdminTestBadge() {
    const ro = useLocale() === 'ro';
    return (
        <span
            lang={ro ? 'ro' : 'en'}
            className="inline-flex items-center gap-1 border border-[var(--platform-violet)]/40 bg-[var(--platform-violet)]/10 px-2 py-1 font-sans text-xs font-bold text-[var(--platform-violet)]"
        >
            <FlaskConical className="size-4" aria-hidden="true" />
            {ro ? 'Test ADMIN' : 'Admin test'}
        </span>
    );
}

export function AdminTestNotice() {
    const ro = useLocale() === 'ro';
    return (
        <aside
            lang={ro ? 'ro' : 'en'}
            className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-s-4 border-[var(--platform-violet)] bg-[var(--platform-paper-strong)] px-4 py-3 text-sm text-[var(--platform-ink)]"
        >
            <AdminTestBadge />
            <span>
                {ro
                    ? 'Doar administratorii globali pot vedea trimiterile tale de test și scorurile lor. Testele nu contează în clasament sau în statistici.'
                    : 'Only global administrators can see your test submissions and scores. Tests do not count towards leaderboards or statistics.'}
            </span>
        </aside>
    );
}
