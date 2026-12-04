import { ScrollText } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { LegalDocumentShell, noticeEmail } from './legal-document-shell';
import { Locale } from '@/lib/types';
import { TermsRO } from './terms-ro';
import { TermsEN } from './terms-en';

interface TermsContentProps {
    locale: Locale;
}

export default async function TermsContent({ locale }: TermsContentProps) {
    const isRomanian = locale === 'ro';
    const isEnglish = locale === 'en';
    const t = await getTranslations({ locale, namespace: 'legal' });
    const privacyHref = `/${locale}/privacy`;

    return (
        <LegalDocumentShell
            title={t('terms.title')}
            description={t('terms.description')}
            eyebrow={t('terms.eyebrow')}
            icon={ScrollText}
            contentLanguage={isRomanian ? 'ro' : 'en'}
            englishNotice={
                isRomanian || isEnglish ? null : t.rich('englishNotice', { email: noticeEmail })
            }
        >
            {isRomanian ? (
                <TermsRO privacyHref={privacyHref} />
            ) : (
                <TermsEN privacyHref={privacyHref} />
            )}
        </LegalDocumentShell>
    );
}
