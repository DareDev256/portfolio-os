/**
 * Main Entry Point
 * Initializes the application in the correct order
 *
 * Architecture: data-driven init — visual modules, keyboard shortcuts,
 * and control-panel toggles are all declared as configuration arrays,
 * then wired up by generic loops. Adding a new toggle or shortcut is
 * a one-line table entry instead of 10+ lines of imperative wiring.
 */

import { State } from './state.js';
import { Boot } from './boot.js';
import { Login } from './login.js';
import { Modal } from './modal.js';
import { Desktop } from './desktop.js';
import { CommandPalette } from './command-palette.js';
import { ShortcutsOverlay } from './shortcuts-overlay.js';
import { Notify } from './notifications.js';
import { ScrollReveal } from './scroll-reveal.js';
import { ensureGalaxy } from './galaxy-init.js';
import { Achievements } from './achievements.js';
import { Gauntlet } from './gauntlet.js';
import { applyStudioDoor } from './studio-door.js';
import { asked } from './arcade.js';

/* ── Analytics ─────────────────────────────────────────────────────
 * GA4 only (Vercel Web Analytics went with the 11-19 move to Cloudflare).
 * VITE_GA_ID adds a second property when it is set at build time.     */
const GA_ID = import.meta.env.VITE_GA_ID;
if (GA_ID) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
}

/* ── Keyboard shortcut table ───────────────────────────────────────
 * key → { toggle, label } — looked up on (Cmd|Alt)+key press.     */
const SHORTCUT_MAP = {
    c: { toggle: () => State.toggleCursorTrail(), label: () => `Cursor trail ${State.cursorTrailEnabled ? 'ON' : 'OFF'}` },
    s: { toggle: () => State.toggleSound(),       label: () => `Sound ${State.soundEnabled ? 'ON' : 'OFF'}` },
    i: { toggle: () => State.toggleInteractions(), label: () => `Interactions ${State.interactionsEnabled ? 'ON' : 'OFF'}` },
    p: { toggle: () => document.getElementById('controlPanelBtn')?.click() },
};

/* ── Control panel toggle definitions ──────────────────────────────
 * Drives both DOM generation and click-handler wiring.             */
const CONTROL_TOGGLES = [
    { id: 'toggle-cursor-trail', label: 'Cursor Trail', toggle: () => State.toggleCursorTrail(), stateKey: 'cursorTrailEnabled' },
    { id: 'toggle-sound',        label: 'Sound',        toggle: () => State.toggleSound(),       stateKey: 'soundEnabled' },
    { id: 'toggle-interactions',  label: 'Interactions', toggle: () => State.toggleInteractions(), stateKey: 'interactionsEnabled' },
];

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

/**
 * Initialize application
 */
async function init() {
    const params = new URLSearchParams(location.search);
    const safeMode = params.get('safe') === '1';

    // Walked in from the studio (/ since 4.69.0): the exit leads back to the set (4.65.0).
    applyStudioDoor(document, location.search);

    // ── Core systems only — all visual effects disabled for stability ──
    Modal.init();
    CommandPalette.init();
    Achievements.init();
    ShortcutsOverlay.init();
    ScrollReveal.init();
    Gauntlet.init();

    // Galaxy background — deferred, only after intro seen
    if (!safeMode && sessionStorage.getItem('digivice-intro-seen')) {
        // Load galaxy after a delay to not block initial interaction
        setTimeout(async () => {
            // Same silent-failure class as the service-worker registration
            // below: the galaxy is decorative, so a failure must not break the
            // page — but it must not vanish either.
            try {
                await ensureGalaxy(document.body);
            } catch (err) {
                console.warn('[galaxy] failed to load:', err && err.message);
            }
        }, 3000);
    }

    // Direct-access routes skip boot/lock entirely (e.g. /services for prospects)
    const directAccessRoutes = ['/services'];
    // Same for anyone who came to play: /os?play=many-roads.
    const isDirectAccess = directAccessRoutes.includes(window.location.pathname) || !!asked(location.search);

    if (isDirectAccess) {
        Login.skipToDesktop();
    } else if (!safeMode) {
        Boot.start(() => Login.init());
    } else {
        Login.init();
    }

    // Register service worker (production only — Vite dev server transforms
    // CSS into JS modules, and SW cache-first strategy poisons the cache)
    if ('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        window.addEventListener('load', () => {
            /* An empty catch here is how this went unnoticed. sw.js lived at the
             * repo root instead of public/, so Vite never copied it to dist/ and
             * the Vercel catch-all answered /sw.js with the HTML shell — the
             * browser got text/html where it expected JavaScript, registration
             * threw, and this swallowed it. The worker had never once run in
             * production. Warn, so the next time it breaks somebody can see it. */
            navigator.serviceWorker.register('/sw.js').catch((err) => {
                console.warn('[sw] registration failed:', err && err.message);
            });
        });
    }

    recoverStyles();
    initShortcuts();
    setTimeout(initControlPanel, 1000);

    // Global error handlers
    window.addEventListener('error', (e) => console.error('Global error:', e.error));
    window.addEventListener('unhandledrejection', (e) => console.error('Unhandled promise rejection:', e.reason));

    // Resize handler — clamp windows that drift off-screen
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            const maxX = window.innerWidth - 100;
            const maxY = window.innerHeight - 100;
            for (const win of State.getAllWindows()) {
                if (!win.element || win.maximized) continue;
                if (win.x > maxX) { win.x = maxX; win.element.style.left = `${win.x}px`; }
                if (win.y > maxY) { win.y = maxY; win.element.style.top = `${win.y}px`; }
            }
        }, 250);
    });
}

/* ── Style recovery ────────────────────────────────────────────────
 * Detects missing critical stylesheets (Vite HMR race, bad cache)
 * and force-injects them as a recovery fallback.                   */
// Absolute, not relative. The OS now serves from /os, where a relative
// 'css/reset.css' resolves to /os/css/reset.css and 404s.
/* No hardcoded source paths. Vite bundles every stylesheet into a hashed
 * /assets/*.css, so /css/reset.css and friends ship in NO production build —
 * Safe Mode was injecting six URLs that the catch-all answers with the HTML
 * shell, which a browser refuses to apply as CSS. The recovery was inert in
 * precisely the emergency it exists for.
 *
 * The stated failure is a race or a bad cache, which means the <link> tags are
 * in the document and simply did not load. So recover from the document's own
 * links: re-request exactly what this build actually references, cache-busted.
 * Correct in dev and in production, and it cannot go stale against the build. */
function criticalStyleHrefs() {
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"][href]'));
    const own = links
        .map((l) => {
            try {
                const u = new URL(l.href, window.location.href);
                return u.origin === window.location.origin ? u.pathname : null;
            } catch {
                return null;
            }
        })
        .filter(Boolean);
    return Array.from(new Set(own));
}

function recoverStyles() {
    setTimeout(() => {
        // A production build bundles every stylesheet into /assets/os-<hash>.css,
        // so matching on the source filenames alone reported "styles missing" on
        // every deployed page and fired Safe Mode against a perfectly styled OS.
        const hasOurStyles = Array.from(document.styleSheets).some(sheet => {
            try {
                if (!sheet.href) return false;
                const url = new URL(sheet.href, window.location.href);
                if (url.origin !== window.location.origin) return false;
                return /styles\.css|windows\.css|^\/assets\//.test(url.pathname);
            } catch { return false; }
        });
        if (hasOurStyles) return;

        const hrefs = criticalStyleHrefs();
        if (!hrefs.length) {
            // Nothing to re-request. Say so rather than silently doing nothing —
            // this is the branch that means the HTML itself came back wrong.
            console.warn('[styles] missing, and no same-origin stylesheet link to recover from.');
            return;
        }

        console.warn(`Critical styles missing. Activating Safe Mode (${hrefs.length} stylesheets)...`);
        const bust = Date.now();
        for (const href of hrefs) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = `${href}?t=${bust}`;
            document.head.appendChild(link);
        }
        document.body.classList.add('recovered-mode');
    }, 1000);
}

/* ── Keyboard shortcuts (Cmd on Mac, Alt on Windows/Linux) ─────── */
function initShortcuts() {
    const isMac = navigator.platform.toUpperCase().includes('MAC');

    document.addEventListener('keydown', (e) => {
        const mod = isMac ? e.metaKey : e.altKey;
        const noOtherMods = !e.shiftKey && !(isMac ? e.altKey : e.metaKey) && !e.ctrlKey;
        if (!mod || !noOtherMods) return;

        const entry = SHORTCUT_MAP[e.key.toLowerCase()];
        if (!entry) return;

        entry.toggle();
        if (entry.label) Notify.info(entry.label());
        e.preventDefault();
    });
}

/* ── Control panel dropdown ────────────────────────────────────── */
function initControlPanel() {
    const btn = document.getElementById('controlPanelBtn');
    if (!btn) return;

    const panel = document.createElement('div');
    panel.className = 'control-panel-dropdown';
    panel.innerHTML = `
        <div class="control-panel-header">\u2699 QUICK SETTINGS</div>
        ${CONTROL_TOGGLES.map(t => `
            <div class="control-panel-item">
                <span class="control-panel-label">${t.label}</span>
                <div class="mini-toggle" id="${t.id}"></div>
            </div>
        `).join('')}
    `;
    document.body.appendChild(panel);

    function syncToggles() {
        for (const t of CONTROL_TOGGLES) {
            document.getElementById(t.id)?.classList.toggle('active', State[t.stateKey]);
        }
    }

    btn.addEventListener('click', () => { panel.classList.toggle('active'); syncToggles(); });
    document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('active');
    });

    for (const t of CONTROL_TOGGLES) {
        document.getElementById(t.id)?.addEventListener('click', () => { t.toggle(); syncToggles(); });
    }
}
