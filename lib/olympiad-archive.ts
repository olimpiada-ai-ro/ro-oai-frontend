// A curated reading order for completed public rounds. Publication languages of
// the round and of each exercise can differ, especially at the county stage.
export const exams = ['onia', 'ioai'] as const;
export type Exam = (typeof exams)[number];
export type ArchiveLanguage = 'en' | 'ro';

export function olympiadArchive(exam: Exam, language: ArchiveLanguage) {
    const ro = language === 'ro';
    const t = (romanian: string, english: string) => (ro ? romanian : english);
    function problem(id: number, name: string, focus: string, locale: ArchiveLanguage = language) {
        return { name, focus, locale, href: `/${locale}/problems/${id}` };
    }
    function round(
        id: number,
        title: string,
        tip: string,
        problems: ReturnType<typeof problem>[],
        locale: ArchiveLanguage = language,
    ) {
        return { id, title, tip, problems, locale, href: `/${locale}/competitions/${id}` };
    }

    if (exam === 'ioai') {
        return {
            title: t(
                'Probleme IOAI 2026 și 2025 pentru antrenament',
                'IOAI 2026 problems and 2025 practice archive',
            ),
            description: t(
                'Exersează pentru Olimpiada Internațională de Inteligență Artificială cu adaptări ale probelor din 2026, simulări și probleme din 2025.',
                'Practice for the International Olympiad in Artificial Intelligence with IOAI 2026 task adaptations, original mock rounds and problems from 2025.',
            ),
            advice: t(
                'Încearcă mai întâi varianta cu oracol determinist a problemei John Wilkins. Scrie câte posibilități rămân după fiecare răspuns. Ce întrebare ar împărți lista în două părți cât mai egale?',
                'Start with the deterministic version of John Wilkins. After each answer, write down how many possibilities remain. Which question would split that list as evenly as possible?',
            ),
            rounds: [
                round(
                    26,
                    t('IOAI 2026 · Adaptări Home Task', 'IOAI 2026 · Home Task adaptations'),
                    t(
                        'La NightWatch, măsoară separat precizia pe sunetele vechi după ce adaugi o clasă nouă. Ce pierde modelul când învață ceva nou?',
                        'In NightWatch, measure accuracy on the old sounds again after adding a new class. Which sounds does the model start to confuse?',
                    ),
                    [
                        problem(300, 'NightWatch', t('Doar fișierul de predicții', 'Output only')),
                        problem(
                            302,
                            'NightWatch',
                            t('Clasificare audio incrementală', 'Incremental audio classification'),
                        ),
                        problem(
                            304,
                            t('Academia de livrări robotizate', 'Robot Delivery Academy'),
                            t('Învață din demonstrații', 'Learn from demonstrations'),
                        ),
                        problem(
                            306,
                            t(
                                'Limbajul analitic al lui John Wilkins',
                                'The Analytical Language of John Wilkins',
                            ),
                            t('Oracol determinist', 'Deterministic oracle'),
                        ),
                        problem(
                            308,
                            t(
                                'Limbajul analitic al lui John Wilkins',
                                'The Analytical Language of John Wilkins',
                            ),
                            t('Întrebări adaptive', 'Adaptive questions'),
                        ),
                    ],
                ),
                round(
                    31,
                    t('Ziua 1 · Antrenament', 'Day 1 practice'),
                    t(
                        'Adaptări după problemele publicate pentru prima zi. Deschide runda și alege Find the Order, Robot Chasing sau Potato.',
                        'Adapted from the published day 1 tasks. Open the round to choose Find the Order, Robot Chasing or Potato.',
                    ),
                    [],
                ),
                round(
                    32,
                    t('Ziua 2 · Antrenament', 'Day 2 practice'),
                    t(
                        'Adaptări după probele din ziua a doua. În rundă găsești Double Agent Dilemma, Ghost of the Machine și IOAI Field.',
                        'Adapted from the published day 2 tasks. The round includes Double Agent Dilemma, Ghost of the Machine and IOAI Field.',
                    ),
                    [],
                ),
                round(
                    27,
                    t('Simulare individuală', 'Individual mock contest'),
                    t(
                        'Probleme originale de antrenament. La prima problemă, ascultă un fragment și notează toate sunetele care se suprapun. Câte ai pierde dacă ai păstra o singură etichetă?',
                        'Original practice tasks. Listen to a clip from the first problem and list the sounds that overlap. How many would you miss if you kept just one label?',
                    ),
                    [
                        problem(
                            310,
                            t('Peisaje sonore de noapte', 'Nightwatch Soundscapes'),
                            t('Sunete simultane', 'Overlapping sounds'),
                        ),
                        problem(
                            312,
                            t('Curierul Rezilient', 'Courier Recovery'),
                            t('Revenirea pe traseu', 'Route recovery'),
                        ),
                        problem(
                            314,
                            t('Transmițătoare silențioase', 'Silent Transmitters'),
                            t('Identificarea emițătorului', 'Transmitter identification'),
                        ),
                    ],
                ),
                round(
                    28,
                    t('Antrenament avansat', 'Advanced practice'),
                    t(
                        'Exerciții originale. Pentru Ecouri în schimbare, ține deoparte o categorie întreagă de sunete și verifică dacă modelul își dă seama că nu a mai întâlnit-o.',
                        'Original exercises. For Echoes under Drift, hold out an entire sound category and check whether your model recognises it as unfamiliar.',
                    ),
                    [
                        problem(
                            316,
                            t('Ecouri în schimbare', 'Echoes under Drift'),
                            t('Sunete necunoscute', 'Unfamiliar sounds'),
                        ),
                        problem(
                            318,
                            t('Labirintul Oracolului Zgomotos', 'Noisy Oracle Labyrinth'),
                            t('Decizii cu răspunsuri incerte', 'Decisions under uncertainty'),
                        ),
                        problem(
                            320,
                            'Fleet Recovery',
                            t('Coordonarea roboților', 'Robot coordination'),
                        ),
                    ],
                ),
                round(
                    9,
                    t('Probleme IOAI 2025', 'IOAI 2025 problems'),
                    t(
                        'Pentru picturi, antrenează prima versiune doar pe exemplele etichetate. Păstrează același set de validare când adaugi predicții pentru picturile fără etichetă.',
                        'For the paintings, train on labelled examples first. Keep the validation set fixed when you add predicted labels for the remaining paintings.',
                    ),
                    [
                        problem(
                            71,
                            t(
                                'Autentificarea picturilor antice',
                                'Authentication of Ancient Pictures',
                            ),
                            t('Învățare semi-supervizată', 'Semi-supervised learning'),
                        ),
                        problem(
                            73,
                            t('Potrivirea pictogramelor toaletei', 'Toilet Sign Matching'),
                            t('Căutare după imagine', 'Image retrieval'),
                        ),
                        problem(
                            282,
                            'Chameleon',
                            t(
                                'Ordonarea cuvintelor după indicii vizuale',
                                'Rank words using visual clues',
                            ),
                            'ro',
                        ),
                    ],
                ),
            ],
        };
    }

    const grades = (junior: boolean) =>
        junior ? t('clasele IX–X', 'grades 9–10') : t('clasele XI–XII', 'grades 11–12');
    const local = (junior: boolean) =>
        round(
            junior ? 11 : 12,
            t('Etapa locală', 'Local round') + ' · ' + grades(junior),
            junior
                ? t(
                      'Înainte de a număra muzeele, verifică ce reprezintă un rând și dacă un muzeu poate apărea de două ori.',
                      'Before counting museums, check what a row represents and whether a museum can appear twice.',
                  )
                : t(
                      'La problema de telecom, compară prima clasificare cu o regulă simplă care prezice mereu clasa cea mai frecventă.',
                      'For telecom customers, compare your first classifier with a rule that always predicts the most common class.',
                  ),
            [
                problem(
                    junior ? 92 : 93,
                    t('Muzeele din România', 'Museums in Romania'),
                    t('Explorarea datelor', 'Exploratory data analysis'),
                ),
                problem(
                    junior ? 94 : 95,
                    t('Clienți telecom', 'Telecom customers'),
                    t('Cine renunță la abonament?', 'Predict customer churn'),
                ),
            ],
        );
    const national = (junior: boolean) =>
        round(
            junior ? 17 : 18,
            t('Etapa națională', 'National round') + ' · ' + grades(junior),
            junior
                ? t(
                      'La Tastatura defectă, vizualizează câteva perechi imagine–text înainte de a alege cum codifici caracterele.',
                      'In the keyboard problem, inspect a few image and text pairs before choosing how to encode characters.',
                  )
                : t(
                      'Când reduci prejudecățile de gen în CLIP, verifică dacă imaginile se mai potrivesc la fel de bine cu descrierile.',
                      'For CLIP, track how well images still match their captions as you reduce gender bias.',
                  ),
            [
                problem(
                    junior ? 240 : 242,
                    'Fantoma din Mașinărie',
                    t('Detectarea defecțiunilor pe servere', 'Server fault detection'),
                    'ro',
                ),
                problem(
                    junior ? 244 : 246,
                    'Tastatura defectă',
                    t('Recunoașterea textului din imagini', 'Recognise text in images'),
                    'ro',
                ),
                problem(
                    junior ? 248 : 250,
                    'Gender biases shall not pass',
                    t('Reducerea prejudecăților de gen în CLIP', 'Reduce gender bias in CLIP'),
                    'ro',
                ),
            ],
            'ro',
        );
    return {
        title: t('Subiecte ONIA 2026 pe etape și clase', 'ONIA 2026 problems by round and grade'),
        description: t(
            'Probleme de la Olimpiada Națională de Inteligență Artificială pentru clasele IX–XII, de la etapa locală și județeană până la națională și selecția lotului.',
            'Practice Romanian AI Olympiad problems for grades 9–12. Choose a local, county or national round, or try the team selection tasks.',
        ),
        advice: t(
            'Te pregătești pentru etapa județeană (OJIA)? Alege grupa ta. Rezolvă mai întâi cerințele care țin de numărare și grupare. Verifică manual un exemplu, apoi încearcă prima predicție.',
            'Preparing for the county round? Pick your grade group. Start with the counting and grouping questions and check one example by hand before making a prediction.',
        ),
        rounds: [
            round(
                14,
                t('Etapa județeană · ', 'County round · ') + grades(true),
                t(
                    'La Roboți în labirint, desenează două trasee de aceeași lungime. Câte celule distincte vizitează fiecare robot? Încearcă această diferență ca trăsătură pentru clasificare.',
                    'In Robots in the Maze, sketch two routes of the same length. How many distinct cells does each robot visit? Try that count as a classification feature.',
                ),
                [
                    problem(
                        188,
                        'Fire Distinguisher',
                        t(
                            'Senzori auto și scoruri de anomalie',
                            'Vehicle sensors and anomaly scores',
                        ),
                    ),
                    problem(
                        198,
                        t('Roboți în labirint', 'Robots in the Maze'),
                        t(
                            'Clasificarea strategiilor de explorare',
                            'Classify exploration strategies',
                        ),
                    ),
                ],
                'ro',
            ),
            round(
                15,
                t('Etapa județeană · ', 'County round · ') + grades(false),
                t(
                    'La Scântei, marchează punctele din două momente consecutive pe același grafic, în culori diferite. Poți estima poziția următoare dacă viteza rămâne constantă?',
                    'For Sparks, plot two consecutive frames in different colours on the same axes. Where would each drone appear next if its velocity stayed constant?',
                ),
                [
                    problem(
                        200,
                        t('Scântei', 'Sparks'),
                        t('Traiectorii de drone', 'Drone trajectories'),
                    ),
                    problem(
                        202,
                        t('Misiunea Juditis', 'Juditis Mission'),
                        t('Regresie și clasificare binară', 'Regression and binary classification'),
                    ),
                ],
                'ro',
            ),
            local(true),
            local(false),
            national(true),
            national(false),
            round(
                23,
                t('Selecția lotului · Proba 1', 'Team selection · Round 1'),
                t(
                    'La Video Shazam, alege un fragment audio scurt și compară primele trei potriviri. Ce au în comun cele care induc modelul în eroare?',
                    'For Video Shazam, choose a short audio clip and compare the top three matches. What do the false matches have in common?',
                ),
                [
                    problem(
                        266,
                        'Legenda lui Algorel',
                        t('Tipare în programe', 'Programming patterns'),
                        'ro',
                    ),
                    problem(
                        268,
                        'Video Shazam',
                        t('Potrivire audio-video', 'Audio to video matching'),
                        'ro',
                    ),
                    problem(
                        270,
                        'Vânătorul de Glitch-uri 2',
                        t('Detectarea artefactelor', 'Artefact detection'),
                        'ro',
                    ),
                ],
                'ro',
            ),
            round(
                24,
                t('Selecția lotului · Proba 2', 'Team selection · Round 2'),
                t(
                    'La Puzzle, testează mai întâi cum alegi vecinul unei singure piese. Păstrează și a doua opțiune pentru cazurile în care două piese par la fel de potrivite.',
                    'For Puzzle, first pick a neighbour for a single piece. Keep the runner-up too, so you can inspect cases where two choices look equally good.',
                ),
                [
                    problem(274, 'Roboții vorbăreți', t('Analiză audio', 'Audio analysis'), 'ro'),
                    problem(
                        276,
                        'Arhiva contradicțiilor',
                        t('Clasificarea afirmațiilor', 'Claim classification'),
                        'ro',
                    ),
                    problem(
                        278,
                        'Puzzle',
                        t('Reconstrucție din fragmente', 'Reconstruction from pieces'),
                        'ro',
                    ),
                ],
                'ro',
            ),
        ],
    };
}
