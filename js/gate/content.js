import { GATES, fig, asOfLabel } from '../studio/slates.js';
import { SHIPS, SHIP_BASE } from '../studio/ships.js';

const wall = '/assets/studio/wall/';
const gateArt = ['fcp', 'rawbot', 'bib'];

export const HOME = [
    ['Open to', 'Roles. I direct agents.'],
    ['Base', 'Toronto'],
    ['Role', 'Software engineer, production AI'],
    ['Craft', 'Creative technologist, video director'],
    ['Status', 'Open to roles'],
];

export const PROJECTS = [
    ...GATES.map((gate, i) => ({
        ...gate, type: 'Cleared gate', art: `${wall}${gateArt[i]}.webp`,
        link: { href: gate.link, text: 'See it live' },
        detail: (data) => [
            `${fig(data?.figures, gate.big)} ${gate.sub}. ${gate.foot(data?.figures)}.`,
            asOfLabel(data?.generatedAt),
        ],
    })),
    ...SHIPS.map((ship) => ({
        ...ship, type: 'Just shipped', art: `${SHIP_BASE}${ship.file.replace('.gltf', '.webp')}`,
        detail: () => [ship.what, ship.call],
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
};
export const WORK_PROJECTS = PROJECTS.filter(({ id }) => id !== 'gold')
    .map((project) => ({ ...project, clip: WORK_CLIPS[project.id] }));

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
export const CREW_ROLES = [
    { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
    { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
    { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
    { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
    { name: 'Dark Shadow', job: 'Imagines the wild option and tries to break the work', actor: 4 },
];
export const CREW_CAST = [
    { name: 'pi.exe' },
    { name: 'Shadowbot I' },
    { name: 'Shadowbot II' },
    { name: 'Helper bot' },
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
