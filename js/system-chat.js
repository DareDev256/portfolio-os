/* Ask the System: the contact block as a guided conversation.
 *
 * It has to welcome an HR manager who has never opened a terminal: no syntax,
 * nothing that fails when you type a sentence, and every path can be tapped.
 * The four questions have answers James wrote. Anything typed goes to a real
 * model at /api/chat, and the page says so; when that is down, the panel writes
 * an email to James instead.
 */

(function () {
    'use strict';

    const root = document.getElementById('system-chat');
    if (!root) return;

    const thread = root.querySelector('[data-chat-thread]');
    const chips = root.querySelector('[data-chat-chips]');
    const form = root.querySelector('[data-chat-form]');
    const input = root.querySelector('[data-chat-input]');
    if (!thread || !chips || !form || !input) return;

    const MAIL = 'dev@jamesdare.com';

    /* Figures in the scripted answers come from /data/figures.json — the same
     * file every [data-fig] on the page reads. This block carried "90 stars,
     * 1,900 installs, twelve sites" as literals until 2026-09-16, when the
     * counter above it said 107 and James asked why the stars were wrong. A
     * placeholder with no value renders as a dash, never a stale number. */
    let FIG = {};
    const figuresReady = fetch('/data/figures.json')
        .then((r) => (r.ok ? r.json() : {}))
        .then((snap) => {
            FIG = { ...(snap.figures ?? {}) };
            for (const [k, m] of Object.entries(snap.manual ?? {})) FIG[k] = m.value;
        })
        .catch(() => {});
    const fill = (text) => text.replace(/\{(\w+)\}/g, (_, k) => (FIG[k] === undefined || FIG[k] === null ? '\u2014' : String(FIG[k])));

    const ANSWERS = [
        {
            q: 'Are you open to work?',
            a: [
                'Yes. Software engineer, production AI systems. A seat on a delivery team, in house or consulting. Toronto or remote.',
                'Ten years of building for people who pay for it. The AI work is from 2025 on. A model answers what you type here. WhatsApp and email come to me, and I read those myself.',
            ],
            cta: { label: 'Book a call', href: '/book' },
        },
        {
            q: 'What have you actually shipped?',
            a: [
                'An open source tool that lets an AI edit in Final Cut Pro: {stars} stars on GitHub, about {installs} downloads a month. Two browser games. An agent that writes most of a game wiki. {clientSitesUp} client sites live at the last check.',
                'And {musicVideos} music videos made; the {directedFilms} still on YouTube, for {directedArtists} artists, have {directedViews} views. Everything here links to the running thing.',
            ],
            cta: { label: 'See the work', href: '#monitor' },
        },
        {
            q: 'Can you build something for us?',
            a: [
                'Probably. Websites and software for businesses go through my studio, S-Tier Solutions.',
                'Tell me roughly what you need. A sentence is enough, and it comes straight to me.',
            ],
            ask: true,
        },
        {
            q: 'How fast do you reply?',
            a: ['The same day, usually within a few hours. Weekends too.'],
        },
    ];

    const reduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Free text goes to a real model at /api/chat, capped at ten per visitor.
     * If that endpoint is missing, rate-limited or broken, the panel falls back
     * to composing an email: a visitor never hits a dead end because a paid API
     * had a bad night. */
    const history = [];
    let liveDown = false;

    async function askLive(text) {
        if (liveDown) return null;
        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text, history: history.slice(-6) }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                // A limit is a real answer worth showing; anything else is ours to hide.
                if (data.limited && data.error) return { reply: data.error, done: true };
                liveDown = true;
                return null;
            }
            return { reply: data.reply, remaining: data.remaining };
        } catch {
            liveDown = true;
            return null;
        }
    }

    function bubble(kind, text) {
        const el = document.createElement('div');
        el.className = `msg ${kind}`;
        if (kind === 'sys') {
            const tag = document.createElement('span');
            tag.className = 'who';
            tag.textContent = 'System';
            el.appendChild(tag);
        }
        const body = document.createElement('p');
        body.textContent = text;
        el.appendChild(body);
        thread.appendChild(el);
        return el;
    }

    function actionRow(cta) {
        const row = document.createElement('div');
        row.className = 'msg-actions';
        const a = document.createElement('a');
        a.className = 'btn';
        a.href = cta.href;
        if (/^https?:/.test(cta.href)) a.rel = 'noopener';
        a.textContent = cta.label;
        row.appendChild(a);
        thread.appendChild(row);
    }

    function mailtoFor(subject, body) {
        return (
            'mailto:' + MAIL +
            '?subject=' + encodeURIComponent(subject) +
            '&body=' + encodeURIComponent(body)
        );
    }

    /* Web compose, per provider. A mailto: is a dead click for anyone whose
     * browser has no registered mail handler — nothing opens, nothing errors,
     * the button just does nothing — so the email is never ONLY behind one.
     *
     * There is NO reliable way to detect a visitor's mail provider from a page,
     * and guessing is how the mailto problem repeats at smaller scale: send an
     * Outlook user to Gmail and they hit a Google sign-in wall instead of a
     * compose window. So the buttons are LABELLED with where they go and the
     * visitor picks. Gmail and Outlook together cover most people; copy and the
     * mail app cover the rest, and the email is printed above regardless. */
    function gmailFor(subject, body) {
        return (
            'https://mail.google.com/mail/?view=cm&fs=1' +
            '&to=' + encodeURIComponent(MAIL) +
            '&su=' + encodeURIComponent(subject) +
            '&body=' + encodeURIComponent(body)
        );
    }

    function outlookFor(subject, body) {
        return (
            'https://outlook.live.com/mail/0/deeplink/compose' +
            '?to=' + encodeURIComponent(MAIL) +
            '&subject=' + encodeURIComponent(subject) +
            '&body=' + encodeURIComponent(body)
        );
    }

    function defaultDraft(text) {
        return {
            subject: 'Enquiry from jamesdare.com',
            body: `${text}\n\nSent from jamesdare.com`,
        };
    }

    function sendRow(text) {
        const wrap = document.createElement('div');
        wrap.className = 'msg-send';

        // The composed email, on screen. Even if every button fails, the visitor
        // can read it, select it and send it themselves.
        const preview = document.createElement('div');
        preview.className = 'send-preview';
        const subjLine = document.createElement('p');
        subjLine.className = 'send-subject';
        const bodyLine = document.createElement('p');
        bodyLine.className = 'send-body';
        preview.appendChild(subjLine);
        preview.appendChild(bodyLine);
        wrap.appendChild(preview);

        const row = document.createElement('div');
        row.className = 'msg-actions';

        const gmail = document.createElement('a');
        gmail.className = 'btn gold';
        gmail.target = '_blank';
        gmail.rel = 'noopener';
        gmail.textContent = 'Send with Gmail';
        row.appendChild(gmail);

        const outlook = document.createElement('a');
        outlook.className = 'btn ghost';
        outlook.target = '_blank';
        outlook.rel = 'noopener';
        outlook.textContent = 'Send with Outlook';
        row.appendChild(outlook);

        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'btn ghost';
        copy.textContent = 'Copy the email';
        row.appendChild(copy);

        const mail = document.createElement('a');
        mail.className = 'btn ghost';
        mail.textContent = 'Mail app';
        row.appendChild(mail);

        wrap.appendChild(row);
        thread.appendChild(wrap);

        let draft = defaultDraft(text);

        function paint() {
            subjLine.textContent = 'Subject: ' + draft.subject;
            bodyLine.textContent = draft.body;
            gmail.href = gmailFor(draft.subject, draft.body);
            outlook.href = outlookFor(draft.subject, draft.body);
            mail.href = mailtoFor(draft.subject, draft.body);
        }
        paint();

        copy.addEventListener('click', async () => {
            const full = `To: ${MAIL}\nSubject: ${draft.subject}\n\n${draft.body}`;
            try {
                await navigator.clipboard.writeText(full);
                copy.textContent = 'Copied';
            } catch {
                // Clipboard is blocked in plenty of managed browsers. The email
                // is already on screen, so say so rather than failing silently.
                copy.textContent = 'Select it above';
            }
        });

        /* Upgrade to the written version when it lands. Never block on it: every
         * button above is already wired to a working draft. */
        (async () => {
            try {
                const res = await fetch('/api/draft', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: text, history: history.slice(-6) }),
                });
                if (!res.ok) return;
                const data = await res.json();
                if (!data || !data.body) return;
                draft = { subject: data.subject || draft.subject, body: data.body };
                paint();
                scrollThread();
            } catch {
                // Keep the plain version.
            }
        })();
    }

    function scrollThread() {
        thread.scrollTop = thread.scrollHeight;
    }

    function say(lines, cta, afterText) {
        let i = 0;
        const next = () => {
            if (i < lines.length) {
                bubble('sys', fill(lines[i]));
                i += 1;
                scrollThread();
                window.setTimeout(next, reduced ? 0 : 420);
                return;
            }
            if (cta) actionRow(cta);
            if (afterText !== undefined) sendRow(afterText);
            scrollThread();
        };
        window.setTimeout(next, reduced ? 0 : 260);
    }

    function ask(entry) {
        bubble('you', entry.q);
        scrollThread();
        figuresReady.then(() => say(entry.a, entry.cta, entry.ask ? '' : undefined));
        if (entry.ask) input.focus({ preventScroll: true });
    }

    ANSWERS.forEach((entry) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.textContent = entry.q;
        chip.addEventListener('click', () => ask(entry));
        chips.appendChild(chip);
    });
    /* The same questions stand on the Call wall. js/monitor.js opens the sheet, and its answer is the first thing in it. */
    document.querySelectorAll('[data-chat-ask]').forEach((button) => {
        const entry = ANSWERS.find(({ q }) => q === button.textContent.trim());
        if (entry) button.addEventListener('click', () => ask(entry));
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) {
            input.focus();
            return;
        }
        bubble('you', text);
        input.value = '';
        scrollThread();

        const thinking = bubble('sys', 'Thinking…');
        thinking.classList.add('pending');

        const live = await askLive(text);
        thinking.remove();

        if (live && live.reply) {
            history.push({ role: 'user', content: text });
            history.push({ role: 'assistant', content: live.reply });
            bubble('sys', live.reply);
            if (!live.done) sendRow(text);
            scrollThread();
            return;
        }

        say(
            [
                'Got it. That goes to me directly.',
                'Hit send below and your mail app opens with the message already written. If it does not, the address is right there to copy.',
            ],
            null,
            text,
        );
    });

    // Opening line, written once on load so the panel is never an empty box.
    bubble('sys', 'Ask me anything about the work, or tell me what you need built. Tap one to start, or just type. A real model answers, ten questions per visitor.');
})();
