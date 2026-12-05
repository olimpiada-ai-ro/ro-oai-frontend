import { ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { LegalDocumentShell, noticeEmail } from './legal-document-shell';
import { Locale } from '@/lib/types';
import { PrivacyRO } from './privacy-ro';
import { PrivacyEN } from './privacy-en';

interface PrivacyContentProps {
    locale: Locale;
}

export default async function PrivacyContent({ locale }: PrivacyContentProps) {
    const isRomanian = locale === 'ro';
    const isEnglish = locale === 'en';
    const t = await getTranslations({ locale, namespace: 'legal' });

    return (
        <LegalDocumentShell
            title={t('privacy.title')}
            description={t('privacy.description')}
            eyebrow={t('privacy.eyebrow')}
            icon={ShieldCheck}
            contentLanguage={isRomanian ? 'ro' : 'en'}
            englishNotice={
                isRomanian || isEnglish ? null : t.rich('englishNotice', { email: noticeEmail })
            }
        >
            {isRomanian ? <PrivacyRO /> : <PrivacyEN />}
        </LegalDocumentShell>
    );
}
