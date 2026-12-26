/* contact-card.js: ask for a time over WhatsApp, with the calendar and email one tap away.
 * James picked this order. The front room's Contact tab and the Contact window in James OS show the same card. */
import { CALL_TIMES, WA_USERNAME, requestHref, requestMessage } from '../whatsapp-rail.js';
import { EMAIL } from './content.js';

const element = (name, attributes = {}, ...children) => {
    const node = document.createElement(name);
    for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
    node.append(...children);
    return node;
};
const channelArt = {
    email: 'M3.5 5.5h17v13h-17zM4 6l8 7 8-7',
    book: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 10h18m-12 5 2 2 4-4',
    whatsapp: 'M5 17 3.5 21l4.3-1.1A9 9 0 1 0 5 17Zm4-8c1.3 3 2.4 4.1 5.4 5.5l1.4-1.3 1.3.9c.6.5-1.1 2.1-2.2 1.9-3.6-.5-6.7-3.6-7.3-7.1-.2-1.1 1.3-2.7 1.8-2l.9 1.3L9 9Z',
    resume: 'M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6',
    github: 'M8 20H5a2 2 0 0 1-2-2v-1m13 4v-3.5c0-1.2-.5-1.9-1-2.4 3-.4 5-1.7 5-5a4.5 4.5 0 0 0-1.1-3c.2-.9.1-2.1-.2-3.1-1.5 0-2.6.7-3.3 1.1a12 12 0 0 0-6.8 0C7.9 4.7 6.8 4 5.3 4 5 5 4.9 6.2 5.1 7.1A4.5 4.5 0 0 0 4 10.1c0 3.3 2 4.6 5 5-.6.5-1 1.3-1 2.4V21',
    studio: 'm12 3 2.6 5.6 6.1.8-4.5 4.4 1.2 6.2L12 17l-5.4 3 1.2-6.2-4.5-4.4 6.1-.8L12 3Z',
};
function channelIcon(icon) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    for (const [key, value] of Object.entries({
        viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.65',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
    })) svg.setAttribute(key, value);
    path.setAttribute('d', channelArt[icon]);
    svg.append(path);
    return element('span', { class: 'comm-icon', 'aria-hidden': 'true' }, svg);
}
const channel = (text, href, icon) => element('a', { class: 'action comm-tile system-row', href }, channelIcon(icon), text);

/** `still()` is true while nothing may move. */
export function contactCard({ still = () => false } = {}) {
    let when = null;
    const request = element('a', {
        class: 'action comm-request', 'data-wa': 'request-time', target: '_blank', rel: 'noopener',
    }, channelIcon('whatsapp'), 'Request a time on WhatsApp');
    const preview = element('p', { class: 'comm-preview', 'aria-live': 'polite' });
    const draft = () => {
        request.href = requestHref(when);
        preview.replaceChildren(element('b', {}, 'Your message'), requestMessage(when).trimEnd() + (when === 'other' ? ' …' : ''));
        if (!still()) preview.animate?.([{ opacity: .25 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    };
    const times = CALL_TIMES.map(({ id, label, hours }) => {
        const chip = element('button', { type: 'button', class: 'action comm-time', 'aria-pressed': 'false' }, element('b', {}, label), element('small', {}, hours));
        chip.addEventListener('click', () => {
            when = when === id ? null : id;
            for (const [i, node] of times.entries()) node.setAttribute('aria-pressed', String(CALL_TIMES[i].id === when));
            draft();
        });
        return chip;
    });
    // Some in-app browsers drop the WhatsApp hand-off without an error, so the name is always on screen too.
    const fallback = element('p', { class: 'comm-fallback' }, `No WhatsApp window? Search @${WA_USERNAME}, or write to `, element('a', { href: `mailto:${EMAIL}` }, EMAIL), '.');
    const card = element('section', { class: 'comm-channel', 'aria-labelledby': 'comm-title' },
        element('h3', { id: 'comm-title', class: 'sr-only' }, 'Talk to James'),
        element('p', {}, 'A free 15-minute call: a role, a collaboration or an AI build. Toronto time.'),
        element('div', { class: 'comm-times', role: 'group', 'aria-label': 'When suits you, Toronto time' }, ...times),
        request,
        element('div', { class: 'comm-direct' },
            element('a', { class: 'action', href: '/book' }, channelIcon('book'), 'Open calendar'),
            element('a', { class: 'action', href: `mailto:${EMAIL}` }, channelIcon('email'), 'Email')),
        element('div', { class: 'comm-tiles', role: 'group', 'aria-label': 'Other ways to reach James' },
            channel('Résumé', '/cv', 'resume'),
            channel('GitHub', 'https://github.com/DareDev256', 'github'),
            channel('S-Tier', 'https://stiersolutions.ca', 'studio')),
        preview, fallback);
    draft();
    return card;
}
