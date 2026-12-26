/* A small phone held sideways (4.115.0).
 *
 * The pages have a layout for a low, wide window from 761 px of width on (css: "A phone held sideways"). A phone with less
 * than that used to get the upright layout there, with the picture over the words. It now asks for 800 px, gets the same
 * screen as a bigger phone, and draws it a little smaller. Upright, the page's own tag comes back.
 */
const WIDE_ENOUGH = 760;

export function sideways(win = window) {
    const tag = win.document.querySelector('meta[name="viewport"]'), longest = Math.max(win.screen.width, win.screen.height);
    if (!tag || !longest || longest > WIDE_ENOUGH) return;
    const upright = tag.content, turned = win.matchMedia('(orientation: landscape)');
    const fit = () => { tag.content = turned.matches ? 'width=800, viewport-fit=cover' : upright; };
    turned.addEventListener('change', fit);
    fit();
}
