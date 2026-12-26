/* Talk-to-me block: book a free 15-minute intro call, or message on WhatsApp.
 *
 * Drop-in for any page:  <div data-book-intro data-site="tdots" data-theme="dark"></div>
 *                        <script src="https://jamesdare.com/booking/widget.js" defer></script>
 * data-site: "jamesdare" (default) | "tdots"  · data-theme: "light" (default) | "dark"
 * data-days="5": show that many days first (the last one the next Saturday or Sunday), the rest behind "More dates". Without it every day shows.
 * With data-skin="system" the rest is on /book, and without data-days there are four.
 * /book?at=<ISO start> opens on that day with that time chosen, when it is still open.
 *
 * Times come live from /api/slots (James's real calendar, busy-only). If the calendar cannot be read
 * the block says so and offers WhatsApp instead; it never shows a time it has not just confirmed.
 */
(() => {
    // Same origin on jamesdare.com (apex redirects to www, and a redirected POST loses CORS); absolute elsewhere.
    const API = /(^|\.)jamesdare\.com$/.test(location.hostname) ? '/api' : 'https://www.jamesdare.com/api';
    const WA = 'https://wa.me/@JamesOD6?text='; // the handle js/whatsapp-rail.js uses: no phone number on the site
    const TZ = 'America/Toronto';
    const COPY = {
        // The same words as on Contact and on the Monitor's Call: one booking, in three places.
        jamesdare: { h: 'Book a 15-minute call', sub: 'Free: a role, a collaboration or an AI build. Google sends the invite.', wa: 'Hi James, I found you on jamesdare.com.', talk: 'Request a time on WhatsApp', zone: 'Live, Toronto time' },
        tdots: { h: 'Book a free 15-min call', sub: 'Tell me about your business. Website, video, or an AI tool. No pitch deck needed.', wa: 'Hi James, I want a site. My Instagram is @' },
    };
    const css = `
.bk{--bg:#fff;--fg:#0a0a0a;--mute:#5c5c5c;--line:#e4e4e4;--acc:#e8401c;--chip:#f3f3f3;font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:22px;width:100%;max-width:640px;min-width:0;margin:0 auto;box-sizing:border-box;overflow:hidden}
.bk[data-theme=dark]{--bg:#0b0b0b;--fg:#f5f5f5;--mute:#a3a3a3;--line:#262626;--chip:#171717}
.bk *{box-sizing:border-box;min-width:0}.bk h3{margin:0 0 4px;font-size:22px;letter-spacing:-.01em}.bk p{margin:0 0 16px;color:var(--mute)}
.bk .days{min-width:0;display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px}
.bk button{font:inherit;cursor:pointer;border-radius:10px;border:1px solid var(--line);background:var(--chip);color:var(--fg);padding:9px 12px;min-height:40px}
.bk button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.bk .days button{flex:0 0 auto;white-space:nowrap}.bk .times{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin-bottom:14px}
.bk form{display:grid;gap:10px}.bk input,.bk textarea{font:inherit;width:100%;padding:11px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}
.bk .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}.bk .go{background:var(--acc);border-color:var(--acc);color:#fff;font-weight:600;flex:1}
.bk .wa{background:transparent;flex:1;text-decoration:none;color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:9px 12px;text-align:center;min-height:40px;display:inline-flex;align-items:center;justify-content:center}
.bk label{display:grid;gap:5px;font-size:14px;color:var(--mute)}.bk button:disabled{background:transparent;border-color:var(--line);color:var(--mute);cursor:not-allowed}.bk .msg{margin-top:12px;font-weight:500}.bk .hp{position:absolute;left:-9999px;height:0;width:0;opacity:0}
.bk .tz{font-size:12px;color:var(--mute);margin:-6px 0 12px}.bk [hidden]{display:none!important}
.bk .chosen{display:flex;justify-content:space-between;gap:12px;width:100%;margin:0 0 14px;font-weight:600;text-align:left}.bk .chosen u{font-weight:500;text-underline-offset:3px}`;
    // One way to write a day and a time on all of James's pages, Mon 28 Dec, 4:45 pm: js/gate/contact-card.js writes them like this too.
    const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    /* The first days, and in the last place the next Saturday or Sunday when none of them is one: not everybody is free on a weekday. */
    const firstDays = (days, count) => {
        const head = days.slice(0, count), weekend = (day) => /^S/.test(day), next = days.slice(count).find(weekend);
        return next && !head.some(weekend) ? [...head.slice(0, -1), next] : head;
    };
    const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M/, (_, half) => `\u00a0${half.toLowerCase()}m`);
    const el = (tag, attrs = {}, ...kids) => {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) k === 'on' ? Object.entries(v).forEach(([e, f]) => n.addEventListener(e, f)) : n.setAttribute(k, v);
        for (const c of kids) n.append(c);
        return n;
    };
    // The name of a field stays on the screen while someone types in it.
    const field = (label, input) => el('label', {}, label, input);


    /* data-skin="system": jamesdare.com's own look, on the Monitor's wall. The page's stylesheet
     * (css/monitor.css) draws it; only the hidden field that catches bots is styled here. */
    const sysCss = '.avail .bk-hp{position:absolute;left:-9999px;height:0;width:0;opacity:0}';
    async function mountSystem(host) {
        if (!document.getElementById('bk-sys-css')) document.head.append(el('style', { id: 'bk-sys-css' }, sysCss));
        const box = el('div', { class: 'avail' });
        const stamp = el('span', { class: 'stamp' }, 'Checking…');
        box.append(el('div', { class: 'avail-head' }, el('span', { class: 'label' }, 'Book a 15-minute call'), stamp));
        host.replaceChildren(box);
        let data;
        try { data = await fetch(`${API}/slots`, { cache: 'no-store' }).then((r) => r.json()); } catch { data = { slots: [] }; }
        if (!data.slots?.length) {
            stamp.textContent = data.complete === false ? 'Paused' : 'Full'; stamp.dataset.state = 'stale';
            box.append(el('p', { class: 'avail-note' }, 'No open times right now. WhatsApp or email reaches James directly.'));
            return;
        }
        stamp.textContent = 'Live, Toronto time';
        const byDay = new Map();
        for (const s of data.slots) { const d = fmtDay(s); byDay.set(d, [...(byDay.get(d) || []), s]); }
        let picked = null;
        const go = el('button', { class: 'btn', type: 'submit', disabled: '' }, 'Choose a time above');
        const when = el('p', { class: 'bk-when' });
        const list = el('ul', { class: 'avail-list' });
        // Pressing the chosen time again lets it go.
        const choose = (button, s) => {
            picked = button ? s : null; box.querySelectorAll('button.avail-slot').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
            go.disabled = !button;
            if (button) { when.textContent = `${fmtDay(s)}, ${fmtTime(s)}`; go.textContent = `Book ${when.textContent}`; }
        };
        firstDays([...byDay.keys()], Number(host.dataset.days) || 4).forEach((d) => {
            const slots = byDay.get(d);
            const chips = el('span', { class: 'avail-slots' }, ...slots.slice(0, 4).map((s) => el('button', { type: 'button', class: 'avail-slot', 'aria-pressed': 'false', on: { click: ({ currentTarget: button }) => {
                choose(button.getAttribute('aria-pressed') === 'true' ? null : button, s);
            } } }, fmtTime(s))));
            // Four of them fit. The fifth place says how many more that day has, and opens the calendar on that day.
            if (slots.length > 4) chips.append(el('a', { class: 'avail-slot is-more', href: `/book?at=${encodeURIComponent(slots[4])}`, 'aria-label': `${slots.length - 4} more times on ${d}` }, `+${slots.length - 4}`));
            list.append(el('li', { class: 'avail-row' }, el('span', { class: 'avail-day' }, d), chips));
        });
        const name = el('input', { class: 'chat-input', name: 'name', autocomplete: 'name', required: '' });
        const email = el('input', { class: 'chat-input', name: 'email', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', required: '' });
        const note = el('input', { class: 'chat-input', name: 'note', maxlength: '500' });
        const hp = el('input', { name: 'website', class: 'bk-hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
        const msg = el('p', { class: 'avail-note', role: 'status', 'aria-live': 'polite' });
        const form = el('form', { class: 'bk-form', on: { submit: async (e) => {
            e.preventDefault(); if (!picked) return;
            go.disabled = true; msg.textContent = 'Booking…';
            try {
                const r = await fetch(`${API}/book`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name.value, email: email.value, note: note.value, website: hp.value, site: 'jamesdare', start: picked }) });
                const j = await r.json();
                if (j.ok) { list.remove(); form.replaceChildren(el('p', { class: 'avail-note' }, `Booked: ${fmtDay(picked)}, ${fmtTime(picked)} Toronto time. The invite with a Meet link is on its way to ${email.value}.`)); stamp.textContent = 'Booked'; return; }
                msg.textContent = j.error || 'Something went wrong. Try WhatsApp.'; go.disabled = false;
            } catch { msg.textContent = 'Could not reach the booking service. Try WhatsApp.'; go.disabled = false; }
        } } }, when, field('Your name', name), field('Your email, for the invite', email), field('What should James know? (optional)', note), hp, go, msg);
        box.append(list, el('p', { class: 'avail-note' }, `${COPY.jamesdare.sub} `, el('a', { href: '/book' }, `All ${data.slots.length} open times`)), form);
    }
    async function mount(host) {
        const site = COPY[host.dataset.site] ? host.dataset.site : 'jamesdare';
        const c = COPY[site];
        const box = el('section', { class: 'bk', 'data-theme': host.dataset.theme === 'dark' ? 'dark' : 'light', 'aria-label': c.h });
        const wa = el('a', { class: 'wa', href: WA + encodeURIComponent(c.wa), target: '_blank', rel: 'noopener' }, c.talk || 'WhatsApp');
        box.append(el('h3', {}, c.h), el('p', {}, c.sub));
        const body = el('div', {}, el('p', {}, 'Loading open times…'));
        box.append(body, el('div', { class: 'row' }, wa));
        host.replaceChildren(box);

        let data;
        try { data = await fetch(`${API}/slots`, { cache: 'no-store' }).then((r) => r.json()); } catch { data = { slots: [] }; }
        body.replaceChildren();
        if (!data.slots?.length) {
            body.append(el('p', {}, data.complete === false ? 'Booking is paused for a moment. WhatsApp reaches James directly.' : 'No open times in the next two weeks. WhatsApp reaches James directly.'));
            return;
        }
        const byDay = new Map();
        for (const s of data.slots) { const d = fmtDay(s); byDay.set(d, [...(byDay.get(d) || []), s]); }
        const asked = new URLSearchParams(location.search).get('at');
        let picked = data.slots.includes(asked) ? asked : null;
        const days = el('div', { class: 'days', role: 'tablist' });
        const times = el('div', { class: 'times' });
        const showDay = (d, btn) => {
            days.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
            times.replaceChildren(...byDay.get(d).map((s) => el('button', { type: 'button', 'aria-pressed': String(s === picked), on: { click: (e) => {
                picked = s; times.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
                go.textContent = `Book ${fmtDay(s)}, ${fmtTime(s)}`; go.disabled = false;
                step(true);
            } } }, fmtTime(s))));
        };
        const dayButtons = [...byDay.keys()].map((d, i) => { const b = el('button', { type: 'button', 'aria-pressed': 'false', on: { click: () => showDay(d, b) } }, d); days.append(b); if (picked ? fmtDay(picked) === d : !i) setTimeout(() => showDay(d, b)); return b; });
        // A day someone was sent to always shows, whatever its place in the list.
        const all = [...byDay.keys()], first = host.dataset.days ? new Set([...firstDays(all, Number(host.dataset.days)), ...(picked ? [fmtDay(picked)] : [])]) : null;
        if (first && dayButtons.length > first.size + 1) {
            const later = dayButtons.filter((b, i) => !first.has(all[i]));
            later.forEach((b) => { b.hidden = true; });
            const more = el('button', { type: 'button', class: 'more', on: { click: () => { later.forEach((b) => { b.hidden = false; }); more.remove(); later[0].focus(); } } }, 'More dates');
            days.append(more);
        }
        const name = el('input', { name: 'name', autocomplete: 'name', required: '' });
        const email = el('input', { name: 'email', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', required: '' });
        const note = el('textarea', { name: 'note', rows: '2', maxlength: '500' });
        const hp = el('input', { name: 'website', class: 'hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
        const go = el('button', { class: 'go', type: 'submit', ...(picked ? {} : { disabled: '' }) }, picked ? `Book ${fmtDay(picked)}, ${fmtTime(picked)}` : 'Choose a time above');
        const msg = el('div', { class: 'msg', role: 'status', 'aria-live': 'polite' });
        const form = el('form', { on: { submit: async (e) => {
            e.preventDefault(); if (!picked) return;
            go.disabled = true; msg.textContent = 'Booking…';
            try {
                const r = await fetch(`${API}/book`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name.value, email: email.value, note: note.value, website: hp.value, site, start: picked }) });
                const j = await r.json();
                if (j.ok) { form.replaceChildren(el('p', { class: 'msg' }, `Booked: ${fmtDay(picked)}, ${fmtTime(picked)} (Toronto time). The invite with a Meet link is on its way to ${email.value}.`)); days.remove(); times.remove(); chosen.remove(); return; }
                msg.textContent = j.error || 'Something went wrong. Try WhatsApp.'; go.disabled = false;
            } catch { msg.textContent = 'Could not reach the booking service. Try WhatsApp.'; go.disabled = false; }
        } } }, field('Your name', name), field('Your email, for the invite', email), field('What should James know? (optional)', note), hp, el('div', { class: 'row' }, go), msg);
        const zone = el('div', { class: 'tz' }, c.zone || 'Times shown in Toronto time (ET).');
        /* On a phone James's own page takes one step at a time: the open times, and once one is picked, the form in their place. */
        const phone = site === 'jamesdare' && window.matchMedia?.('(max-width: 860px)');
        const chosen = el('button', { type: 'button', class: 'chosen', on: { click: () => { picked = null; go.disabled = true; times.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); step(); days.querySelector('[aria-pressed=true]')?.focus(); } } });
        function step(focus) {
            const form2 = !!phone?.matches && !!picked;
            chosen.hidden = !form2; form.hidden = !!phone?.matches && !picked;
            for (const part of [zone, days, times]) part.hidden = form2;
            if (form2) chosen.replaceChildren(`${fmtDay(picked)}, ${fmtTime(picked)}`, el('u', {}, 'Change'));
            if (form2 && focus) chosen.focus({ preventScroll: true });
        }
        phone?.addEventListener?.('change', () => step());
        body.append(zone, days, times, chosen, form);
        step();
    }

    const start = () => {
        if (!document.getElementById('bk-css')) document.head.append(el('style', { id: 'bk-css' }, css));
        document.querySelectorAll('[data-book-intro]').forEach((h) => (h.dataset.skin === 'system' ? mountSystem(h) : mount(h)));
    };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
