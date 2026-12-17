import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCanonicalUrl } from '@/lib/seo/canonical';
import { generateMetadata as generateSeoMetadata } from '@/lib/seo/metadata';
import { calendarLink } from '@/components/winter-warmup/calendar';
import { content } from '@/components/winter-warmup/content';
import {
    LanguageSwitch,
    LiveRound,
    RoundAction,
    RoundLink,
    RoundStatus,
    Scenery,
} from '@/components/winter-warmup/live-round';
import { calendarDate, competitionPath, rounds } from '@/components/winter-warmup/schedule';

type Props = { params: Promise<{ locale: string }> };

// The first response already points at the right round, even without JavaScript.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    if (locale !== 'ro' && locale !== 'en') notFound();
    return {
        ...generateSeoMetadata({
            locale,
            title: 'ONIA Winter-Warmup 2026 | MLCompete',
            description: content[locale].description,
            canonicalUrl: getCanonicalUrl('/winter-warmup', locale),
            image: '/winter-warmup/share.png',
        }),
        icons: { icon: '/winter-warmup/icon.png' },
    };
}

export default async function WinterWarmupPage({ params }: Props) {
    const { locale } = await params;
    if (locale !== 'ro' && locale !== 'en') notFound();
    const ro = locale === 'ro';
    const copy = content[locale];
    const now = Date.now();
    const dates = calendarDate(locale);
    const fullDates = calendarDate(locale, true);
    const olympiad = ro
        ? 'Olimpiada Națională de Inteligență Artificială'
        : 'Romanian National Olympiad in Artificial Intelligence';

    return (
        <LiveRound locale={locale} initialTime={now}>
            <Scenery />
            <a className="skip" href="#continut">
                {ro ? 'Sari la conținut' : 'Skip to content'}
            </a>
            <header className="masthead">
                <div className="shell masthead-inner">
                    <a
                        className="wordmark"
                        href="#sus"
                        aria-label={
                            ro
                                ? 'ONIA Winter-Warmup, la începutul paginii'
                                : 'ONIA Winter-Warmup, back to top'
                        }
                    >
                        <img src="/winter-warmup/onia.png" alt="ONIA" width="94" height="31" />
                        <span>Winter-Warmup</span>
                    </a>
                    <nav aria-label={ro ? 'Navigare principală' : 'Main navigation'}>
                        <a href="#runde">{ro ? 'Runde' : 'Rounds'}</a>
                        <a href="#participare">{ro ? 'Participare' : 'How to join'}</a>
                        <a href="#intrebari">{ro ? 'Întrebări' : 'FAQ'}</a>
                        <LanguageSwitch locale={locale} />
                        <RoundLink className="nav-cta">{ro ? 'Înscrie-te' : 'Join now'}</RoundLink>
                    </nav>
                </div>
            </header>
            <main id="continut">
                <section className="hero shell" id="sus" aria-labelledby="titlu">
                    <div className="hero-copy">
                        <div className="kicker hero-kicker">
                            <span className="pixel" aria-hidden="true" />
                            {fullDates.formatRange(
                                rounds[0].start,
                                rounds[rounds.length - 1].end - 1,
                            )}
                        </div>
                        <h1 id="titlu">
                            Winter-<span>Warmup</span>
                        </h1>
                        <p className="hero-lede">
                            {ro ? (
                                <>
                                    Patru runde online de inteligență artificială pentru{' '}
                                    <strong>elevi și studenți</strong>.
                                </>
                            ) : (
                                <>
                                    Four online AI rounds for{' '}
                                    <strong>school and university students</strong>.
                                </>
                            )}
                        </p>
                        <div className="hero-actions">
                            <RoundLink className="button button-primary">
                                {ro ? 'Intră în competiție' : 'Enter the competition'}
                            </RoundLink>
                            <a className="button button-secondary" href="#runde">
                                {ro ? 'Vezi rundele' : 'See the rounds'}
                            </a>
                        </div>
                        <RoundStatus />
                    </div>
                </section>

                <section className="format" aria-labelledby="format-title">
                    <div className="shell format-inner">
                        <div className="format-copy">
                            <p className="kicker">
                                {ro ? 'Cum e construit concursul' : 'How it works'}
                            </p>
                            <h2 id="format-title">
                                {ro ? 'De la date la decizii.' : 'From data to decisions.'}
                            </h2>
                            <p>
                                {ro
                                    ? 'Începi cu valori lipsă și prognoze meteo, apoi lucrezi cu măsurători, comenzi și senzori. Ultima rundă te duce până la un robot care învață să iasă dintr-un depozit.'
                                    : 'Start with missing values and weather forecasts, then work with measurements, orders and sensors. In the final round, help a robot learn to find its way out of a warehouse.'}
                            </p>
                        </div>
                        <dl className="format-facts">
                            {copy.facts.map(([title, detail]) => (
                                <div key={title}>
                                    <dt>{title}</dt>
                                    <dd>{detail}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>

                <section className="rounds shell" id="runde" aria-labelledby="program-title">
                    <div className="section-heading">
                        <div>
                            <p className="kicker">
                                {ro ? 'Programul competiției' : 'Competition schedule'}
                            </p>
                            <h2 id="program-title">
                                {ro ? 'Cele patru runde' : 'The four rounds'}
                            </h2>
                        </div>
                        <p className="section-note">
                            {ro
                                ? 'Fiecare rundă începe luni la 00:00 și se încheie duminică la 23:59, ora României.'
                                : 'Each round starts on Monday at 00:00 and ends on Sunday at 23:59, Bucharest time (UTC+2).'}
                        </p>
                    </div>
                    <div className="schedule">
                        <nav
                            className="round-tabs"
                            aria-label={ro ? 'Mergi la o rundă' : 'Go to a round'}
                        >
                            {rounds.map((round, i) => (
                                <a key={round.id} href={`#runda-${i + 1}`}>
                                    <b>0{i + 1}</b>
                                    <span>
                                        <strong>{round[locale]}</strong>
                                        <small>
                                            {dates.formatRange(round.start, round.end - 1)}
                                        </small>
                                    </span>
                                    <i aria-hidden="true" />
                                </a>
                            ))}
                        </nav>
                        <div className="round-panels">
                            {rounds.map((round, i) => {
                                const preview = copy.previews[round.id];
                                return (
                                    <article
                                        className="round-panel"
                                        key={round.id}
                                        id={`runda-${i + 1}`}
                                        aria-labelledby={`round-name-${i + 1}`}
                                    >
                                        <div className="round-image">
                                            <img
                                                src={`/winter-warmup/${round.image}.webp`}
                                                alt={preview.alt}
                                                width="850"
                                                height="460"
                                                loading="lazy"
                                            />
                                        </div>
                                        <div className="round-content">
                                            <p className="kicker">
                                                {ro ? 'Runda' : 'Round'} {i + 1} ·{' '}
                                                {fullDates.formatRange(round.start, round.end - 1)}
                                            </p>
                                            <h3 id={`round-name-${i + 1}`}>{round[locale]}</h3>
                                            <p>{preview.text}</p>
                                            <ul>
                                                {preview.hints.map((hint) => (
                                                    <li key={hint}>{hint}</li>
                                                ))}
                                            </ul>
                                            <div className="round-actions">
                                                <a
                                                    className="button button-secondary"
                                                    href={competitionPath(locale, i)}
                                                >
                                                    {ro ? 'Deschide runda' : 'Open round'} {i + 1}
                                                </a>
                                                <RoundAction
                                                    index={i}
                                                    calendar={calendarLink(locale, i, now)}
                                                />
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section className="participation" id="participare" aria-labelledby="join-title">
                    <div className="shell">
                        <div className="section-heading join-heading">
                            <div>
                                <h2 id="join-title">{ro ? 'Cum participi' : 'How to join'}</h2>
                                <p>
                                    {ro
                                        ? 'Concursul se desfășoară online, pe MLCompete.'
                                        : 'The competition takes place online on MLCompete.'}
                                </p>
                            </div>
                            <RoundLink className="button button-primary">
                                {ro ? 'Intră pe MLCompete' : 'Go to MLCompete'}
                            </RoundLink>
                        </div>
                        <ol className="join-steps">
                            {copy.steps.map(([title, detail], i) => (
                                <li key={title}>
                                    <span>0{i + 1}</span>
                                    <strong>{title}</strong>
                                    <p>{detail}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section className="faq shell" id="intrebari" aria-labelledby="faq-title">
                    <div className="section-heading">
                        <div>
                            <p className="kicker">
                                {ro ? 'Înainte să începi' : 'Before you start'}
                            </p>
                            <h2 id="faq-title">
                                {ro ? 'Întrebări frecvente' : 'Frequently asked questions'}
                            </h2>
                        </div>
                    </div>
                    <div className="faq-list">
                        {copy.questions.map(([question, answer]) => (
                            <details key={question}>
                                <summary>{question}</summary>
                                <p>{answer}</p>
                            </details>
                        ))}
                        <details>
                            <summary>
                                {ro
                                    ? 'Unde pot exersa și afla noutățile ONIA?'
                                    : 'Where can I practise and get ONIA news?'}
                            </summary>
                            <p>
                                {ro ? 'Găsești ' : 'Find '}
                                <a href={`/${locale}/problems`}>
                                    {ro
                                        ? 'probleme de antrenament pe MLCompete'
                                        : 'practice problems on MLCompete'}
                                </a>
                                {ro ? ', materiale pe ' : ', learning materials on '}
                                <a href="https://ai-academia.ro/">Academia AI</a>
                                {ro ? ' și noutăți pe ' : ' and news on the '}
                                <a href="https://olimpiada-ai.ro/whatsapp">
                                    {ro ? 'canalul WhatsApp ONIA' : 'ONIA WhatsApp channel'}
                                </a>
                                .
                            </p>
                        </details>
                    </div>
                </section>

                <section className="finale shell" aria-labelledby="final-title">
                    <div className="finale-banner">
                        <img
                            src="/winter-warmup/team.webp"
                            alt={
                                ro
                                    ? 'O echipă de tineri lucrează împreună la un proiect de robotică'
                                    : 'A team of students working on a robotics project'
                            }
                            width="680"
                            height="510"
                            loading="lazy"
                        />
                        <div className="finale-copy">
                            <p className="kicker">{olympiad}</p>
                            <h2 id="final-title">
                                {ro ? 'Creștem' : 'We grow'}
                                <br />
                                <em>{ro ? 'campioni.' : 'champions.'}</em>
                            </h2>
                            <p>
                                {ro
                                    ? 'Începe cu o problemă. Testează o idee.'
                                    : 'Start with a problem. Test an idea.'}
                                <br />
                                {ro ? 'Învață din fiecare rundă.' : 'Learn from every round.'}
                            </p>
                            <RoundLink className="button button-primary">
                                {ro ? 'Alege o rundă' : 'Choose a round'}
                            </RoundLink>
                        </div>
                    </div>
                </section>
            </main>
            <footer>
                <div className="shell footer-meta">
                    <a href="https://olimpiada-ai.ro">{olympiad}</a>
                    <a href="mailto:contact@olimpiada-ai.ro">contact@olimpiada-ai.ro</a>
                </div>
                <div className="footer-band">
                    <img
                        src="/winter-warmup/partners.webp"
                        alt={ro ? 'Organizatori și parteneri ONIA' : 'ONIA organisers and partners'}
                        width="1581"
                        height="164"
                        loading="lazy"
                    />
                </div>
            </footer>
        </LiveRound>
    );
}
