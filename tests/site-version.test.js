import { it, expect, vi } from 'vitest';
import { VERSION } from '../js/version.js';

/* James OS printed 4.94.0 while 4.97.0 was running, because the version came
 * from figures.json, which is rewritten only when the figures are. */
it('shows the running version, whatever an older figures file says', async () => {
    document.body.innerHTML = '<span data-fig="siteVersion">0</span>';
    globalThis.fetch = vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({ figures: { siteVersion: '1.0.0' }, definitions: {} }) })
    );
    vi.resetModules();
    await import('../js/system-figures.js');
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelector('[data-fig]').textContent).toBe(VERSION);
});
