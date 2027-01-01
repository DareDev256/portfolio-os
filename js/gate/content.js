import { GATES, DASH, fig, asOfLabel } from '../studio/slates.js';
import { SHIPS } from '../studio/ships.js';
import { CLIPS } from './wall.js';

const wall = '/assets/studio/wall/';
const cuts = '/assets/gate/work/';
/** A hand-counted figure (figures.json "manual"), a dash when it is missing. */
const counted = (data, key) => data?.manual?.[key]?.value ?? DASH;
/** ", counted 11 Feb 2026". Nothing when the file has not said. */
const countedOn = (data, key) => {
    const day = data?.manual?.[key]?.asOf;
    return day ? `, counted ${new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}` : '';
};

// Who he is, in the order a visitor asks. One tap shows all of it.
export const HOME = [
    ['Role', 'Creative technologist'],
    ['Craft', 'Software engineer, video director'],
    ['Base', 'Toronto'],
    ['Status', 'Open to roles'],
];

/** What stands under a row on the first screen: today's number, or plain words when the file has none. The build writes them into
 *  the page (tools/page-record.mjs), and the room reads them again. PyPI counts downloads, so the page says downloads. */
export const proof = (data) => {
    const say = (key, words, plain) => fig(data?.figures, key) === DASH ? plain : words(fig(data.figures, key));
    return {
        stier: say('clientSitesUp', (count) => `My studio, ${count} client sites live`, 'My studio, Toronto'),
        'g-fcp': say('installs', (count) => `${count} downloads a month`, 'My open source tool'),
    };
};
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
    title: 'Creative Director, Nin Online', type: 'Hitspark',
    // One time round: the studio's own logo, the fights, then the game on a Mac. All but the logo is from his film, which is on
    // its channel.
    stay: 6.4,
    films: [[0, 'Nin Online', 'creative direction and films'], [2.29, 'Nin Online on Mac', 'players’ clips, my edit'], [5.04, 'Nin Online on Mac', 'a film I made']],
    role: 'Creative direction and films for the ninja MMORPG.',
    // His list of 25 December, with the names their public wiki pages carry (ninonline.fandom.com). Only what James said may be listed.
    commissioned: [
        ['Reyha, the boomerang’s boss', 'Luu', { art: `${cuts}nin-reyha.webp` }],
        ['Wooden Boomerang', 'Fuze and Luu', { art: `${cuts}nin-boomerang.webp` }],
        ['Monkey summon, with another player', 'Zane', { href: 'https://www.youtube.com/watch?v=y9vkEAoVyos&t=926s' }],
        ['Keldo, Leno and their drops', 'Luu and Luhan'],
        ['Black Criminal Trench Coat', 'Luu'],
        ['Black Criminal Mask', 'Fuze, reworked by Luu'],
        ['Square Glasses, Moustache Beard and Romaji Bandit Pants', 'Luu'],
        ['Hanzo, Tengu and Old Tengu Masks', 'Fuze'],
        ['Jiangshi Hat, and Tenegui Towel Hats in seven colours', 'Fuze'],
        ['Mai, Cornrows and Double Cornrow hair', 'Fuze'],
    ],
    links: [
        { href: 'https://www.youtube.com/watch?v=H1BgFunLqYw', text: 'Watch a film', art: `${cuts}nin-film.webp` },
        { href: '/fandom-flow', text: 'The wiki' },
    ],
};

/* The six films on the Monitor's Reel, in its order. tests/os.test.js compares the two. The King Louie and Masicka videos he
 * filmed and somebody else directed. */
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

const FILMS = {
    id: 'films', title: 'Music videos', type: 'Director', beside: { plaque: true },
    // The first time round three of the four, so Nin Online is up before a quarter of a minute has passed.
    stay: 8.9, first: 7.7,
    // Whose video is on the wall, and from which second. Every shot is one he directed.
    films: [[0, 'Shortiie Raw', 'Fire'], [2.71, 'Street Bud', 'Run My Check Up'], [5.17, 'Casper TNG, with Fresh', 'Dope Boy'], [7.71, 'Street Bud', 'No Cap']],
    // Each of them on the wall by itself.
    videos: REEL,
    link: { href: '/monitor#reel', text: 'Watch the reel' },
    // On the King Louie and Masicka videos somebody else directed, so neither is ever counted as his direction.
    detail: (data) => [
        `${counted(data, 'musicVideos')} made since 2012. Dope Boy, which I directed, is certified Gold in Canada.`,
        `${counted(data, 'directedViews')} views on ${counted(data, 'directedFilms')} videos${countedOn(data, 'directedViews')}. On two of these six I was behind the camera.`,
    ],
};
const MANY_ROADS = {
    id: 'manyroads', title: 'Many Roads', type: 'My game',
    link: { href: 'https://playmanyroads.com', text: 'Play free' },
    detail: () => ['A Battle Network style roguelite in real Toronto. Fight as a duo on a grid where every attack is announced before it lands.', 'Free alpha, in your browser.'],
};
/** His studio. Its film opens the front page (James 2026-12-25). */
export const STUDIO = { name: 'S-Tier Solutions', href: 'https://stiersolutions.ca' };
const STIER = {
    id: 'stier', title: STUDIO.name, type: 'My studio',
    label: 'My studio · Founder',
    // One time round, like every `stay`. The first time it gives way after its second site, so his music videos are on the
    // wall five seconds after somebody arrives.
    stay: 8.3, first: 5.2,
    // What the page says about the film that is on the wall, and from which second: whose it is, and his part in it. The names
    // are the ones on the studio's own work page. `true` at the end: the picture says it itself, so the words on the wall step aside.
    films: [[0, 'Dimes Caribbean', 'restaurant site by my studio'], [1.92, 'Dimes Caribbean', 'order planner by my studio'], [3.46, 'NirvanaDeshaun', 'home builder’s site by my studio'],
        [5.29, 'Paystub Checker', 'a free Ontario tool I built'], [6.96, STUDIO.name, 'my studio in Toronto', true]],
    link: { href: STUDIO.href, text: 'Watch the full film' },
    links: [{ href: STUDIO.href, text: 'Watch the full film' }, { href: `${STUDIO.href}/work/`, text: 'Case studies' }],
    detail: (data) => [
        `I founded it, and I design and build what it ships: sites, software and AI tools for businesses.${fig(data?.figures, 'clientSitesUp') === DASH ? '' : ` ${fig(data.figures, 'clientSitesUp')}\u00a0client sites are live.`}`,
        'On the wall: a restaurant, a home builder and a free paystub check.',
    ],
};

// Every word is on the studio's public case study, and the film is the public front page.
const EDSON = {
    id: 'edson', title: 'Edson Legal', type: 'Client', label: 'Client · Law firm',
    stay: 7.4, first: 5.2,
    films: [[0, 'Edson Legal', 'the live site I work on']],
    link: { href: 'https://edsonlegal.com', text: 'See it live' },
    links: [{ href: 'https://edsonlegal.com', text: 'See it live' }, { href: `${STUDIO.href}/work/edson/`, text: 'Case study' }],
    detail: () => [
        'A North York personal-injury and disability firm kept the site its clients know. I fixed what sits under it: security, search and the lead forms.',
        'On its front page, a lens reads the Charter of Rights as you move over it. Live since 3\u00a0November 2026.',
    ],
};

// His words, 28 December 2026. Audi: he directed, shot and edited it, it was for a manager's course, and Audi is fine with it here.
// Le Mans: he directed, shot and edited it too, and Mina is fine with it here. Paint protection film and ceramic coating; it played in the showroom at Audi Midtown. Not their website.
// The loop keeps to the cars: nobody's face, no licence plate.
const CARS = {
    id: 'cars', title: 'Car films', type: 'Clients', label: 'Clients · Cars',
    stay: 14.2,
    films: [[0, 'Audi Downtown Toronto', 'my film'], [6.46, 'Le Mans Detailing', 'my film']],
    link: { href: '/book', text: 'Book a call' },
    detail: () => [
        'Two films I directed, shot and edited.',
        'The TT RS for Audi Downtown Toronto, for a manager’s course. Paint protection and ceramic coating for Le Mans Detailing, played in Audi Midtown’s showroom.',
    ],
};

// Every client site he built, rebuilt or looks after, on one card (James 2026-12-25). The list is the file the daily check writes, so a
// site that did not answer this morning is not offered, and no client is named here by hand. On the film every site carries
// its own address.
const SITES = {
    id: 'sites', title: 'Client sites', type: STUDIO.name, label: `${STUDIO.name} · Websites`,
    stay: 9,
    roster: '/data/client-sites.json',
    link: { href: `${STUDIO.href}/work/`, text: 'Case studies' },
    detail: (data) => [`${fig(data?.figures, 'clientSitesUp')} are live. I built, rebuilt or look after each one: design, build, domain, deploy and mail.`],
};

// What each cleared gate is, in one line, before its numbers.
const GATE_WHAT = {
    'g-fcp': 'fcp-mcp-server lets an AI edit in Final Cut Pro. I built it, and it is open source.',
    'g-bib': 'A game I built with AI agents for a new Savv4x song. His video plays on top, and the song is the level.',
};
// What the words over the title say after "Cleared gate", what the button opens, and what hangs beside it.
const GATE_CARD = {
    'g-fcp': {
        title: 'AI editing for Final Cut Pro', short: 'Final Cut Pro AI', label: 'Cleared gate · Open source tool', open: 'See the code',
        stay: 7.6, first: 6.2, films: [[0, 'Final Cut Pro AI', 'a demo of the tool I built']],
    },
    'g-wiki': { short: 'Nin Online', label: 'Game studio · Hitspark' },
    'g-bib': { label: 'Cleared gate · Browser game', open: 'Play it' },
};
const cleared = GATES.map((gate) => ({
    ...gate, type: 'Cleared gate', ...GATE_CARD[gate.id],
    link: { href: gate.link, text: GATE_CARD[gate.id]?.open ?? 'See it live' },
    detail: (data) => [
        ...(GATE_WHAT[gate.id] ? [GATE_WHAT[gate.id]] : []),
        // The Monitor sets these apart with dots. In a sentence a dot can end up at the start of a line.
        `${fig(data?.figures, gate.big)} ${gate.sub}. ${gate.foot(data?.figures).replaceAll(' · ', ', ')}.`,
        asOfLabel(data?.generatedAt),
    ],
}));
const [fcp, wiki, bib] = cleared;

// James, 27 December: the Christmas filter and the squats, with the films made for them, and one that shows every filter that is
// public. The views are Snapchat's own count for Christmas Glow (My Lenses, Insights): 79,248 on 25 December and 423.1K on the
// 26th, UTC. They are the first two whole days, so the numbers never go out of date. Same two days: 312.4K plays, 14,250 shares.
// Three are Shortiie Raw's. They Say I'm AI and Holla At Me are his own (account solutionsz), public since the same afternoon.
const LENS = 'https://www.snapchat.com/lens/';
const FILTERS = {
    id: 'filters', title: 'Snapchat filters', type: 'AR filters, for Shortiie Raw and my own',
    stay: 16.5,
    films: [[0, 'Snapchat filters', 'five I built'], [1.83, 'For Shortiie Raw', 'RATED R Squats'], [4.25, 'For Shortiie Raw', 'Countdown Glow'], [6.67, 'My own', 'They Say I’m AI'], [8.42, 'My own', 'Holla At Me'], [10.25, 'For Shortiie Raw', 'Christmas Glow']],
    listed: 'The filters',
    // Each with its own film: the chart, the commercial, the clip from the filter.
    videos: [
        { id: 'glow', title: 'Christmas Glow', artist: 'lights and snow', seen: '502K', href: `${LENS}8fca8e8e91944a258da2374e081d812a` },
        { id: 'squatad', title: 'RATED R Squats', artist: 'counts full squats', href: `${LENS}5a6f740c456d4cd89f139cb3d19abef5` },
        { id: 'countdown', title: 'Countdown Glow', artist: 'counts down to 2027', href: `${LENS}316844c2958340b7907d89abd15c3b07` },
        { id: 'saidai', title: 'They Say I’m AI', artist: 'my own', href: `${LENS}b089196a927d4ab7ad48cfee30d29015` },
        { id: 'holla', title: 'Holla At Me', artist: 'my own', href: `${LENS}201757985ce74eaabba03f6b47ce862d` },
    ],
    verb: 'Try',
    link: { href: 'https://www.snapchat.com/@shortiieraw', text: 'Shortiie Raw on Snapchat' },
    detail: () => ['Five I built: three for Shortiie Raw, two of my own. All public.', 'Christmas Glow in 2 days: 502,400 views, 312,400 plays and 14,250 shares. People shown are AI-made or stock.'],
};

// Shorter than the card on the old set, so a phone shows the button too.
const SHIP_WHAT = {
    paystub: 'A free check of a paystub against Ontario’s Employment Standards Act. The photo is read on your phone and never uploaded.',
};

export const PROJECTS = [
    // Nin Online, then Edson Legal, and from there the most valuable first (James 2026-12-26). The front page has its own order.
    // The role leads. The bot's live count stays, under it.
    { ...wiki, ...NIN, detail: (data) => [NIN.role, `I also run its wiki. ${wiki.detail(data)[0].replace(' reverted', '\u00a0reverted')}`] },
    EDSON,
    STIER,
    fcp,
    FILMS,
    CARS,
    SITES,
    ...SHIPS.map((ship) => ({
        ...ship, title: ship.short ?? ship.title, type: 'Just shipped', beside: { figure: ship.id },
        detail: () => [SHIP_WHAT[ship.id] ?? ship.what, ship.call],
    })),
    MANY_ROADS,
    bib,
    FILTERS,
    {
        id: 'gold', title: 'Gold plaque · Dope Boy', type: 'On the wall', art: `${wall}gold-face.webp`,
        detail: () => ['Certified Canadian Gold single · Casper TNG, Dope Boy.'],
        link: { href: `${wall}gold-face.webp`, text: 'View the plaque' },
    },
];
/** The line under a film on the wall. A music video he directed says so. On the two he only filmed somebody else did. */
export const creditOf = (who, what) => REEL.some(({ artist, title, part }) => artist === who && title === what && part === 'Director') ? `${what}, directed by James` : what;

/** What he did on each piece, in a few words, for the grid on a phone. The long version is the first sentence of its card. */
export const DID = {
    cars: 'Directed, shot and edited',
    'g-wiki': 'Creative direction, films', edson: 'Security, search and forms', stier: 'Founder, design and build', 'g-fcp': 'Built it, open source',
    // Without its numbers a line says only what he did.
    films: (data) => `Director and camera${data?.manual?.viewsDope ? `. Dope Boy ${counted(data, 'viewsDope')} views, No Cap ${counted(data, 'viewsNocap')}` : ''}`,
    sites: (data) => (fig(data?.figures, 'clientSitesUp') === DASH ? 'Built or looked after' : `${fig(data.figures, 'clientSitesUp')} live, built or looked after`), onelesson: 'Hackathon finalist', paystub: 'Free tool I built',
    stagecheck: 'My guides for demo day', manyroads: 'My game, free alpha', 'g-bib': 'Game for a Savv4x song', filters: 'Five I built',
};
/** Pieces whose picture says more when it is cut closer, for that same grid. */
export const CLOSER = ['edson', 'g-fcp', 'paystub', 'stagecheck', 'onelesson', 'films'];
/** Everything on the Work tab. */
export const WORK_PROJECTS = PROJECTS.filter(({ id }) => id !== 'gold')
    .map((project) => ({ ...project, thumb: `${cuts}wall-${CLIPS[project.id].file}-t.webp` }));
/** What takes turns on the wall in the front room: the four he works on now, each with a row, and his music videos after the
 *  studio's film. Their row is the line with the views, under his name. */
export const ON_STAGE = ['stier', 'films', 'g-wiki', 'g-fcp', 'edson'];
/** The colour each piece gives the page: the line under the open row, the tab you are on. */
export const ACCENT = {
    films: '#ff7a45', stier: '#ff5638', edson: '#f2bf45', sites: '#5be3a0', cars: '#ff3b30', 'g-wiki': '#7ccdf6', manyroads: '#ffb27a', 'g-bib': '#ff4668', 'g-fcp': '#35dfe6', filters: '#fffc00', 'video-glow': '#ffd36b', 'video-squatad': '#fffc00', 'video-countdown': '#ffd36b', 'video-saidai': '#4dff9a', 'video-holla': '#ffd400', onelesson: '#ff5a5a', paystub: '#ffe500', stagecheck: '#ffd21f',
};

export const STYLE = [
    ['j4', 'Black Cat 4s'],
    ['stand', 'On his feet'], ['seated', 'In the chair'],
    ['lean', 'Lean in'], ['crouch', 'Crouch'],
];
// His own first (js/gate/gestures.js), then the dances.
export const MOVES = [
    ['palm', 'Open a rift'], ['cut', 'Cut the air'], ['hood', 'Tug the hood'],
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
export const EMAIL = 'dev@jamesdare.com';
export const CREW_LEAD = 'Five of the AI agents James directs.';
/** One set of names: the card, the label under the figure and the tour all say the role. `actor` is the figure it is. */
export const CREW_ROLES = [
    { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
    { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
    { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
    { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
    { name: 'Rogue', job: 'Imagines the wild option and tries to break the work', actor: 4 },
];

export const COMPUTER = [
    {
        title: 'James OS', href: '/os',
        art: '/assets/gate/work/os.webp',
    },
    {
        title: 'Monitor', href: '/monitor',
        art: '/assets/gate/work/monitor.webp',
    },
];

// Rogue's lines. He guides the tour and answers when somebody taps him.
export const ROGUE_LINES = {
    hello: 'That’s James. I’m Rogue. Want the tour?',
    pokes: [
        'Careful. Breaking things is my job.',
        'Tap James. He’s got more in his pockets.',
        'Hit Free look and wander off. There’s a throne out there.',
        'Switch the theme. You’ll see who’s standing in the dark.',
        'Some doors only open if you type the right name.',
        'There’s a crack in this room. Hit Free look and you’ll see it.',
    ],
};
// Each stop: the tab, the line, where he holds (fractions of the screen), which side his bubble
// sits on, and what he flies over to point at.
const called = (project, other) => project?.short ?? project?.title ?? other;
export const rogueTour = (projects) => [
    { tab: 'home', line: 'James builds it, I try to break it. Stay close.', spot: [.47, .24], side: 'right', phone: { spot: [.2, .45] } },
    { tab: 'home', line: 'Five doors down here. Or walk him off the right-hand side.', spot: [.47, .24], side: 'right', point: '#tabs [role=tab]',
        phone: { spot: [.2, .45], line: 'Five doors down here. Tap one, or swipe.' } },
    { tab: 'work', project: 0, line: `This is the work. First up, ${called(projects[0], 'his projects')}.`, spot: [.36, .62], side: 'right', point: '.project h3', phone: { spot: [.17, .24] } },
    { tab: 'work', project: 1, line: `Then ${called(projects[1], 'the next one')}. Keep flipping, there’s more.`, spot: [.36, .62], side: 'right', point: '.project-nav', phone: { spot: [.17, .24] } },
    { tab: 'crew', line: 'The crew. The local runner and me up front. The other three keep to the back.', spot: [.408, .38], side: 'above', point: '.crew-cards button', column: { spot: [.62, .36] }, phone: { spot: [.70, .61] } },
    { tab: 'build', line: 'The local runner is getting a new body. Mind the sparks.', spot: [.40, .21], side: 'right', column: { spot: [.36, .24] }, phone: { spot: [.80, .57] } },
    { tab: 'on-set', line: 'The throne. Free look gets you here on your own.', spot: [.055, .745], side: 'right', point: '#gate-look', phone: { spot: [.16, .57] } },
    { tab: 'contact', line: 'That’s the loop. Want to talk to him? Pick a time right here.', spot: [.262, .25], side: 'left', point: '.comm-request', column: { spot: [.40, .27], side: 'below' }, phone: { spot: [.16, .60] } },
];
