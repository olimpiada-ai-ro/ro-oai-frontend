// Public copy for the two editions of the landing page. Keep previews independent
// of the task packages, including before a round opens.
export const content = {
    ro: {
        description:
            'ONIA Winter-Warmup 2026. Patru runde online de inteligență artificială pentru elevi și studenți, între 7 decembrie 2026 și 3 ianuarie 2027.',
        facts: [
            ['Patru runde', 'Câte o temă nouă în fiecare săptămână.'],
            ['Ritm propriu', 'Rezolvi în ordinea pe care o alegi, până duminică seara.'],
            ['Feedback după evaluare', 'Vezi punctajul și poți reveni cu o soluție mai bună.'],
        ],
        previews: {
            37: {
                alt: 'Un fulg de zăpadă pe un tricot roșu',
                text: 'În atelierul de iarnă, etichetele s-au încurcat, unele valori lipsesc, iar stațiile meteo dau prognoze diferite.',
                hints: [
                    'Pune datele și etichetele în ordine.',
                    'Compară prognozele meteo.',
                    'Descoperă regulile unui arbore de decizie.',
                ],
            },
            38: {
                alt: 'Brad din componente electronice și LED-uri roșii',
                text: 'Sera, stația de monitorizare și depozitul frigorific trimit măsurători la laboratorul de sub brad.',
                hints: [
                    'Ordonează etichetele și adu valorile la aceeași scară.',
                    'Află ce senzori se mișcă împreună.',
                    'Depistează din timp o defecțiune.',
                ],
            },
            39: {
                alt: 'Cadouri roșii, luminate de o ghirlandă caldă',
                text: 'În săptămâna Crăciunului, centrul de curierat a pierdut câteva valori. Atelierul caută măsurătoarea care contează.',
                hints: [
                    'Estimează ce comenzi riscă să întârzie.',
                    'Alege rezervările care merită confirmate.',
                    'Verifică ce loturi trec de controlul calității.',
                ],
            },
            40: {
                alt: 'Brațe robotice portocalii pe o linie de producție',
                text: 'În seara de Anul Nou, ai provocări de la măsurătorile din clădire până la un robot aflat în depozit.',
                hints: [
                    'Interpretează datele senzorilor și grupează documentele după profil.',
                    'Verifică dacă energia ajunge până la destinație.',
                    'Antrenează un robot să iasă din depozit și să adune cristale.',
                ],
            },
        },
        steps: [
            ['Conectează-te', 'Intră cu contul tău MLCompete și alege o rundă.'],
            [
                'Rezolvă problemele',
                'Le poți aborda în orice ordine. Respectă formatul de trimitere din fiecare enunț.',
            ],
            [
                'Trimite și revino',
                'În modul Casual vezi scorul după evaluare. În clasament contează cel mai bun scor pe problemă.',
            ],
        ],
        questions: [
            [
                'Cui i se adresează Winter-Warmup?',
                'Concursul online este pentru elevi și studenți interesați de inteligență artificială. Intri în rundă cu contul tău MLCompete.',
            ],
            [
                'În ce ordine rezolv problemele?',
                'În ordinea pe care o alegi. Citește enunțul și formatul de trimitere înainte să încarci fiecare soluție.',
            ],
            [
                'Pot trimite mai multe versiuni ale soluției?',
                'Da. În modul Casual vezi punctajul după evaluare, iar în clasament rămâne cel mai bun punctaj pe problema respectivă, obținut în timpul rundei.',
            ],
            [
                'Când se închid trimiterile?',
                'Fiecare rundă se încheie duminică la 23:59, ora României. Ultima se termină pe 3 ianuarie 2027.',
            ],
        ],
    },
    en: {
        description:
            'ONIA Winter-Warmup 2026. Four online AI rounds for school and university students, from 7 December 2026 to 3 January 2027. Join on MLCompete.',
        facts: [
            ['Four rounds', 'A new theme every week.'],
            ['Your own pace', 'Solve the problems in any order until Sunday night.'],
            [
                'Feedback on every submission',
                'Check your score and try again with an improved solution.',
            ],
        ],
        previews: {
            37: {
                alt: 'A snowflake on a red knit pattern',
                text: 'The labels in the winter workshop got mixed up, some values are missing and the weather stations disagree.',
                hints: [
                    'Sort out the data and labels.',
                    'Compare weather forecasts.',
                    'Discover the rules a decision tree learned.',
                ],
            },
            38: {
                alt: 'A Christmas tree made of electronic components and red LEDs',
                text: 'The greenhouse, monitoring station and cold storage facility send readings to the lab under the tree.',
                hints: [
                    'Sort the labels and bring the readings to a common scale.',
                    'Find out which sensors change together.',
                    'Spot a fault before anything breaks.',
                ],
            },
            39: {
                alt: 'Red gifts under warm holiday lights',
                text: 'It’s Christmas week. The delivery centre has lost some data, and the workshop needs to know which measurement matters.',
                hints: [
                    'Estimate which orders might arrive late.',
                    'Choose which bookings to confirm.',
                    'Check which batches pass quality control.',
                ],
            },
            40: {
                alt: 'Orange robotic arms on a production line',
                text: 'On New Year’s Eve, your challenges take you from readings across the building to a robot in the warehouse.',
                hints: [
                    'Interpret sensor readings and group similar documents.',
                    'Check whether there’s enough energy to reach the destination.',
                    'Train a robot to leave the warehouse and collect crystals.',
                ],
            },
        },
        steps: [
            ['Sign in', 'Use your MLCompete account and choose a round.'],
            [
                'Solve problems',
                'Work in any order. Follow the submission format in each problem statement.',
            ],
            [
                'Submit and try again',
                'In Casual mode, you see your score after evaluation. Your best score on each problem counts towards the leaderboard.',
            ],
        ],
        questions: [
            [
                'Who can take part in Winter-Warmup?',
                'The online contest is for school and university students interested in AI. Join a round with your MLCompete account.',
            ],
            [
                'Which problem should I solve first?',
                'Start wherever you like. Read the problem statement and check the submission format before uploading each solution.',
            ],
            [
                'Can I submit more than one solution?',
                'Yes. In Casual mode, you see your score after each evaluation. The leaderboard keeps your highest score on each problem during the round.',
            ],
            [
                'When do submissions close?',
                'Each round ends on Sunday at 23:59 Bucharest time (UTC+2). The last round closes on 3 January 2027.',
            ],
        ],
    },
} as const;
