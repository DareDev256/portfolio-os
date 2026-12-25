import { GATES, DASH, fig, asOfLabel } from '../studio/slates.js';
import { SHIPS } from '../studio/ships.js';

const wall = '/assets/studio/wall/';
const gateArt = ['fcp', 'nin-logo', 'bib'];
const reel = '/assets/system/reel/';
const cuts = '/assets/gate/work/';
/** A hand-counted figure (figures.json "manual"), a dash when it is missing. */
const counted = (data, key) => data?.manual?.[key]?.value ?? DASH;

// Who he is, in the order a visitor asks. One tap shows all of it.
export const HOME = [
    ['Role', 'Software engineer, production AI'],
    ['Craft', 'Creative technologist, video director'],
    ['Base', 'Toronto'],
    ['Status', 'Open to roles. I direct agents.'],
];

/** The numbers beside his three proofs on the first screen. An empty string until the file is read. */
export const proof = (data) => data ? {
    films: `${counted(data, 'directedViewsShort')} views`,
    'g-fcp': `${fig(data.figures, 'stars')} GitHub stars`,
} : {};
/** What is running today, in words a visitor knows. [project on the Work tab, name, number] */
export const running = (data) => data ? [
    ['g-bib', 'Bodies In Boxes', `${fig(data.figures, 'bibRuns')} runs`],
    ['g-wiki', 'Nin Online wiki agent', `${fig(data.figures, 'wikiEdits')} edits`],
    ['g-fcp', 'Final Cut Pro tool', `v${fig(data.figures, 'pypiVersion')}, ${fig(data.figures, 'stars')} stars`],
] : [];

/* Nin Online: his role leads, the wiki and its bot are the proof. The title is his pick (James 2026-12-25),
 * and nothing here says the role is new or carries a date: he has paid for and directed art since 2019.
 * Every piece names its artist. Sources: the official History video at 15:26 for the monkey, the public
 * wiki for Keldo, Leno and the boomerang, James and the artist for the rest. The pictures are the ones the
 * public wiki already shows. */
export const NIN = {
    title: 'Creative, Nin Online', type: 'Hitspark', intro: `${wall}nin-logo.mp4`, at: '50% 42%',
    role: 'Creative direction and films for the ninja MMORPG.',
    commissioned: [
        ['Reyha, the boss of the Wooden Boomerang', 'Luu', { art: `${cuts}nin-reyha.webp` }],
        ['Wooden Boomerang', 'Fuze and Luu', { art: `${cuts}nin-boomerang.webp` }],
        ['Monkey summon, with another player', 'Zane', { href: 'https://www.youtube.com/watch?v=y9vkEAoVyos&t=926s' }],
        ['Keldo and Leno, two bosses, and their drops', 'Luu and Luhan'],
        ['Hanzo Mask', 'Fuze'],
        ['Mai, Cornrows and Double Cornrow hair', 'Fuze'],
    ],
    links: [
        { href: 'https://www.youtube.com/watch?v=H1BgFunLqYw', text: 'Watch a film' },
        { href: '/fandom-flow', text: 'The wiki' },
    ],
};

const FILMS = {
    id: 'films', title: 'Music videos', type: 'Director', art: `${reel}E7ZStZMn-ac.jpg`, at: '74% 50%', wall: { plaque: true },
    link: { href: '/monitor#reel', text: 'Watch the reel' },
    detail: (data) => [
        'I directed them, over ten years: Masicka, Casper TNG, King Louie, Street Bud.',
        `${counted(data, 'musicVideos')} made. ${counted(data, 'directedViews')} views on the ${counted(data, 'directedFilms')} still on YouTube.`,
    ],
};
const MANY_ROADS = {
    id: 'manyroads', title: 'Many Roads', type: 'My game', art: `${reel}site-manyroads.jpg`, wall: { poster: `${cuts}poster-manyroads.webp` },
    link: { href: 'https://playmanyroads.com', text: 'Play free' },
    detail: () => ['A Battle Network style roguelite in real Toronto. Fight as a duo on a grid where every attack is announced before it lands.', 'Free alpha, in your browser.'],
};
const CLIENT_SITES = {
    id: 'sites', title: 'Client sites', type: 'My studio, S-Tier Solutions', art: `${reel}site-kmoney.jpg`, wall: { poster: `${cuts}poster-sites.webp` },
    link: { href: '/monitor#sites', text: 'See them all' },
    // The number is the sites that answered when the figures were read, never the length of the list.
    detail: (data) => [`${fig(data?.figures, 'clientSitesUp')} sites live, built end to end: design, build, domain, deploy, mail.`,
        'Each picture opens the site.'],
    /** Nine front pages in place of one picture, each a link to the real thing. Names and addresses match /data/client-sites.json. */
    sites: [
        ['KMoney', 'https://officialkmoney.com', 'kmoney'], ['100BandPlan', 'https://100bandplan.com', 'bandplan'], ['Shortiie Raw', 'https://shortiieraw.com', 'shortiie'],
        ['NirvanaDeshaun Custom Builds', 'https://nirvanadeshaunbuilds.com', 'nirvana'], ['Dancehall Princess Canada', 'https://dancehallprincess.ca', 'dancehall'], ['Street Bud', 'https://officialstreetbud.com', 'streetbud'],
        ['ShopBayHQ', 'https://shopbayhq.com', 'shopbayhq'], ['Edson Legal', 'https://edsonlegal.com', 'edson'], ['SAVV4X', 'https://savv4x.com', 'savv4x'],
    ].map(([name, href, file]) => ({ name, href, art: `${cuts}site-${file}.webp` })),
};

// What each cleared gate is, in one line, before its numbers.
const GATE_WHAT = {
    'g-fcp': 'fcp-mcp-server lets an AI edit in Final Cut Pro. I built it, and it is open source.',
    'g-bib': 'A game I built with AI agents for a new Savv4x song. His video plays on top, and the song is the level.',
};
// What the words over the title say after "Cleared gate", what the button opens, and what hangs beside it.
const GATE_CARD = {
    'g-fcp': { title: 'AI editing for Final Cut Pro', short: 'Final Cut Pro AI', label: 'Cleared gate · Open source tool', art: `${cuts}g-fcp.webp`, at: '50% 84%', open: 'See the code', wall: { poster: `${cuts}poster-g-fcp.webp` } },
    'g-wiki': { short: 'Nin Online', label: 'Game studio · Hitspark' },
    'g-bib': { label: 'Cleared gate · Browser game', open: 'Play it', wall: { poster: `${cuts}poster-g-bib.webp` } },
};
const cleared = GATES.map((gate, i) => ({
    ...gate, type: 'Cleared gate', art: `${wall}${gateArt[i]}.webp`, at: '0 60%', ...GATE_CARD[gate.id],
    link: { href: gate.link, text: GATE_CARD[gate.id]?.open ?? 'See it live' },
    detail: (data) => [
        ...(GATE_WHAT[gate.id] ? [GATE_WHAT[gate.id]] : []),
        `${fig(data?.figures, gate.big)} ${gate.sub}. ${gate.foot(data?.figures)}.`,
        asOfLabel(data?.generatedAt),
    ],
}));
const [fcp, wiki, bib] = cleared;

// Shorter than the card on the old set, so a phone shows the button too.
const SHIP_WHAT = {
    paystub: 'A free check of a paystub against Ontario’s Employment Standards Act. The photo is read on your phone and never uploaded.',
};

// A tall phone shows a wide slice of the picture: this is where the slice sits so it cuts between two lines.
const SHIP_TALL = { paystub: '50% 65%' };

export const PROJECTS = [
    // The plaque on this wall is for one of these, so the films open the room.
    FILMS,
    fcp,
    // The role leads. The bot's live count stays, under it.
    { ...wiki, ...NIN, detail: (data) => [NIN.role, `I also run its wiki. ${wiki.detail(data)[0].replace(' reverted', '\u00a0reverted')}`] },
    bib,
    MANY_ROADS,
    CLIENT_SITES,
    // A real picture of each product. The files beside the 3D figures are their skins, not pictures.
    ...SHIPS.map((ship) => ({
        ...ship, title: ship.short ?? ship.title, type: 'Just shipped', art: `${cuts}${ship.id}.webp`, at: '50% 0', tallAt: SHIP_TALL[ship.id], wall: { figure: ship.id },
        detail: () => [SHIP_WHAT[ship.id] ?? ship.what, ship.call],
    })),
    {
        id: 'gold', title: 'Gold plaque · Dope Boy', type: 'On the wall', art: `${wall}gold-face.webp`,
        detail: () => ['Certified Canadian Gold single · Casper TNG, Dope Boy.'],
        link: { href: `${wall}gold-face.webp`, text: 'View the plaque' },
    },
];

const WORK_CLIPS = {
    'g-fcp': '/assets/studio/wall/fcp.mp4',
    'g-wiki': '/assets/studio/feeds/site-ninonline-v2.mp4',
    films: `${reel}E7ZStZMn-ac.mp4`,
    manyroads: '/assets/studio/feeds/site-manyroads.mp4',
    sites: '/assets/studio/feeds/site-kmoney.mp4',
};
export const WORK_PROJECTS = PROJECTS.filter(({ id }) => id !== 'gold')
    .map((project) => ({ ...project, clip: WORK_CLIPS[project.id], thumb: `${cuts}${project.id}-s.webp` }));

export const STYLE = [
    ['j4', 'Black Cat 4s'],
    ['stand', 'On his feet'], ['seated', 'In the chair'],
    ['lean', 'Lean in'], ['crouch', 'Crouch'],
];
export const MOVES = [
    ['bodyroll', 'Body roll'], ['armpump', 'Arm pump'], ['hipreach', 'Reach'],
];

export const PHOTO_SHOTS = [
    ['close', 'Close-up'], ['main', 'Hero'], ['full', 'Full fit'],
    ['side', 'Side'], ['back', 'From behind'],
];
export const ROOF = 'https://rooftop.jamesdare.com';
export const THRONE = {
    what: 'After hours the director takes the other chair. Every agent on this set answers to one person.',
    call: 'Arise.',
};
export const INSPIRATION = {
    title: 'Inspiration',
    art: `${wall}vegapunk.webp`,
    line: 'One mind, many bodies.',
    detail: 'Vegapunk splits his genius across six satellites, each carrying part of the work. This set runs on the same idea: one director, a crew of agents.',
};
// The stage figures give each working role a visible counterpart on the Crew tab.
export const EMAIL = 'dev@jamesdare.com';
export const CREW_LEAD = 'Five of the AI agents James directs.';
export const CREW_ROLES = [
    { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
    { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
    { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
    { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
    { name: 'Rogue', job: 'Imagines the wild option and tries to break the work', actor: 4 },
];
export const CREW_CAST = [
    { name: 'pi.exe' },
    { name: 'Shadowbot I' },
    { name: 'Shadowbot II' },
    { name: 'Shadowbot III' },
    { name: 'Rogue' },
];

export const COMPUTER = [
    {
        title: 'James OS', href: '/os',
        art: new URL('../../docs/screenshots/2026-11-15_passion-os-window-1280.png', import.meta.url).href,
    },
    {
        title: 'Monitor', href: '/monitor',
        art: new URL('../../docs/screenshots/2026-11-19_deglow-after-monitor-1440.png', import.meta.url).href,
    },
];

// Rogue's lines. He guides the tour and answers when somebody taps him.
export const ROGUE_LINES = {
    hello: 'That’s James. I’m Rogue. Want the tour?',
    // On a phone there is room for one short line above the two buttons.
    ask: 'I’m Rogue. Want the tour?',
    pokes: [
        'Careful. Breaking things is my job.',
        'Tap James. He’s got more in his pockets.',
        'Hit Free look and wander off. There’s a throne out there.',
        'Switch the theme. You’ll see who’s standing in the dark.',
        'Some doors only open if you type the right name.',
    ],
};
// Each stop: the tab, the line, where he holds (fractions of the screen), which side his bubble
// sits on, and what he flies over to point at.
export const rogueTour = (projects) => [
    { tab: 'home', line: 'James builds it, I try to break it. Stay close.', spot: [.262, .25], side: 'left', phone: { spot: [.2, .45], high: true } },
    { tab: 'home', line: 'Five doors down here. Tap one, or use your arrow keys.', spot: [.262, .25], side: 'left', point: '#tabs [role=tab]',
        phone: { spot: [.2, .45], high: true, line: 'Five doors down here. Tap one, or swipe.' } },
    { tab: 'work', project: 0, line: `This is the work. First up, ${projects[0]?.title ?? 'his projects'}.`, spot: [.055, .745], side: 'right', point: '#window-title', phone: { spot: [.17, .24] } },
    { tab: 'work', project: 1, line: `Then ${projects[1]?.title ?? 'the next one'}. Keep flipping, there’s more.`, spot: [.055, .745], side: 'right', point: '.project-nav', phone: { spot: [.17, .24] } },
    { tab: 'crew', line: 'The crew. pi.exe and me up front. The shadowbots keep to the back.', spot: [.408, .38], side: 'above', point: '.stage-cards button', phone: { spot: [.70, .61], point: '.crew-cards button' } },
    { tab: 'build', line: 'pi.exe is getting a new body. Mind the sparks.', spot: [.40, .21], side: 'right', phone: { spot: [.80, .57] } },
    { tab: 'on-set', line: 'The throne. Free look gets you here on your own.', spot: [.055, .745], side: 'right', point: '#gate-look', phone: { spot: [.16, .57] } },
    { tab: 'contact', line: 'That’s the loop. Want to talk to him? Pick a time right here.', spot: [.262, .25], side: 'left', point: '.comm-request', phone: { spot: [.16, .60] } },
];
