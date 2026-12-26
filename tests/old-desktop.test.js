import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';

const PAGES = ['gate/index.html', 'index.html', 'os/index.html', 'coldopen/index.html', 'passion/index.html', 'studio/index.html'];

/* Every file of ours a page loads: its own scripts and stylesheets, then every import and @import, all the way down. */
function loads(page) {
    const seen = new Set(), next = [];
    const add = (from, name) => {
        const file = name.startsWith('/') ? name.slice(1) : name.startsWith('.') ? posix.join(posix.dirname(from), name) : null;
        const real = file && [file, `public/${file}`].find((f) => existsSync(f));
        if (real && !seen.has(real)) { seen.add(real); next.push(real); }
    };
    for (const [, name] of readFileSync(page, 'utf8').matchAll(/<(?:script|link)[^>]*?(?:src|href)="([^"]+\.(?:js|css))"/g)) add(page, name);
    while (next.length) {
        const file = next.pop(), source = readFileSync(file, 'utf8');
        const names = file.endsWith('.css') ? source.matchAll(/@import (?:url\()?['"]([^'"]+)['"]/g) : source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g);
        for (const [, name] of names) add(file, name);
    }
    return [...seen].sort();
}

describe('what the old desktop left behind', () => {
    it('has a service worker that empties what the old one kept and takes itself away', async () => {
        const kept = new Map([['portfolio-os-v9', 1], ['portfolio-os-v10', 1]]), handlers = {};
        const self = { addEventListener: (type, run) => { handlers[type] = run; }, skipWaiting: vi.fn(), registration: { unregister: vi.fn(async () => true) } };
        const caches = { keys: async () => [...kept.keys()], delete: async (name) => kept.delete(name) };
        new Function('self', 'caches', readFileSync('public/sw.js', 'utf8'))(self, caches);
        // No 'fetch' among them: it never stands between a page and the site.
        expect(Object.keys(handlers).sort()).toEqual(['activate', 'install']);
        handlers.install();
        expect(self.skipWaiting).toHaveBeenCalled();
        let done;
        handlers.activate({ waitUntil: (work) => { done = work; } });
        await done;
        expect(kept.size).toBe(0);
        expect(self.registration.unregister).toHaveBeenCalled();
    });

    it('is loaded by no page, and no page asks for a service worker', () => {
        for (const page of PAGES) {
            const files = loads(page);
            if (page !== 'coldopen/index.html') expect(files.length, page).toBeGreaterThan(3);
            for (const old of ['js/main.js', 'js/desktop.js', 'js/windows.js', 'css/styles.css']) expect(files, page).not.toContain(old);
            for (const file of [page, ...files]) expect(readFileSync(file, 'utf8'), file).not.toContain('serviceWorker.register');
        }
        const own = ['public/book', 'public/fandom-flow'].flatMap((dir) => readdirSync(dir, { recursive: true }).filter((f) => /\.(js|html)$/.test(f)).map((f) => `${dir}/${f}`));
        expect(own.length).toBeGreaterThan(1);
        for (const file of own) expect(readFileSync(file, 'utf8'), file).not.toContain('serviceWorker.register');
    });

    it('gives James OS its own look and nothing else', () => {
        expect(loads('os/index.html').filter((f) => f.endsWith('.css'))).toEqual(['css/arcade.css', 'css/os.css', 'public/sitebar.css']);
    });
});
