// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import worker from '../cf/worker.mjs';
import { startBoard } from '../js/passion/index.js';
import { LINES, atMoment, checked, foundText, openWords, spoken } from '../js/passion/logic.js';

const page = readFileSync('passion/index.html', 'utf8');
const css = readFileSync('css/board.css', 'utf8');
const body = page.slice(page.indexOf('<body>') + 6, page.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
const $ = (query) => document.querySelector(query);
const rows = () => [...document.querySelectorAll('#rows > li')];
const states = () => rows().map((row) => row.querySelector('.state').textContent);
const openRow = () => rows().findIndex((row) => row.querySelector('details').open);

function start({ reduce = false, film = { recordedAt: '2026-12-25T14:42:11Z', drift: ['stars'] } } = {}) {
    document.body.innerHTML = body;
    window.matchMedia = (query) => ({ matches: reduce && query.includes('reduced-motion') });
    window.fetch = vi.fn(async () => ({ ok: !!film, json: async () => film }));
    window.HTMLMediaElement.prototype.play = vi.fn(async () => {});
    window.HTMLMediaElement.prototype.pause = vi.fn();
    startBoard(document, window);
}

describe('the board', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('closes a row only after she has looked, then opens the next one', () => {
        start();
        expect(states()).toEqual(['Draft ready', 'My click', 'Unknown']);
        rows()[0].querySelector('.yes').click();
        expect(states()[0]).toBe('Checking');
        expect($('#says').textContent).toBe(LINES.checking);
        expect($('#left').textContent).toBe('3 open');
        vi.advanceTimersByTime(1200);
        expect(states()[0]).toBe('Closed');
        expect($('#says').textContent).toBe(LINES.reply.closed);
        expect($('#left').textContent).toBe('2 open');
        expect(openRow()).toBe(1);
        // A second press on a closed row does nothing.
        rows()[0].querySelector('.yes').click();
        vi.advanceTimersByTime(1200);
        expect(states()[0]).toBe('Closed');
    });

    it('asks again tomorrow when he says not now, and says so when nothing is left', () => {
        start();
        rows()[0].querySelector('.later').click();
        expect(states()[0]).toBe('Tomorrow');
        expect($('#says').textContent).toBe(LINES.later);
        for (const n of [1, 2]) { rows()[n].querySelector('.yes').click(); vi.advanceTimersByTime(1200); }
        expect($('#left').textContent).toBe('All closed');
        expect($('#says').textContent).toBe(LINES.clear);
        expect($('#again').hidden).toBe(false);
        $('#again').click();
        expect(states()).toEqual(['Draft ready', 'My click', 'Unknown']);
        expect(openRow()).toBe(0);
        expect($('#left').textContent).toBe('3 open');
        expect($('#again').hidden).toBe(true);
    });

    it('starting over while she looks leaves the row open', () => {
        start();
        rows()[0].querySelector('.yes').click();
        $('#again').click();
        vi.advanceTimersByTime(1500);
        expect(states()[0]).toBe('Draft ready');
    });

    it('shows what an agent was told and what came back', () => {
        start();
        const [first, , third] = document.querySelectorAll('.agent');
        expect(first.getAttribute('aria-pressed')).toBe('true');
        third.click();
        expect([...document.querySelectorAll('.agent[aria-pressed=true]')]).toEqual([third]);
        expect([...document.querySelectorAll('#told dd')].map((dd) => dd.textContent)).toEqual([third.dataset.told, third.dataset.back]);
    });

    it('plays the run again, and ends where the page stood', () => {
        start();
        const clock = $('#clock').textContent;
        let now = 0;
        const frames = [];
        window.requestAnimationFrame = (run) => frames.push(run);
        $('#replay').click();
        expect($('#clock').textContent).toBe('0 s');
        for (let i = 0; i < 600 && frames.length; i++) frames.shift()(now += 16);
        expect($('#clock').textContent).toBe(clock);
        expect(document.querySelectorAll('.agent.is-waiting').length).toBe(0);
    });

    it('stands still for somebody who asked for less motion', () => {
        start({ reduce: true });
        expect($('#replay').hidden).toBe(true);
        rows()[0].querySelector('.yes').click();
        vi.advanceTimersByTime(1200);
        expect($('#wall').className).not.toContain('is-lit');
        expect(states()[0]).toBe('Closed');
    });

    it('asks the server for the date of the film and for nothing else', async () => {
        start();
        // Every row to its end first: "Start over" would take a row back before it closes.
        for (const row of rows()) { row.querySelector('.yes').click(); await vi.advanceTimersByTimeAsync(1200); }
        expect(states()).toEqual(['Closed', 'Closed', 'Closed']);
        for (const button of document.querySelectorAll('button')) button.click();
        await vi.advanceTimersByTimeAsync(5000);
        expect(window.fetch.mock.calls.map(([url]) => url)).toEqual(['/data/agent-feed.json']);
        expect($('[data-filmed]').textContent).toMatch(/^Filmed 25 Dec 2026/);
        expect($('[data-found]').textContent).toBe('Here she found the star count behind, and the site was corrected.');
        start({ film: null });
        await vi.advanceTimersByTimeAsync(10);
        expect($('[data-filmed]').textContent).toBe('Filmed every morning');
        expect($('[data-found]').textContent).toBe('');
    });

    it('says what the filmed run found, and nothing when the file does not know', () => {
        expect(foundText([])).toBe('All three matched.');
        expect(foundText(['stars', 'pypiVersion'])).toBe('Here she found the star count and the version behind, and the site was corrected.');
        // A film from before 4.115.0 has no list, and a name nobody knows is not printed.
        expect(foundText(undefined)).toBe('');
        expect(checked(['forks'])).toEqual([['Stars', true, 'On GitHub'], ['Forks', false, 'On GitHub'], ['Version', true, 'On PyPI']]);
        // The film is too small to read on this page, so what she said about each of them stands there in words.
        expect(checked(['forks'], { stars: ['198', '198'], forks: ['35', '36'] }).map(([, , words]) => words)).toEqual(['198 here, 198 on GitHub', '35 here, 36 on GitHub', 'On PyPI']);
        expect(checked(undefined)).toEqual([]);
        expect(foundText(['somethingElse'])).toBe('All three matched.');
    });
});

describe('the page', () => {
    it('says what is a sample and what is not', () => {
        document.body.innerHTML = body;
        const text = document.body.textContent.replace(/\s+/g, ' ');
        expect(text).toContain('with sample rows');
        expect(text).toContain('nothing here is sent, paid or saved');
        expect(text).toContain('A sample: five agents check a bakery’s site');
        expect($('.film').textContent).toContain('This one is not a sample.');
    });

    it('keeps the rows neutral: no money figures, credit, family or client in them', () => {
        document.body.innerHTML = body;
        const text = `${$('.board').textContent} ${JSON.stringify(LINES)}`;
        expect(text).not.toMatch(/\$|credit|card|debt|loan|invoice|bank|gym|wife|mom|doctor|therap|Sandra|Rory/i);
        expect(`${page}${JSON.stringify(LINES)}`).not.toMatch(/\u2014|\u2013/);
    });

    it('counts right: the seconds of every agent, the length of the run and the number of agents', () => {
        document.body.innerHTML = body;
        const agents = [...document.querySelectorAll('.agent')];
        expect(agents.length).toBe(5);
        for (const agent of agents) expect(agent.querySelector('span').textContent).toBe(`${agent.dataset.to - agent.dataset.from} s`);
        expect($('#clock').textContent).toBe(spoken(Math.max(...agents.map((agent) => +agent.dataset.to))));
        expect($('#left').textContent).toBe(openWords(rows().length));
        // The first answer on the page is the first agent's.
        expect([...document.querySelectorAll('#told dd')].map((dd) => dd.textContent)).toEqual([agents[0].dataset.told, agents[0].dataset.back]);
        // An agent starts when the one before it is done.
        const [map, numbers, links, wrong, list] = agents.map(({ dataset }) => [+dataset.from, +dataset.to]);
        expect([numbers[0], links[0], wrong[0], list[0]]).toEqual([map[1], map[1], Math.max(numbers[1], links[1]), wrong[1]]);
    });

    it('has every file it names, and nothing smaller than 14px', () => {
        for (const [, path] of page.matchAll(/(?:src|href|poster)="(\/(?:assets|thumbnails|css|js)\/[^"]+)"/g)) expect([`public${path}`, path.slice(1)].some((file) => existsSync(file)), path).toBe(true);
        for (const [, path] of page.matchAll(/content="https:\/\/www\.jamesdare\.com(\/thumbnails\/[^"]+)"/g)) expect(existsSync(`public${path}`), path).toBe(true);
        for (const [, size] of css.matchAll(/font(?:-size)?:[^;]*?(\d+(?:\.\d+)?)px/g)) expect(+size).toBeGreaterThanOrEqual(14);
    });
});

describe('small sums', () => {
    it('writes seconds the way people say them', () => {
        expect([0, 59.6, 60, 171].map(spoken)).toEqual(['0 s', '1 min 0 s', '1 min 0 s', '2 min 51 s']);
    });
    it('knows who works at a moment', () => {
        expect(atMoment([{ from: 0, to: 10 }, { from: 10, to: 20 }], 15)).toEqual([1, .5]);
    });
});

describe('the address', () => {
    const files = { '/passion/': '<h1>Passion</h1>' };
    const env = { ASSETS: { fetch: async (request) => {
        const path = new URL(request.url).pathname;
        if (path === '/passion') return Response.redirect('https://www.jamesdare.com/passion/', 307);
        return new Response(files[path] ?? 'not here', { status: files[path] ? 200 : 404 });
    } } };
    const visit = (path) => worker.fetch(new Request(`https://www.jamesdare.com${path}`, { redirect: 'manual' }), env);

    it('is our own page, with the security rules of the rest of the site', async () => {
        const answer = await visit('/passion');
        expect(answer.status).toBe(200);
        expect(await answer.text()).toContain('Passion');
        expect(answer.headers.get('content-security-policy')).toContain("default-src 'self'");
        expect(readFileSync('cf/worker.mjs', 'utf8')).not.toContain('workers.dev');
    });

    it('leads the old pages of the dashboard here, and answers nothing where its programs were', async () => {
        for (const path of ['/passion/graph', '/passion/fitness', '/passion/operations/', '/passion/companion-demo']) {
            const answer = await visit(path);
            expect([answer.status, answer.headers.get('location')], path).toEqual([307, 'https://www.jamesdare.com/passion']);
        }
        for (const path of ['/passion/api/sessions', '/passion/_next/static/chunks/main.js']) expect((await visit(path)).status, path).toBe(404);
    });

    it('is on the map for search engines', () => {
        expect(readFileSync('public/sitemap.xml', 'utf8')).toContain('<loc>https://www.jamesdare.com/passion</loc>');
        expect(readFileSync('vite.config.js', 'utf8')).toContain('passion/index.html');
    });
});
