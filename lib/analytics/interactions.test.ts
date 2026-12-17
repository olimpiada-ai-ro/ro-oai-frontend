import { describe, expect, it } from 'vitest';

import { describeTrackedClick, newScrollDepthSteps } from './interactions';

function page(html: string): HTMLElement {
    const root = document.createElement('div');
    root.innerHTML = html;
    document.body.replaceChildren(root);
    return root;
}

describe('describeTrackedClick', () => {
    it('ignores a click on anything that is not marked', () => {
        const root = page('<main><a href="/ro/problems"><span id="t">Probleme</span></a></main>');

        expect(describeTrackedClick(root.querySelector('#t'), 'localhost:3000')).toBeNull();
        expect(describeTrackedClick(null, 'localhost:3000')).toBeNull();
        expect(describeTrackedClick(window, 'localhost:3000')).toBeNull();
    });

    it('describes a marked link by its name, never by its text', () => {
        const root = page(
            '<header><nav><a href="/ro/profile/ana.pop" data-track="nav_profile">' +
                '<span id="t">Ana Pop</span></a></nav></header>',
        );

        const click = describeTrackedClick(root.querySelector('#t'), 'localhost:3000');

        expect(click).toEqual({
            elementId: 'nav_profile',
            elementType: 'link',
            elementSection: 'nav',
        });
        expect(JSON.stringify(click)).not.toContain('Ana');
        expect(JSON.stringify(click)).not.toContain('ana.pop');
    });

    it('describes a marked button, with what it is about and where it sits', () => {
        const root = page(
            '<main><section data-track-section="quick_actions">' +
                '<button data-track="problem_open_colab" data-track-value="77"><i id="t"></i></button>' +
                '</section></main>',
        );

        expect(describeTrackedClick(root.querySelector('#t'), 'localhost:3000')).toEqual({
            elementId: 'problem_open_colab',
            elementType: 'button',
            elementValue: '77',
            elementSection: 'quick_actions',
        });
    });

    it('names the site a marked link leaves for, without the path', () => {
        const root = page(
            '<footer><a id="t" data-track="footer_onia_site" href="https://olimpiada-ai.ro/ro/regulament?x=1">ONIA</a></footer>',
        );

        expect(describeTrackedClick(root.querySelector('#t'), 'localhost:3000')).toEqual({
            elementId: 'footer_onia_site',
            elementType: 'link',
            elementSection: 'footer',
            linkDomain: 'olimpiada-ai.ro',
        });
    });

    it('does not call a link to the same site another site', () => {
        const root = page(
            '<main><a id="t" data-track="cta" href="http://localhost:3000/ro/problems">x</a></main>',
        );

        expect(describeTrackedClick(root.querySelector('#t'), 'localhost:3000')).toEqual({
            elementId: 'cta',
            elementType: 'link',
            elementSection: 'main',
        });
    });

    it('ignores an empty mark', () => {
        const root = page('<main><button id="t" data-track=" ">x</button></main>');

        expect(describeTrackedClick(root.querySelector('#t'), 'localhost:3000')).toBeNull();
    });
});

describe('newScrollDepthSteps', () => {
    const at = (scrollTop: number) => ({ scrollTop, viewportHeight: 1000, documentHeight: 5000 });

    it('reports nothing at the top of a page', () => {
        expect(newScrollDepthSteps(at(0), new Set())).toEqual([]);
        expect(newScrollDepthSteps(at(999), new Set())).toEqual([]);
    });

    it('reports each step once, as it is passed', () => {
        const reported = new Set<number>();

        expect(newScrollDepthSteps(at(1000), reported)).toEqual([25]);
        reported.add(25);
        expect(newScrollDepthSteps(at(1500), reported)).toEqual([]);
        expect(newScrollDepthSteps(at(3100), reported)).toEqual([50, 75]);
        reported.add(50).add(75);
        expect(newScrollDepthSteps(at(4000), reported)).toEqual([90]);
        reported.add(90);
        expect(newScrollDepthSteps(at(4000), reported)).toEqual([]);
    });

    it('reports every step at once for a jump to the end', () => {
        expect(newScrollDepthSteps(at(4000), new Set())).toEqual([25, 50, 75, 90]);
    });

    it('reports nothing for a page that fits in the window', () => {
        expect(
            newScrollDepthSteps(
                { scrollTop: 0, viewportHeight: 900, documentHeight: 900 },
                new Set(),
            ),
        ).toEqual([]);
        expect(
            newScrollDepthSteps(
                { scrollTop: 0, viewportHeight: 900, documentHeight: 600 },
                new Set(),
            ),
        ).toEqual([]);
    });
});
