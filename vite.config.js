import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { clientRoster } from './tools/client-roster.mjs';
import { pageRecord } from './tools/page-record.mjs';
import { promoteStudio } from './tools/promote-studio.mjs';
import { wikiCount } from './tools/wiki-count.mjs';

// Explicit entries keep each surface in Vite's multi-page build.
//
// Served paths are not source paths since 4.69.0: the void is /, the room before it
// /room, the Monitor /monitor. The why, and the swap itself, live in tools/promote-studio.mjs.
export default defineConfig({
    appType: 'mpa',
    plugins: [clientRoster(import.meta.dirname), pageRecord(import.meta.dirname), promoteStudio(), wikiCount(import.meta.dirname)],
    build: {
        rollupOptions: {
            input: {
                main: resolve(import.meta.dirname, 'index.html'),
                os: resolve(import.meta.dirname, 'os/index.html'),
                coldopen: resolve(import.meta.dirname, 'coldopen/index.html'),
                passion: resolve(import.meta.dirname, 'passion/index.html'),
                studio: resolve(import.meta.dirname, 'studio/index.html'),
                void: resolve(import.meta.dirname, 'void/index.html'),
                gate: resolve(import.meta.dirname, 'gate/index.html'),
            },
        },
    },
});
