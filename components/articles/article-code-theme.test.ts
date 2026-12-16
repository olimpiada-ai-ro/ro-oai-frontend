// @vitest-environment node
import { Tag, tags } from '@lezer/highlight';
import { expect, it } from 'vitest';

import { articleCodeHighlight } from './article-code-theme';

const kinds = Object.entries(tags).filter(
    (entry): entry is [string, Tag] => entry[1] instanceof Tag,
);

it('gives every kind of token a colour of the site, so that none keeps the pale one of the library', () => {
    expect(kinds.length).toBeGreaterThan(50);
    expect(
        kinds.filter(([, tag]) => !articleCodeHighlight.style([tag])).map(([name]) => name),
    ).toEqual([]);
    const rules = articleCodeHighlight.module?.getRules() ?? '';
    const colours = [...rules.matchAll(/color:\s*([^;}]+)/g)].map(([, value]) => value.trim());
    expect(colours.length).toBeGreaterThan(5);
    for (const colour of colours) expect(colour).toMatch(/^var\(--hl-[a-z]+\)$/);
});
