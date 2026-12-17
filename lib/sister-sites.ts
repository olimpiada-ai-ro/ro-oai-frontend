/**
 * The three sites of Olimpiada de Inteligență Artificială (task T-22): the ONIA site,
 * MLCompete (this one) and Academia AI. The same switcher sits at the top of each.
 */
export const ONIA_SITE_URL = 'https://olimpiada-ai.ro/';

export const PRACTICE_SITE_URL = 'https://platform.olimpiada-ai.ro/';

export const ACADEMY_SITE_URL = 'https://ai-academia.ro/';

/** The Academy publishes these learning paths in Romanian and English. */
export const ACADEMY_TRACKS = {
    ro: [
        { path: 'ro/parcursuri/liceu', label: 'Python pentru elevi' },
        { path: 'ro/parcursuri/studenti', label: 'Analiza datelor pentru studenți' },
        { path: 'ro/parcursuri/profesionisti', label: 'Machine learning pentru profesioniști' },
    ],
    en: [
        { path: 'en/tracks/high-school', label: 'Python for high school students' },
        { path: 'en/tracks/university-students', label: 'Data analysis for university students' },
        { path: 'en/tracks/professionals', label: 'Machine learning for professionals' },
    ],
} as const;

/** The Academy's public list of courses and lessons, with their titles. */
export const ACADEMY_CATALOG_SUMMARY_URL = 'https://ai-academia.ro/catalog-summary.json';

/** Where teachers and schools write to the organizers. */
export const ONIA_CONTACT_EMAIL = 'contact@olimpiada-ai.ro';

/** The official IOAI syllabus the theory trainer follows. */
export const IOAI_SYLLABUS_URL =
    'https://ioai-official.org/wp-content/uploads/2026/11/IOAI_Syllabus.pdf';
