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
    {
        id: 'vegapunk', title: 'Dr. Vegapunk', type: 'Inspo', art: `${wall}vegapunk.webp`,
        detail: () => ['One mind, many bodies. Vegapunk splits his genius across six satellites, each carrying part of the work. This set runs on the same idea: one director, a crew of agents.'],
        link: { href: `${wall}vegapunk.webp`, text: 'View the poster' },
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
// The stage figures give each working role a visible counterpart on the Crew tab.
export const CREW_ROLES = [
    { name: 'Orchestrator', tool: 'Claude', job: 'Plans the work and coordinates handoffs.', actor: 3 },
    { name: 'Builder', tool: 'Codex', job: 'Implements changes and runs the checks.', actor: 1 },
    { name: 'Second opinion', tool: 'Gemini', job: 'Reviews decisions and surfaces alternatives.', actor: 2 },
    { name: 'Local runner', tool: 'pi', job: 'Runs tasks on the local machine.', actor: 0 },
];
export const CREW_CAST = [
    { name: 'PiKnight', job: 'Types at the floating violet keyboard.' },
    { name: 'Shadowbot I', job: 'Patrols stage left and welds in Build.' },
    { name: 'Shadowbot II', job: 'Patrols stage right and welds in Build.' },
    { name: 'Helper bot', job: 'Joins the Crew lineup with its lit visor.' },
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
