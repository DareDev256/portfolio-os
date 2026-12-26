/* film.js: the film behind the home screen, and the turn from one to the next.
 *
 * The films and stills are the ones on the wall in the front room (js/gate/wall.js). The still is up at once, the film
 * takes over when its first frame is there, and the panels turn over from the picture that was on. */
import { makeTurn, paint } from '../panels.js';

const FILES = '/assets/gate/work/wall-';
const AV1 = 'video/mp4; codecs="av01.0.05M.08"';
/** A phone has a cut of its own, four by three. */
export const stillOf = ({ file }, small) => `${FILES}${file}${small ? '-s' : ''}.webp`;
export const thumbOf = ({ file }) => `${FILES}${file}-t.webp`;

export function makeFilm({ box, floor, small = false, reduce = false, saves = false }) {
    const video = box.querySelector('video'), still = box.querySelector('.still');
    const canDraw = !!window.CanvasRenderingContext2D;
    const ending = `${small ? '-s' : ''}${video.canPlayType?.(AV1) === 'probably' ? '-av1.mp4' : '.mp4'}`;
    let up = null, held = reduce || saves, away = false;

    const run = () => { if (up && !held && !away) video.play()?.catch?.(() => {}); };
    // What the screen shows at this moment, or null while there is nothing to copy.
    const frameNow = () => {
        if (still.hidden && video.readyState >= 2 && video.videoWidth) return video;
        return still.complete && still.naturalWidth ? still : null;
    };
    const turn = makeTurn({ canvas: box.querySelector('.turn'), frameNow });

    function copy() {
        const { width, height } = box.getBoundingClientRect(), pic = frameNow();
        if (!canDraw || reduce || !width || !height || !pic) return null;
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = Math.round(960 * height / width);
        return paint(canvas, pic);
    }
    /* The black floor under the screen takes the film's colour: the same picture, upside down, very small. */
    function mirror() {
        const pic = canDraw && floor && frameNow();
        if (pic) paint(floor, pic, true);
    }
    if (canDraw && floor) setInterval(() => { if (!document.hidden && !away && (!held || still.hidden === false)) mirror(); }, 250);

    video.muted = video.defaultMuted = true;
    video.addEventListener('playing', () => { still.hidden = true; });
    // The Nin logo is drawn once and then holds: the film goes back to the held part, not to the start.
    video.addEventListener('ended', () => {
        if (!up?.hold) return;
        video.currentTime = up.hold;
        run();
    });
    still.addEventListener('load', mirror);

    return {
        /** `from` is where the change starts, as a share of the screen: the panel nearest to it turns first. */
        show(piece, from) {
            if (up === piece) return;
            const before = up && copy();
            up = piece;
            still.src = stillOf(piece, small);
            still.hidden = false;
            video.loop = !piece.hold;
            video.src = `${FILES}${piece.file}${ending}`;
            run();
            if (before) turn.start(before, from);
        },
        hold(next) {
            held = next;
            if (held) video.pause(); else run();
        },
        /** A game runs over it. */
        away(next) {
            away = next;
            if (away) video.pause(); else run();
        },
        get held() { return held; },
    };
}
