'use client';

import { useDirection } from '@radix-ui/react-direction';

import { textDirection } from '@/lib/text-direction';

/**
 * A text that may be in another language than its page: the server's errors and notifications are
 * in English on the Arabic and Hebrew sites too. It stays on the side where it is printed, and
 * reads in the direction of its own words, with its full stop at its end.
 */
export function OwnDirection({ children: text }: { children: string }) {
    const page = useDirection();
    return <bdi dir={textDirection(text, page)}>{text}</bdi>;
}
