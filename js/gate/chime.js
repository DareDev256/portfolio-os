/* chime.js: the small sounds of the room and of James OS.
 *
 * Each one is made once, away from the page, and kept as a short clip that plays like any other. Playing them live needs
 * the browser's audio engine, and starting that holds the whole page for about 140 ms at the first key somebody presses
 * (measured on the Mini, 4.112.0). A page never makes the first sound itself: it waits for a key or a touch. */
const DOOR = [
    [0, 208, 'triangle', .027, .082],
    [.023, 554.37, 'sine', .050, .18],
    [.091, 739.99, 'sine', .047, .19],
    [.158, 1108.73, 'sine', .030, .27],
    [.158, 1479.98, 'triangle', .008, .15],
];
const RATE = 44100;

/** Numbers from -1 to 1 as a sound file. */
export function wav(samples, rate = RATE) {
    const file = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const word = (at, text) => [...text].forEach((letter, i) => file.setUint8(at + i, letter.charCodeAt(0)));
    word(0, 'RIFF');
    file.setUint32(4, 36 + samples.length * 2, true);
    word(8, 'WAVEfmt ');
    file.setUint32(16, 16, true);
    file.setUint16(20, 1, true);
    file.setUint16(22, 1, true);
    file.setUint32(24, rate, true);
    file.setUint32(28, rate * 2, true);
    file.setUint16(32, 2, true);
    file.setUint16(34, 16, true);
    word(36, 'data');
    file.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, i) => file.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true));
    return file;
}

function notesOn(tape, notes) {
    for (const [at, frequency, type, volume, tail] of notes) {
        const note = tape.createOscillator(), gain = tape.createGain();
        note.type = type;
        note.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, at + tail);
        note.connect(gain).connect(tape.destination);
        note.start(at);
        note.stop(at + tail + .012);
    }
}
const long = (notes) => Math.max(...notes.map(([at, , , , tail]) => at + tail)) + .03;

/** Cloth tearing. Threads give one after another, so the hiss comes in grains. */
function clothOn(tape, seconds) {
    const noise = tape.createBuffer(1, Math.ceil(seconds * RATE), RATE), line = noise.getChannelData(0);
    for (let i = 0, grain = 1; i < line.length; i++) { if (i % 90 === 0) grain = Math.random() ** 2; line[i] = (Math.random() * 2 - 1) * grain; }
    const cloth = tape.createBufferSource(), band = tape.createBiquadFilter(), loud = tape.createGain();
    cloth.buffer = noise;
    band.type = 'bandpass';
    band.Q.value = .8;
    band.frequency.setValueAtTime(700, 0);
    band.frequency.exponentialRampToValueAtTime(3600, seconds);
    loud.gain.setValueAtTime(.0001, 0);
    loud.gain.exponentialRampToValueAtTime(.055, .012);
    loud.gain.exponentialRampToValueAtTime(.0001, seconds);
    cloth.connect(band).connect(loud).connect(tape.destination);
    cloth.start(0);
}

export function systemChime(win = window) {
    const clips = new Map();
    let muted = false, touched = false;

    // The address of a clip. It is made the first time somebody asks for it.
    function clip(name, seconds, draw) {
        if (!clips.has(name)) clips.set(name, (async () => {
            const tape = new win.OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
            draw(tape);
            return win.URL.createObjectURL(new win.Blob([wav((await tape.startRendering()).getChannelData(0))], { type: 'audio/wav' }));
        })());
        return clips.get(name);
    }
    async function sound(...of) {
        try {
            const url = await clip(...of);
            // On an iPhone this keeps the visitor's own music playing, and the ring switch still silences the page.
            if (win.navigator?.audioSession) win.navigator.audioSession.type = 'ambient';
            if (!muted) await new win.Audio(url).play();
        } catch {
            // Everything works the same without a sound.
        }
    }
    const tears = [.15, .165, .18, .2].map((seconds, i) => [`cloth ${i}`, seconds, (tape) => clothOn(tape, seconds)]);

    return {
        toggle() {
            muted = !muted;
            return muted;
        },
        // Rogue's two-note hello.
        chirp(event) {
            return this.play(event, [[0, 1318.5, 'sine', .030, .10], [.075, 1975.5, 'sine', .034, .24], [.075, 2637, 'triangle', .006, .12]]);
        },
        /** A step tears the room. With an event it only gets the cloth ready: the key comes first, the step after it. */
        rip(event) {
            if (event?.isTrusted && !touched) {
                touched = true;
                if (!muted) for (const tear of tears) clip(...tear).catch(() => {});
            }
            if (muted || event || !touched) return null;
            return sound(...tears[Math.floor(Math.random() * tears.length)]);
        },
        async play(event, notes = DOOR) {
            if (muted || !event?.isTrusted) return;
            touched = true;
            await sound(JSON.stringify(notes), long(notes), (tape) => notesOn(tape, notes));
        },
    };
}
