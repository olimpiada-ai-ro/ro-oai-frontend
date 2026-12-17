// Run from the frontend root with "node scripts/achievement-icons/build.mjs".
// Browsers consume ordinary SVGs, with no runtime generator or font dependency.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { svg } from './drawing.mjs';
import { milestones } from './milestones.mjs';
import { medals } from './medals.mjs';
import { skill } from './skill.mjs';
import { daily } from './daily.mjs';
import { writing } from './writing.mjs';

const art = { ...milestones, ...medals, ...skill, ...daily, ...writing };
const check = process.argv.includes('--check');
const root = new URL('../../', import.meta.url);
const destinations = ['public/achievements/'];
// The public mirror contains only the root app. In a workspace checkout, require
// both extra copies even if an entire asset directory is missing.
if (existsSync(new URL('monorepo/package.json', root))) {
    destinations.push(
        'monorepo/apps/web-public/public/achievements/',
        'monorepo/apps/web-private/public/achievements/',
    );
}

for (const folder of destinations) {
    const base = new URL(folder, root);
    if (!check) mkdirSync(base, { recursive: true });
    for (const [name, drawing] of Object.entries(art)) {
        const asset = new URL(name + '.svg', base);
        const markup = svg(drawing);
        if (check) {
            if (readFileSync(asset, 'utf8') !== markup)
                throw new Error('Outdated artwork in ' + fileURLToPath(asset));
        } else writeFileSync(asset, markup);
    }
}
console.log(
    (check ? 'Verified ' : 'Wrote ') +
        Object.keys(art).length +
        ' achievement icons for ' +
        destinations.length +
        (destinations.length === 1 ? ' frontend.' : ' frontends.'),
);
