import { onTestFinished } from 'vitest';

/**
 * Makes `Intl` answer as Chrome does, until the end of the test: in the browser's own language
 * for Georgian, and with nothing but bare patterns for Kazakh. Node has the same bare patterns
 * for Sesotho, names of months aside. Gives back Node's own `Intl`, which knows both languages
 * and is what the server writes with.
 */
export function answerAsChrome(browserLanguage = 'en-US') {
    const before = Object.getOwnPropertyDescriptors(Intl);
    onTestFinished(() => void Object.defineProperties(Intl, before));
    const { DateTimeFormat, DisplayNames, ListFormat, NumberFormat, RelativeTimeFormat } = Intl;
    const node = { DateTimeFormat, DisplayNames, ListFormat, NumberFormat, RelativeTimeFormat };

    const language = (locale: unknown) => String([locale].flat()[0]).split('-')[0];
    const inChrome = (locale: unknown) =>
        ({ ka: browserLanguage, kk: 'st' })[language(locale)] ?? locale;
    const replace = (name: keyof typeof node, make: (...args: any[]) => object) =>
        Object.defineProperty(Intl, name, {
            configurable: true,
            writable: true,
            value: new Proxy(node[name], { construct: (_, args) => make(...args) }),
        });

    replace('NumberFormat', (locale, options) => new NumberFormat(inChrome(locale), options));
    replace(
        'RelativeTimeFormat',
        (locale, options) => new RelativeTimeFormat(inChrome(locale), options),
    );
    replace('DisplayNames', (locale, options) =>
        ['ka', 'kk'].includes(language(locale))
            ? new DisplayNames(browserLanguage, options)
            : new DisplayNames(locale, options),
    );
    replace('ListFormat', (locale, options) =>
        language(locale) === 'kk'
            ? new ListFormat('en', { type: 'unit' })
            : new ListFormat(inChrome(locale), options),
    );
    replace('DateTimeFormat', (locale, options) => {
        const formatter = new DateTimeFormat(inChrome(locale), options);
        if (language(locale) !== 'kk') return formatter;
        const { timeZone } = formatter.resolvedOptions();
        const month = new DateTimeFormat('en', { month: '2-digit', timeZone });
        const format = (date?: Date) =>
            formatter
                .formatToParts(date)
                .map(({ type, value }) =>
                    type === 'month' && !/\d/.test(value) ? `M${month.format(date)}` : value,
                )
                .join('');
        return Object.defineProperty(formatter, 'format', { value: format, configurable: true });
    });
    return node;
}
