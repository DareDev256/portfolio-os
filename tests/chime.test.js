import { describe, expect, it, vi } from 'vitest';
import { systemChime, wav } from '../js/gate/chime.js';

/* A page with a recorder and a player, and what was made and played on it. The live audio engine must never be asked for. */
function makePage() {
    const page = { made: [], played: [], engine: 0 };
    const knob = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    page.win = {
        AudioContext: class { constructor() { page.engine += 1; } },
        OfflineAudioContext: class {
            constructor(channels, length, rate) { Object.assign(this, { length, rate, destination: {}, parts: [] }); page.made.push(this); }
            part(kind) { this.parts.push(kind); return { gain: knob(), frequency: knob(), Q: {}, connect: (next) => next, start: vi.fn(), stop: vi.fn() }; }
            createOscillator() { return this.part('note'); }
            createGain() { return this.part('gain'); }
            createBiquadFilter() { return this.part('filter'); }
            createBufferSource() { return this.part('cloth'); }
            createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
            async startRendering() { return { getChannelData: () => new Float32Array([0, 1, -1]) }; }
        },
        Audio: class { constructor(url) { this.url = url; } async play() { page.played.push(this.url); } },
        Blob: class { constructor(parts, { type }) { Object.assign(this, { parts, type }); } },
        URL: { createObjectURL: (blob) => `blob:${blob.type}:${page.made.length}` },
        navigator: { audioSession: { type: 'auto' } },
    };
    return page;
}
const touch = { isTrusted: true };
const settle = () => new Promise((done) => { setTimeout(done); });

describe('the sounds', () => {
    it('never start by themselves', async () => {
        const page = makePage(), chime = systemChime(page.win);
        chime.rip();
        chime.rip({ isTrusted: false });
        chime.rip();
        await chime.play({ isTrusted: false });
        await settle();
        expect(page).toMatchObject({ made: [], played: [], engine: 0 });
    });

    it('make a sound once, play it every time, and never start the engine that holds up the page', async () => {
        const page = makePage(), chime = systemChime(page.win);
        for (let i = 0; i < 3; i++) await chime.play(touch);
        await chime.chirp(touch);
        expect(page.made.length).toBe(2);
        expect(page.made[0].parts.filter((part) => part === 'note').length).toBe(5);
        expect(page.played.length).toBe(4);
        expect(new Set(page.played).size).toBe(2);
        expect(page.engine).toBe(0);
        expect(page.win.navigator.audioSession.type).toBe('ambient');
    });

    it('tear cloth at a step, not at the key', async () => {
        const page = makePage(), chime = systemChime(page.win);
        chime.rip(touch);
        await settle();
        expect(page.played).toEqual([]);
        expect(page.made.length).toBe(4);
        await chime.rip();
        await chime.rip();
        expect(page.played.length).toBe(2);
        expect(page.made.length).toBe(4);
        expect(page.made.every(({ parts }) => parts.includes('cloth'))).toBe(true);
    });

    it('stay off when they are off, and come back', async () => {
        const page = makePage(), chime = systemChime(page.win);
        expect(chime.toggle()).toBe(true);
        await chime.play(touch);
        chime.rip(touch);
        chime.rip();
        await settle();
        expect(page.played).toEqual([]);
        expect(chime.toggle()).toBe(false);
        await chime.play(touch);
        await chime.rip();
        expect(page.played.length).toBe(2);
    });

    it('leave the page alone when the browser has no sound', async () => {
        const chime = systemChime({});
        await expect(chime.play(touch)).resolves.toBeUndefined();
        chime.rip(touch);
        await expect(chime.rip()).resolves.toBeUndefined();
    });

    it('are proper sound files', () => {
        const file = wav([0, 1, -2], 8000), text = (at, n) => String.fromCharCode(...new Uint8Array(file.buffer, at, n));
        expect([text(0, 4), text(8, 8), text(36, 4)]).toEqual(['RIFF', 'WAVEfmt ', 'data']);
        expect([file.byteLength, file.getUint32(4, true), file.getUint32(24, true), file.getUint32(40, true)]).toEqual([50, 42, 8000, 6]);
        expect([file.getInt16(44, true), file.getInt16(46, true), file.getInt16(48, true)]).toEqual([0, 32767, -32767]);
    });
});
