/* What James OS shows (4.112.0).
 *
 * The pieces, their words, their films and their order are the front room's (js/gate/content.js), so the two
 * can never say different things. What is written here is only what the front room has no place for: the reel
 * with each film's year and his part in it, and the roles on his public résumé. */
import { WORK_PROJECTS, ACCENT, HOME, NIN } from '../gate/content.js';
import { CLIPS } from '../gate/wall.js';

/** What a piece can do without leaving this computer. It goes in front of the links it already has. */
const HERE = {
    'g-wiki': { act: { open: 'nin' }, text: 'Commissioned art' },
    manyroads: { act: { play: 'many-roads' }, text: 'Play it here', first: true },
    onelesson: { act: { play: 'one-lesson' }, text: 'Run it here', first: true },
    sites: { act: { open: 'sites' }, text: 'All of them', first: true },
    films: { act: { open: 'videos' }, text: 'Open the reel', only: true },
};
const SECONDS = 7;

export const PIECES = WORK_PROJECTS.map((project) => {
    const { file, hold } = CLIPS[project.id], here = HERE[project.id];
    const links = (project.links ?? [project.link]).map(({ href, text }) => ({ href, text }));
    const own = here ? [{ act: here.act, text: here.text }] : [];
    return {
        id: project.id,
        name: project.short ?? project.title,
        // The Nin role keeps the title he picked. A long title gives way to its short name everywhere else.
        title: project.id === 'g-wiki' ? NIN.title : project.short ?? project.title,
        label: project.label ?? project.type,
        light: ACCENT[project.id],
        file, hold,
        stay: project.stay ?? SECONDS,
        words: (figures) => project.detail(figures),
        actions: here?.only ? own : here?.first ? [...own, ...links] : [...links, ...own],
    };
});
export const pieceAt = (id) => PIECES.findIndex((piece) => piece.id === id);

/** The row under the covers. One of them is a page of its own, the rest open here. */
export const APPS = [
    { id: 'about', name: 'About', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6' },
    { id: 'resume', name: 'Résumé', icon: 'M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6' },
    { id: 'videos', name: 'Videos', icon: 'M3 5h18v14H3zM10 9.2l5 2.8-5 2.8z' },
    { id: 'code', name: 'Code', icon: 'm8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16' },
    { id: 'terminal', name: 'Terminal', icon: 'M3 5h18v14H3zM7 10l3 2.5L7 15m6 0h4' },
    { id: 'arcade', name: 'Arcade', icon: 'M7 8h10a5 5 0 0 1 4.9 6l-.6 2.8a2.4 2.4 0 0 1-4.3 1L15.4 16H8.6L7 17.8a2.4 2.4 0 0 1-4.3-1L2.1 14A5 5 0 0 1 7 8Zm.5 2.5v3M6 12h3m6.5-.6h.01m2 1.6h.01' },
    { id: 'monitor', name: 'Monitor', href: '/monitor', icon: 'M3 4h18v12H3zM9 4v12m6-12v12M12 16v4m-4 0h8' },
    { id: 'contact', name: 'Contact', icon: 'M4 5h16v11H9l-5 4V5Z' },
];

/* The six films on the Monitor's Reel, in its order. tests/os.test.js compares the two. On the Masicka film he
 * was behind the camera and somebody else directed. */
export const REEL = [
    { id: 'fire', artist: 'Shortiie Raw', title: 'Fire', year: 2024, part: 'Director', watch: '82_xVuYR45c' },
    { id: 'check', artist: 'Street Bud', title: 'Run My Check Up', year: 2018, part: 'Director', views: 'viewsCheck', watch: 'cUnESoCRPsw',
        line: 'A music video made like a video game, with a character select screen and a health bar.' },
    { id: 'dope', artist: 'Casper TNG, with Fresh', title: 'Dope Boy', year: 2015, part: 'Director', views: 'viewsDope', watch: 'E7ZStZMn-ac',
        line: 'The single is certified Gold in Canada.' },
    { id: 'nocap', artist: 'Street Bud', title: 'No Cap', year: 2017, part: 'Director', views: 'viewsNocap', watch: 'AKuI1b-o69M' },
    { id: 'drill', artist: 'King Louie', title: 'Made Drill', year: 2014, part: 'Camera', views: 'viewsDrill', watch: '8p4i1b5IW2k' },
    { id: 'masicka', artist: 'Masicka', title: 'Everything Mi Want', year: 2016, part: 'Camera', views: 'viewsMasicka', watch: 'u3O5PKN9vCQ',
        line: 'Directed by Donskilachi.' },
].map((film) => ({ ...film, href: `https://www.youtube.com/watch?v=${film.watch}`, file: `/assets/system/reel/film-${film.id}` }));

/* The status line stays on the front page and the Monitor (James 2026-12-25). */
export const FACTS = HOME.filter(([key]) => key !== 'Status');
export const COMMISSIONED = NIN.commissioned;

/* Taken from the public résumé (public/resume/JamesOlusoga-AI-Engineer.pdf), shortened. `{stars}` and the other
 * names in braces are read from /data/figures.json. */
export const ROLES = [
    { role: 'Founder', at: 'S-Tier Solutions Inc.', when: 'Oct 2026 to present', line: 'My studio in Toronto. Websites, software and AI tools for businesses.' },
    { role: 'Software engineer, independent', at: 'DareDev256', when: '2025 to present',
        line: 'fcp-mcp-server lets an AI edit in Final Cut Pro: {stars} stars and {forks} forks on GitHub, {fcpOps} operations, published on PyPI.' },
    { role: 'Client project', at: 'Edson Legal', when: 'Apr 2026 to present', line: 'Security, search and the lead forms of the firm’s website. Live since 3\u00a0November 2026.' },
    { role: 'Lead developer, contract', at: 'A sports platform on play credits', when: 'Mar to Aug 2026', line: 'Sole engineer on a paid build. Next.js, React, TypeScript and Convex.' },
    { role: 'Music video director', at: 'Toronto', when: 'From 2012', line: '{musicVideos} music videos made. {directedFilms} of them are still on YouTube.' },
    { role: 'AWS Certified AI Practitioner', at: 'AIF-C01', when: 'Passed 23 Jun 2026', line: '' },
];
export const TOOLS = 'Python, TypeScript, Node.js, React, Next.js, Convex, PostgreSQL. The Anthropic, OpenAI and Gemini APIs. Model Context Protocol.';
export const HOW = [
    ['Spec first, then code', 'The brief is written before anything is generated.'],
    ['A green test is not evidence', 'Before I trust a check I ask what a failure would look like through it.'],
    ['Wrong in ways I can name', 'Each one became a check.'],
];

/** Puts the figures into a line. A figure that did not load stays a dash, never a blank. */
export function filled(line, data) {
    return line.replace(/\{(\w+)\}/g, (_, key) => data?.figures?.[key] ?? data?.manual?.[key]?.value ?? '\u2013');
}
