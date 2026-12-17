/**
 * These are hand-picked, previously published exercises with statements in both languages.
 * Keep the order pedagogical. New competitions and the user's private catalog must never
 * supply the next exercise. Both languages use the same exercise, example and result.
 */
export type PracticeLocale = 'ro' | 'en';
type Text = Record<PracticeLocale, string>;

const text = (ro: string, en: string): Text => ({ ro, en });

function task(id: number, title: Text, focus: Text) {
    return { id, title, focus };
}

type Guide = {
    topic: string;
    label: Text;
    title: Text;
    description: Text;
    heading: Text;
    intro: Text;
    example: Text;
    setup: Text;
    code: string;
    result: string;
    explanation: Text;
    checks: { question: Text; answer: Text }[];
    tasks: ReturnType<typeof task>[];
    lesson: { course: string; slug: string; name: Text };
};

export const PRACTICE_GUIDES: Guide[] = [
    {
        topic: 'machine-learning',
        label: text('Primul CSV', 'First CSV'),
        title: text(
            'Machine learning pentru începători în Python',
            'Machine Learning Practice for Beginners',
        ),
        description: text(
            'Învață să pregătești un CSV în Python, apoi antrenează un model pe date meteo. Trei probleme gratuite pentru începători, cu evaluare automată.',
            'Build a CSV submission in Python, then train your first model on weather data. Try three free machine learning problems with automatic scoring.',
        ),
        heading: text('Prima trimitere în Python', 'Your first Python submission'),
        intro: text(
            'Ai descărcat datele unei probleme. Deschide întâi exemplul de trimitere. Ce identifică un rând? Ce coloană trebuie să completezi? Merită să verifici acest pas cu o regulă simplă, înainte să antrenezi un model.',
            'Once you have the dataset, open the sample submission. Which column identifies a row? Which one holds your prediction? Test the file format with a simple rule before you spend time training a model.',
        ),
        example: text('Două colete, două predicții', 'Two parcels, two predictions'),
        setup: text(
            'Un curier adaugă 5 minute pentru fiecare oprire. În acest exemplu, fișierul cerut are coloanele SampleID și minutes. Observă ordinea coletelor și zerourile de la începutul codurilor.',
            'A courier budgets 5 minutes per stop. Our example expects two columns, SampleID and minutes. Look at the order of the parcels and the leading zeros in their IDs.',
        ),
        code: `import csv
import sys

rows = [("009", 3), ("002", 1)]
out = csv.writer(sys.stdout)
out.writerow(["SampleID", "minutes"])
for parcel_id, stops in rows:
    out.writerow([parcel_id, stops * 5])`,
        result: 'SampleID,minutes\n009,15\n002,5',
        explanation: text(
            'Codul scrie CSV-ul pe ecran. Pentru un fișier, deschide submission.csv cu open("submission.csv", "w", newline="") și dă fișierul lui csv.writer. Înainte de încărcare, citește-l din nou și compară identificatorii cu cei din test. Fiecare problemă își precizează propriile coloane.',
            'The program prints the CSV. To save it, open submission.csv with open("submission.csv", "w", newline="") and pass the file to csv.writer. Read it back before uploading and compare its IDs with the test data. Follow the specific column names in each problem.',
        ),
        checks: [
            {
                question: text(
                    'Ce se întâmplă dacă transformi „009” în număr?',
                    'What happens if you convert “009” to a number?',
                ),
                answer: text(
                    'Obții 9. Pentru un identificator text ai pierdut două caractere. Păstrează codul ca șir și calculează doar cu numărul de opriri.',
                    'You get 9. That loses two characters from the text ID. Keep the ID as a string and use only the stop count in the calculation.',
                ),
            },
            {
                question: text(
                    'Ai două predicții și două rânduri în test. Ce mai verifici?',
                    'You have two predictions and two test rows. What else can go wrong?',
                ),
                answer: text(
                    'Un cod poate apărea de două ori în locul altuia. Compară fiecare pereche de coduri și verifică antetul. Pentru coletul 002 trebuie să rămână 5 minute.',
                    'One ID could occur twice while another is missing. Compare the IDs row by row and check the header. Parcel 002 must still have 5 minutes.',
                ),
            },
        ],
        tasks: [
            task(
                23,
                text('Din Celsius în Fahrenheit', 'Celsius to Fahrenheit'),
                text(
                    'Începe cu o formulă. Păstrează SampleID și verifică rotunjirea la două zecimale.',
                    'Start with a formula. Preserve SampleID and check the two decimal places.',
                ),
            ),
            task(
                374,
                text('Va ploua mâine?', 'Will it rain tomorrow?'),
                text(
                    'Urmează pașii din Colab, antrenează primul model și trimite predicțiile pentru evaluare automată.',
                    'Follow the Colab walkthrough, train your first model and submit its predictions for automatic scoring.',
                ),
            ),
            task(
                3,
                text('Florile Iris', 'Iris flower species'),
                text(
                    'Treci de la două răspunsuri posibile la trei specii. Compară valorile din coloana țintă cu predicțiile tale.',
                    'Move from two possible answers to three species. Check your predicted labels against the set of training labels.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-simulare',
            slug: 'control',
            name: text(
                'Fișierul pe care l-ai scris chiar se citește?',
                'Can you read back what you wrote?',
            ),
        },
    },
    {
        topic: 'data-exploration',
        label: text('Analiza datelor', 'Data exploration'),
        title: text(
            'Exerciții de analiză a datelor în Python',
            'Exploratory Data Analysis Exercises in Python',
        ),
        description: text(
            'Exersează analiza exploratorie în Python pe date despre biciclete, muzee și telecomunicații. Calculează procente și verifică valorile lipsă.',
            'Practise exploratory data analysis in Python. Check missing values and group averages on datasets about bikes, museums and telecom customers.',
        ),
        heading: text('Ce numără fiecare rând?', 'What does each row count?'),
        intro: text(
            'La un atelier, aceeași bicicletă poate apărea în mai multe vizite. Dacă vrei să afli câte biciclete au avut nevoie de reparații, începe prin a identifica bicicleta. Dacă vrei să planifici timpul mecanicului, te interesează vizitele.',
            'At a workshop, one bike can appear in several visits. To count bikes needing repairs, start with the bike ID. To plan the mechanic’s time, count visits. The same file can answer both questions.',
        ),
        example: text('Durata medie a unei vizite', 'Average time per visit'),
        setup: text(
            'Avem patru vizite. La una lipsește durata, iar alta a fost anulată și a durat zero minute. Calculează media duratelor înregistrate.',
            'We have four visits. One duration is missing. Another visit was cancelled and took zero minutes. Find the mean of the recorded durations.',
        ),
        code: `visits = [("A", 12), ("B", None),
          ("A", 18), ("C", 0)]
known = [m for bike, m in visits
         if m is not None]
print(len(known), sum(known) / len(known))`,
        result: '3 10.0',
        explanation: text(
            'Împarți 30 de minute la trei observații. Un filtru de forma „if m” ar elimina și valoarea zero. Ai obține 15 minute și ai răspunde la o altă întrebare, cea despre vizitele cu durată pozitivă.',
            'The three recorded visits total 30 minutes. A filter like “if m” also drops the zero. You would get 15 minutes, the average for visits with a positive duration.',
        ),
        checks: [
            {
                question: text(
                    'Ce procent din vizite au durata cunoscută?',
                    'What percentage of visits have a known duration?',
                ),
                answer: text(
                    'Trei din patru, adică 75%. Bicicleta A apare de două ori pentru că a avut două vizite.',
                    'Three out of four, or 75%. Bike A appears twice because it came in twice.',
                ),
            },
            {
                question: text(
                    'Dar ce procent din biciclete au cel puțin o durată cunoscută?',
                    'What percentage of bikes have at least one recorded duration?',
                ),
                answer: text(
                    'A și C din cele trei biciclete, aproximativ 66,7%. Numără identificatorii unici atât la numărător, cât și la numitor.',
                    'A and C out of three bikes, about 66.7%. Count distinct IDs in both the numerator and denominator.',
                ),
            },
        ],
        tasks: [
            task(
                396,
                text('Valori lipsă în atelierul de biciclete', 'Bike workshop missing data lab'),
                text(
                    'Numără separat valorile lipsă și zerourile. Compară completarea cu media și cu mediana.',
                    'Count missing entries and zeros separately. Compare mean and median imputation.',
                ),
            ),
            task(
                92,
                text('Muzeele din România', 'Museums in Romania'),
                text(
                    'Urmărește ce câmpuri sunt completate pentru fiecare muzeu. Verifică manual un rând înainte să agregi datele.',
                    'Inspect which fields each museum has filled in. Check one record by hand before aggregating.',
                ),
            ),
            task(
                94,
                text('Clienții care renunță la servicii', 'Telecom customer churn'),
                text(
                    'Calculează rata de plecare pe grupuri, apoi vezi dacă aceleași diferențe apar pe datele de validare.',
                    'Compare churn rates across groups, then check whether the differences persist in validation data.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-explorare',
            slug: 'rata',
            name: text('Din ce total iei procentul?', 'Which total goes in the denominator?'),
        },
    },
    {
        topic: 'classification',
        label: text('Clasificare', 'Classification'),
        title: text(
            'Probleme de clasificare în Python și scorul F1',
            'Classification Problems in Python: F1 Practice',
        ),
        description: text(
            'Calculează precizia, rata de detecție și F1 în Python. Exersează clasificarea pe seturile de date Iris, Wine și pe tranzacții dezechilibrate.',
            'Calculate precision, recall and F1 in Python. Practise classification on Iris and Wine datasets, then detect fraud in imbalanced transactions.',
        ),
        heading: text('Ce greșeli face clasificatorul?', 'Which cases does your classifier miss?'),
        intro: text(
            'Într-un lot de 100 de piese, doar patru sunt defecte. Dacă accepți tot lotul, iei 96 de decizii corecte și ratezi toate defectele. Ca să compari două modele, urmărește ce se întâmplă cu piesele pe care vrei să le găsești.',
            'Only four parts in a batch of 100 have defects. Accept every part and you get 96 decisions right while missing every defect. To compare classifiers, track what happens to the parts you want to find.',
        ),
        example: text('Inspectezi cinci piese', 'You inspect five parts'),
        setup: text(
            'Modelul semnalează cinci piese. Trei au defecte, două sunt în regulă. O piesă defectă trece neobservată. Clasa pozitivă în acest calcul este „defect”.',
            'The model flags five parts. Three have defects, two are fine. One defective part slips through. Here, a defect is the positive class.',
        ),
        code: `tp, fp, fn = 3, 2, 1
precision = tp / (tp + fp)
recall = tp / (tp + fn)
f1 = 2 * tp / (2 * tp + fp + fn)
print(precision, recall, round(f1, 3))`,
        result: '0.6 0.75 0.667',
        explanation: text(
            'Dintre alerte, 3 din 5 sunt corecte. Dintre defecte, 3 din 4 sunt găsite. Prima fracție dă precizia, a doua dă recall. F1 este media lor armonică. Pentru mai multe clase, verifică în enunț cum se combină scorurile pe clase.',
            'Three of five alerts are correct, so precision is 60%. Three of four defects are found, so recall is 75%. F1 is their harmonic mean. For multiclass tasks, check how the scorer averages results across classes.',
        ),
        checks: [
            {
                question: text(
                    'Cobori pragul și apar încă trei alerte. Una este defectul ratat. Ce F1 obții?',
                    'Lower the threshold and three more alerts appear. One catches the missing defect. What is F1?',
                ),
                answer: text(
                    'Ai 4 detecții, 4 alarme false și 0 defecte ratate. F1 rămâne 8/12, adică aproximativ 0,667. Acum găsești toate defectele, dar verifici opt piese.',
                    'You have 4 true positives, 4 false positives and no misses. F1 stays at 8/12, about 0.667. You catch every defect but now inspect eight parts.',
                ),
            },
            {
                question: text(
                    'Cum alegi între praguri dacă poți inspecta cel mult șase piese?',
                    'Which threshold works if you can inspect at most six parts?',
                ),
                answer: text(
                    'Primul generează cinci alerte și încape în buget. Poți testa praguri intermediare pe validare. Lasă setul de test pentru evaluarea finală.',
                    'The first generates five alerts and fits the budget. Try intermediate thresholds on validation data. Reserve the test set for final evaluation.',
                ),
            },
        ],
        tasks: [
            task(
                3,
                text('Speciile de Iris', 'Iris species'),
                text(
                    'Pornește cu un arbore puțin adânc. Notează cele două specii pe care le confundă cel mai des.',
                    'Start with a shallow tree. Find the pair of species it confuses most often.',
                ),
            ),
            task(
                5,
                text('Clasificarea vinurilor', 'Wine classification'),
                text(
                    'Compară un model cu vecini apropiați înainte și după standardizare. Învață scara doar pe antrenare.',
                    'Compare nearest neighbours before and after standardisation. Fit the scaler on the training split alone.',
                ),
            ),
            task(
                220,
                text('Detectarea fraudelor cu cardul', 'Credit card fraud detection'),
                text(
                    'Păstrează exemple din clasa rară în validare. Urmărește câte alarme false aduce fiecare prag.',
                    'Keep rare examples in validation. Track the false alarms introduced by each threshold.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-metrici',
            slug: 'confuzie',
            name: text('Pe ce bandă a ajuns coletul?', 'Which belt got the parcel?'),
        },
    },
    {
        topic: 'regression',
        label: text('Regresie', 'Regression'),
        title: text(
            'Probleme de regresie în Python cu MAE și MSE',
            'Regression Exercises in Python with MAE and MSE',
        ),
        description: text(
            'Compară MAE și MSE pe patru predicții. Exersează regresia în Python pe date despre temperatură, producția de energie și întârzierile trenurilor.',
            'Compare MAE and MSE on four predictions. Practise Python regression with datasets about temperature, solar energy production and train delays.',
        ),
        heading: text('Cât costă o predicție greșită?', 'How much does one bad prediction cost?'),
        intro: text(
            'Un tren a întârziat 12 minute. Ai estimat 7, deci eroarea absolută este de 5 minute. Cum compari un model care greșește puțin la fiecare tren cu unul care nimerește de cele mai multe ori, dar ratează grav o cursă?',
            'A train arrives 12 minutes late. You predicted 7, so the absolute error is 5 minutes. How would you compare a model that misses every train by a little with one that is usually exact but misses one train by a lot?',
        ),
        example: text('Patru trenuri, două modele', 'Four trains, two models'),
        setup: text(
            'Primul model subestimează mereu cu două minute. Al doilea greșește doar la ultimul tren, cu șase minute. Încearcă să alegi un câștigător înainte de calcul.',
            'Model A always underestimates by two minutes. Model B misses only the last train, by six minutes. Pick a winner before doing the arithmetic.',
        ),
        code: `actual = [4, 6, 8, 12]
a = [2, 4, 6, 10]
b = [4, 6, 8, 6]

for model in (a, b):
    errors = [abs(y - p)
              for y, p in zip(actual, model)]
    mae = sum(errors) / len(errors)
    mse = sum(e * e for e in errors) / len(errors)
    print(mae, mse)`,
        result: '2.0 4.0\n1.5 9.0',
        explanation: text(
            'MAE este media erorilor absolute, în minute. După MAE alegi B. MSE face media pătratelor erorilor, deci cele șase minute devin 36 înainte de împărțire. După MSE alegi A. Verifică metrica din enunț înainte să reglezi modelul.',
            'MAE averages absolute errors in minutes, so B wins. MSE averages squared errors. The six-minute miss contributes 36 before division, so A wins on MSE. Read the evaluation rule before tuning a model.',
        ),
        checks: [
            {
                question: text(
                    'Dacă B prezice 8 pentru ultimul tren, cine câștigă?',
                    'If B predicts 8 for the last train, who wins?',
                ),
                answer: text(
                    'Singura eroare a lui B este 4. Obții MAE 1 și MSE 4. B are MAE mai mic, iar la MSE este egalitate.',
                    'B has a single error of 4. Its MAE is 1 and its MSE is 4. B wins on MAE and ties on MSE.',
                ),
            },
            {
                question: text(
                    'Ce valoare constantă minimizează MAE pe aceste patru întârzieri?',
                    'What constant prediction minimises MAE for these four delays?',
                ),
                answer: text(
                    'Orice mediană între 6 și 8. Pentru 7 obții erorile 3, 1, 1 și 5. Pe date noi, folosește mediana calculată pe antrenare.',
                    'Any median from 6 to 8. Predicting 7 gives errors of 3, 1, 1 and 5. For unseen data, use a median learned from the training set.',
                ),
            },
        ],
        tasks: [
            task(
                392,
                text('Comparația a două prognoze', 'Weather Check MAE lab'),
                text(
                    'Folosește predicțiile date și verifică MAE pe câteva exemple înainte să calculezi media pe toate stațiile.',
                    'Use the supplied predictions. Check a few errors by hand before computing the average over all stations.',
                ),
            ),
            task(
                21,
                text('Producția de energie solară', 'Solar energy production'),
                text(
                    'Compară o dreaptă de regresie cu predicția constantă dată de media de antrenare. Măsoară MSE pe aceleași rânduri.',
                    'Compare a fitted line with a constant prediction equal to the training mean. Measure MSE on the same held-out rows.',
                ),
            ),
            task(
                52,
                text('Întârzierea unui tren', 'Train delays'),
                text(
                    'Măsoară MAE pe validare. Uită-te separat la trenurile aproape punctuale și la cele cu întârzieri mari.',
                    'Measure validation MAE. Compare nearly punctual trains with those that arrive very late.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-validare',
            slug: 'regresie',
            name: text(
                'Cât de rău e să greșești cu două biciclete?',
                'How bad is being off by two bikes?',
            ),
        },
    },
    {
        topic: 'computer-vision',
        label: text('Viziune artificială', 'Computer vision'),
        title: text(
            'Viziune artificială în Python: imagini și măști',
            'Computer Vision Practice: Images and Masks',
        ),
        description: text(
            'Clasifică imagini cu piese de șah și opere de artă, apoi segmentează obiecte. Calculează în Python scorul IoU pentru două măști de pixeli.',
            'Classify chess pieces and artwork, then segment objects. Work through a pixel mask example and calculate intersection over union in Python.',
        ),
        heading: text('De la imagine la masca de pixeli', 'From one label to a pixel mask'),
        intro: text(
            'Dacă recunoști un cal pe tabla de șah, poți răspunde printr-o singură etichetă. Ca să decupezi piesa, trebuie să decizi pentru fiecare pixel dacă aparține calului. A doua sarcină se numește segmentare.',
            'To recognise a knight on a chessboard, you can give one label. To cut it out, you have to decide which pixels belong to the knight. That second task is segmentation.',
        ),
        example: text('Cât se suprapun măștile?', 'How much do the masks overlap?'),
        setup: text(
            'Numerotăm pixelii de pe un rând de la 0 la 5. Masca reală acoperă pozițiile 1, 2 și 3. Predicția are lățimea corectă, dar e deplasată cu un pixel spre dreapta.',
            'Number a row of pixels from 0 to 5. The reference mask covers positions 1, 2 and 3. The predicted mask has the right width but sits one pixel too far to the right.',
        ),
        code: `actual = {1, 2, 3}
predicted = {2, 3, 4}
overlap = actual & predicted
covered = actual | predicted
print(sorted(overlap))
print(sorted(covered))
print(len(overlap) / len(covered))`,
        result: '[2, 3]\n[1, 2, 3, 4]\n0.5',
        explanation: text(
            'IoU împarte mărimea intersecției la mărimea reuniunii. Doi pixeli apar în ambele măști și patru în cel puțin una. Pixelii de fundal de la 0 și 5 nu schimbă scorul. Verifică în enunț convenția pentru două măști goale.',
            'Intersection over union divides the overlap by the number of pixels covered by either mask. Two pixels overlap and four are covered. Background pixels 0 and 5 do not affect IoU. Check the task’s convention when both masks are empty.',
        ),
        checks: [
            {
                question: text(
                    'Ce scor obții dacă prezici doar pixelii 2 și 3?',
                    'What score do you get if you predict only pixels 2 and 3?',
                ),
                answer: text(
                    'Intersecția rămâne 2, iar reuniunea scade la 3. IoU urcă la 2/3, aproximativ 0,667.',
                    'The overlap stays at 2 while the union falls to 3. IoU rises to 2/3, about 0.667.',
                ),
            },
            {
                question: text(
                    'Întorci fotografia în oglindă la antrenare. Ce faci cu masca?',
                    'You flip a training image horizontally. What happens to its mask?',
                ),
                answer: text(
                    'Aplici aceeași oglindire măștii. Altfel, imaginea și etichetele de pixel descriu poziții diferite. Verifică perechea prin suprapunere.',
                    'Flip the mask the same way. Otherwise the image and the pixel labels describe different positions. Check the pair by overlaying them.',
                ),
            },
        ],
        tasks: [
            task(
                69,
                text('Piesele de șah', 'Chess pieces'),
                text(
                    'Afișează câteva imagini din fiecare clasă. După prima antrenare, sortează greșelile după piesa reală.',
                    'Display a few images from each class. After the first training run, group mistakes by the actual piece.',
                ),
            ),
            task(
                35,
                text('Artă reală sau generată?', 'Real or generated art?'),
                text(
                    'Compară imaginile redimensionate la două rezoluții. Păstrează aceeași separare și urmărește scorul F1.',
                    'Compare two image resolutions. Keep the validation split fixed and track F1.',
                ),
            ),
            task(
                40,
                text('Segmentarea emoticoanelor', 'Emoji segmentation'),
                text(
                    'Verifică vizual o mască și calculează IoU. Citește structura arhivei ZIP cerute înainte să salvezi toate măștile.',
                    'Inspect a mask visually and calculate IoU. Read the required ZIP layout before saving every prediction.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-imagini',
            slug: 'pooling',
            name: text(
                'Cât din dungă rămâne după pooling?',
                'How much of the stripe survives pooling?',
            ),
        },
    },
    {
        topic: 'nlp',
        label: text('Procesarea textului', 'Text and NLP'),
        title: text(
            'Exerciții NLP în Python: clasificarea textelor',
            'NLP Practice in Python: Text Classification',
        ),
        description: text(
            'Construiește un vocabular pentru clasificarea textelor în Python. Exersează NLP pe știri, identificarea limbii și detectarea mesajelor spam.',
            'Build a text classifier’s vocabulary in Python. Practise NLP on news topics, language identification and spam detection with real text datasets.',
        ),
        heading: text(
            'Cum transformi un mesaj în numere?',
            'How do you turn a message into numbers?',
        ),
        intro: text(
            'Într-un sistem de sortare a mesajelor, fiecare coloană trebuie să însemne același lucru la antrenare și la predicție. Începe cu un vocabular mic. Poți urmări fiecare număr până la cuvântul care l-a produs.',
            'When you sort messages by topic, each input column must mean the same thing during training and prediction. A small vocabulary makes it possible to trace each number back to the word that produced it.',
        ),
        example: text('Un cuvânt pe care modelul nu l-a văzut', 'A word the model has never seen'),
        setup: text(
            'Din două mesaje de antrenare construim un vocabular în ordine alfabetică. Un al treilea mesaj conține cuvântul nou „late”. Ce se întâmplă cu el?',
            'Build an alphabetically ordered vocabulary from two training messages. A third message contains the unseen word “late”. What happens to it?',
        ),
        code: `from collections import Counter

train = ["bus ticket", "train ticket"]
vocab = sorted(set(" ".join(train).split()))
counts = Counter("late bus bus".split())
print(vocab)
print([counts[word] for word in vocab])`,
        result: "['bus', 'ticket', 'train']\n[2, 0, 0]",
        explanation: text(
            '„bus” apare de două ori. „late” nu are coloană, așa că îl ignorăm. Dacă ai reconstrui vocabularul pe fiecare lot, a doua coloană ar putea însemna „late” în loc de „ticket”. Într-un flux cu scikit-learn, aplică fit_transform pe antrenare și transform pe validare și test.',
            '“bus” occurs twice. “late” has no column, so we ignore it. Rebuilding the vocabulary on a new batch could make the second column mean “late” instead of “ticket”. In scikit-learn use fit_transform on training data and transform on validation and test data.',
        ),
        checks: [
            {
                question: text(
                    'Ce vector obții pentru „train ticket ticket”?',
                    'What vector represents “train ticket ticket”?',
                ),
                answer: text(
                    'În ordinea bus, ticket, train obții [0, 2, 1]. Lungimea vectorului rămâne trei chiar și pentru un mesaj gol.',
                    'In bus, ticket, train order the vector is [0, 2, 1]. It still has three entries for an empty message.',
                ),
            },
            {
                question: text(
                    'Cum deosebești „bus train” de „train bus”?',
                    'How could you distinguish “bus train” from “train bus”?',
                ),
                answer: text(
                    'Ambele au vectorul [1, 0, 1]. Adaugă perechi de cuvinte consecutive, numite bigrame. Cele două expresii devin două caracteristici distincte dacă apar în antrenare.',
                    'Both give [1, 0, 1]. Add consecutive word pairs, called bigrams. If both pairs occur during training, each gets its own feature.',
                ),
            },
        ],
        tasks: [
            task(
                29,
                text('Știri pe categorii', 'News topics'),
                text(
                    'Antrenează un model cu numărări de cuvinte. Schimbă numai reprezentarea în TF-IDF și compară F1.',
                    'Train a word-count model. Switch only the representation to TF-IDF and compare F1.',
                ),
            ),
            task(
                47,
                text('Limba unui text', 'Language identification'),
                text(
                    'Încearcă secvențe de câte trei caractere. Verifică în ce limbi recunoaște mai bine cuvinte necunoscute.',
                    'Try character trigrams. Check which languages benefit most on messages containing unfamiliar words.',
                ),
            ),
            task(
                58,
                text('Detectarea mesajelor spam', 'Spam email detection'),
                text(
                    'Urmărește scorurile continue și compară ROC AUC pe validare. Inspectează câteva mesaje legitime cu scor mare de spam.',
                    'Retain continuous scores and compare validation ROC AUC. Inspect legitimate messages with high spam scores.',
                ),
            ),
        ],
        lesson: {
            course: 'onia-text',
            slug: 'vocabular',
            name: text('Cuvântul nou nu mută coloanele', 'New words and fixed columns'),
        },
    },
];

export function isPracticeLocale(locale: string): locale is PracticeLocale {
    return locale === 'ro' || locale === 'en';
}

export function guidePath(topic: string) {
    return `/practice/${topic}`;
}

export function guideForTopic(topic: string) {
    return PRACTICE_GUIDES.find((guide) => guide.topic === topic);
}
