// Checks that every locale file has exactly the keys of locales/en.json, and that each message
// is one the site can show (Q-12): a non-empty string that parses as an ICU message, with the
// same placeholders, plurals, selects and tags as the English one.
//
// usage: node scripts/check-locale-parity.mjs
// It runs before every build (npm run build), so a locale that falls behind English fails CI.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IntlMessageFormat } from 'intl-messageformat';

const REFERENCE = 'en';

// Node types of the ICU message syntax tree (@formatjs/icu-messageformat-parser).
const ARGUMENT = 1;
const NUMBER = 2;
const DATE = 3;
const TIME = 4;
const SELECT = 5;
const PLURAL = 6;
const TAG = 8;

function flatten(messages, prefix = '', out = new Map()) {
    for (const [key, value] of Object.entries(messages)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, path, out);
        else out.set(path, value);
    }
    return out;
}

/** What a message needs from the code that shows it: its arguments, selects and tags. */
function signature(elements, out = new Set()) {
    for (const element of elements) {
        switch (element.type) {
            case ARGUMENT:
                out.add(`{${element.value}}`);
                break;
            case NUMBER:
                out.add(`{${element.value}, number}`);
                break;
            case DATE:
                out.add(`{${element.value}, date}`);
                break;
            case TIME:
                out.add(`{${element.value}, time}`);
                break;
            case TAG:
                out.add(`<${element.value}>`);
                signature(element.children, out);
                break;
            case PLURAL:
                // Each language has its own plural categories; the parser requires "other".
                out.add(
                    `{${element.value}, ${element.pluralType === 'ordinal' ? 'selectordinal' : 'plural'}}`,
                );
                for (const option of Object.values(element.options)) signature(option.value, out);
                break;
            case SELECT:
                out.add(
                    `{${element.value}, select, ${Object.keys(element.options).sort().join(' ')}}`,
                );
                for (const option of Object.values(element.options)) signature(option.value, out);
                break;
            default:
                break;
        }
    }
    return out;
}

function parse(message, locale) {
    return new IntlMessageFormat(message, locale).getAst();
}

export function checkLocaleParity(localesDir) {
    const files = readdirSync(localesDir).filter((name) => name.endsWith('.json'));
    const read = (name) => flatten(JSON.parse(readFileSync(join(localesDir, name), 'utf8')));
    const reference = read(`${REFERENCE}.json`);
    const errors = [];

    const referenceSignatures = new Map();
    for (const [key, message] of reference) {
        try {
            referenceSignatures.set(
                key,
                [...signature(parse(message, REFERENCE))].sort().join(' '),
            );
        } catch (error) {
            errors.push(`${REFERENCE}: ${key}: does not parse: ${error.message}`);
        }
    }

    for (const file of files) {
        const locale = file.slice(0, -'.json'.length);
        if (locale === REFERENCE) continue;
        const messages = read(file);
        for (const key of reference.keys()) {
            if (!messages.has(key)) errors.push(`${locale}: ${key}: missing`);
        }
        for (const [key, message] of messages) {
            if (!reference.has(key)) {
                errors.push(`${locale}: ${key}: not in ${REFERENCE}.json`);
                continue;
            }
            if (typeof message !== 'string' || message.trim() === '') {
                errors.push(`${locale}: ${key}: empty`);
                continue;
            }
            let ast;
            try {
                ast = parse(message, locale);
            } catch (error) {
                errors.push(`${locale}: ${key}: does not parse: ${error.message}`);
                continue;
            }
            const expected = referenceSignatures.get(key);
            const actual = [...signature(ast)].sort().join(' ');
            if (expected !== undefined && actual !== expected) {
                errors.push(
                    `${locale}: ${key}: has ${actual || 'no placeholders'}, English has ${expected || 'none'}`,
                );
            }
        }
    }
    return { locales: files.length, keys: reference.size, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const localesDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'locales');
    const { locales, keys, errors } = checkLocaleParity(localesDir);
    if (errors.length) {
        console.error(`Locale parity: ${errors.length} problems in ${locales} locale files.`);
        for (const error of errors) console.error(`  ${error}`);
        process.exit(1);
    }
    console.log(`Locale parity: ${locales} locale files, ${keys} keys each, all messages valid.`);
}
