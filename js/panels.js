/* panels.js: the wall changes picture one panel at a time (4.103.0; its own file since 4.109.0).
 *
 * The Monitor and James OS both show a film in a flat box and turn it over like the LED wall in the front
 * room does. A canvas lies over the film for the length of the turn: every panel shows the old picture until
 * it is edge on, then the new one. The panel nearest to where the change starts goes first. */

export const TURN = 920;
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** How far one panel has turned, 0 to 1, when the whole change is at `turn`. The nearest goes first. */
export function panelTurn(turn, dx, dy) {
    return smooth((turn - Math.min(1, Math.hypot(dx, dy) / 2.1) * .66) / .34);
}

/** Draw a picture or a video frame over the whole of `target`, cropped like object-fit: cover. */
export function paint(target, pic, flip = false) {
    const c = target.getContext('2d');
    const w = target.width;
    const h = target.height;
    const pw = pic.videoWidth || pic.naturalWidth;
    const ph = pic.videoHeight || pic.naturalHeight;
    const s = Math.max(w / pw, h / ph);
    c.setTransform(1, 0, 0, flip ? -1 : 1, 0, flip ? h : 0);
    c.drawImage(pic, (pw - w / s) / 2, (ph - h / s) / 2, w / s, h / s, 0, 0, w, h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return target;
}

/** `canvas` lies over the film; `frameNow()` gives what the film shows at this moment, or null. */
export function makeTurn({ canvas, frameNow, doc = document, win = window, cols = 8, rows = 4 }) {
    let running = 0;
    return {
        /** `before` is a canvas with the old picture. `from` is where the change starts, as a fraction of the wall. */
        start(before, from = [.5, 1.1]) {
            if (!before) return;
            win.cancelAnimationFrame(running);
            const w = canvas.width = before.width;
            const h = canvas.height = before.height;
            const c = canvas.getContext('2d');
            const next = doc.createElement('canvas');
            next.width = w;
            next.height = h;
            const cw = w / cols;
            const ch = h / rows;
            const start = win.performance.now();
            const step = (time) => {
                const at = Math.min(1, Math.max(0, time - start) / TURN);
                const pic = frameNow();
                if (pic) paint(next, pic);
                c.clearRect(0, 0, w, h);
                for (let y = 0; y < rows; y += 1) {
                    for (let x = 0; x < cols; x += 1) {
                        const t = panelTurn(at, ((x + .5) / cols - from[0]) * w / h, (y + .5) / rows - from[1]);
                        // A panel that has finished is left clear, so the film itself shows through it.
                        if (t >= 1) continue;
                        const face = Math.cos(t * Math.PI);
                        const wide = cw * Math.abs(face);
                        c.fillStyle = '#000';
                        c.fillRect(x * cw, y * ch, cw + 1, ch + 1);
                        if (wide < 1) continue;
                        const left = x * cw + (cw - wide) / 2;
                        c.drawImage(face > 0 ? before : next, x * cw, y * ch, cw, ch, left, y * ch, wide, ch);
                        c.fillStyle = `rgba(0,0,0,${(.7 * (1 - Math.abs(face))).toFixed(3)})`;
                        c.fillRect(left, y * ch, wide, ch);
                    }
                }
                if (at < 1) running = win.requestAnimationFrame(step);
                else canvas.hidden = true;
            };
            canvas.hidden = false;
            step(start);
        },
        stop() {
            win.cancelAnimationFrame(running);
            canvas.hidden = true;
        },
    };
}
