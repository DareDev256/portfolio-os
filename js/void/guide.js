/* The words on the other side: what somebody is looking at, where it lives, and the way on and back. `scene.js` says where we are. */
import { STOPS } from './stops.js';

/** What the back room says, read from the source while somebody stands there; this morning's figures if GitHub does not answer. */
async function facts() {
    const get = (url) => fetch(url, { signal: AbortSignal.timeout?.(6000) }).then((answer) => (answer.ok ? answer.json() : null)).catch(() => null), api = 'https://api.github.com/repos/DareDev256/';
    const [ours, repo, fcp, cut] = await Promise.all([get('/data/figures.json'), get(`${api}fcp-mcp-server`), get(`${api}fcp-mcp-server/releases/latest`), get(`${api}terminal-video-editor/releases/latest`)]);
    const when = cut?.published_at && new Date(cut.published_at).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase().replace('.', '');
    return { stars: repo?.stargazers_count ?? ours?.figures?.stars, fcp: fcp?.tag_name ?? (ours?.figures?.pypiVersion && `v${ours.figures.pypiVersion}`), cut: cut?.tag_name, when };
}

export function makeGuide(box, { visit, leave, tell = () => {} }) {
    const part = (name) => box.querySelector(name), title = part('h2'), says = part('.says'), links = part('.links'), count = part('.count'), on = part('.on'), before = part('.before'), back = part('.back');
    let now = null, asked = false, kept = false;
    const step = (by) => { const i = STOPS.indexOf(now); if (i >= 0) visit(STOPS[(i + by + STOPS.length) % STOPS.length].id); };
    /** Leaving by the button and by the browser's own way back are the same thing. */
    const out = () => { if (kept) history.back(); else leave(); };
    on.addEventListener('click', () => step(1)); before.addEventListener('click', () => step(-1)); back.addEventListener('click', out);
    addEventListener('popstate', () => { if (kept) { kept = false; leave(); } });
    function write(stop) {
        now = stop;
        title.textContent = stop.title;
        says.replaceChildren(...stop.says.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
        links.replaceChildren(...stop.links.map(([text, href]) => Object.assign(document.createElement('a'), { textContent: text, href })));
        const i = STOPS.indexOf(stop);
        count.textContent = i < 0 ? '' : `${i + 1} of ${STOPS.length}`;
        on.hidden = before.hidden = i < 0;
    }
    return {
        get here() { return now; }, step, out,
        /** From the scene: 'go' and 'here' with a place, 'leave', 'home'. */
        async event(what, stop) {
            if (what === 'go') {
                if (!kept) { history.pushState({ void: stop.id }, ''); kept = true; }
                document.body.dataset.there = 'moving'; box.inert = false;
                write(stop);
            } else if (what === 'here') document.body.dataset.there = 'here';
            else if (what === 'leave') document.body.dataset.there = 'moving';
            else if (what === 'home') { delete document.body.dataset.there; box.inert = true; now = null; }
            if (stop?.kind === 'back' && !asked) { asked = true; tell(await facts()); }
        },
    };
}
