/* el.js: the three small things every part of James OS builds with: an element, a line icon and a link. */

export function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) if (value !== null && value !== false) node.setAttribute(key, value);
    node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== ''));
    return node;
}

const SVG = 'http://www.w3.org/2000/svg';
/** One line weight for every icon, drawn on 24 by 24. */
export function icon(path) {
    const svg = document.createElementNS(SVG, 'svg'), line = document.createElementNS(SVG, 'path');
    for (const [key, value] of Object.entries({
        viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
    })) svg.setAttribute(key, value);
    line.setAttribute('d', path);
    svg.append(line);
    return svg;
}

/** Another site gets its own tab, and so does a PDF. One of ours leaves the front room's computer and takes the whole window. */
export function aim(a) {
    if (!/^https?:$/.test(a.protocol)) return a;
    if (a.origin !== location.origin || a.pathname.endsWith('.pdf')) { a.target = '_blank'; a.rel = 'noopener'; }
    else if (window.top !== window) a.target = '_top';
    return a;
}
export function link(text, href, attributes = {}) {
    const a = aim(el('a', { href, ...attributes }, text));
    if (a.target === '_blank' && a.origin !== location.origin) a.append(el('span', { 'aria-hidden': 'true' }, '\u00a0↗'));
    return a;
}
