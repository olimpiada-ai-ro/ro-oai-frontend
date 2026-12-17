import { describe, expect, it } from 'vitest';

import { limitProfileBio, PROFILE_BIO_MAX_LENGTH } from '@/lib/profile-bio';

describe('limitProfileBio', () => {
    it('is one short line, as the backend keeps it', () => {
        expect(PROFILE_BIO_MAX_LENGTH).toBe(160);
    });

    it('preserves biographies within the supported limit', () => {
        const biography = 'a'.repeat(PROFILE_BIO_MAX_LENGTH);

        expect(limitProfileBio(biography)).toBe(biography);
        expect(limitProfileBio(null)).toBeNull();
        expect(limitProfileBio({ biography })).toBeNull();
    });

    it('limits legacy oversized biographies', () => {
        expect(limitProfileBio('a'.repeat(PROFILE_BIO_MAX_LENGTH + 100))).toHaveLength(
            PROFILE_BIO_MAX_LENGTH,
        );
    });

    it('shows a legacy biography with code on one line', () => {
        expect(
            limitProfileBio('import pandas as pd\r\n\nfor i in range(3):\n    print(i)\u2028'),
        ).toBe('import pandas as pd for i in range(3): print(i)');
    });

    it('does not split an emoji at the truncation boundary', () => {
        const biography = `${'a'.repeat(PROFILE_BIO_MAX_LENGTH - 1)}🦭after`;
        const result = limitProfileBio(biography);

        expect(result).toBe('a'.repeat(PROFILE_BIO_MAX_LENGTH - 1));
        expect(result).not.toContain('\uFFFD');
    });
});
