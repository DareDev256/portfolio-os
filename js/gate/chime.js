const DOOR = [
    [0, 208, 'triangle', .027, .082],
    [.023, 554.37, 'sine', .050, .18],
    [.091, 739.99, 'sine', .047, .19],
    [.158, 1108.73, 'sine', .030, .27],
    [.158, 1479.98, 'triangle', .008, .15],
];
export function systemChime() {
    let audio, noise, muted = false;

    return {
        toggle() {
            muted = !muted;
            return muted;
        },
        // Rogue's two-note hello.
        chirp(event) {
            return this.play(event, [[0, 1318.5, 'sine', .030, .10], [.075, 1975.5, 'sine', .034, .24], [.075, 2637, 'triangle', .006, .12]]);
        },
        /** Cloth tearing under a step. A page never makes the first sound itself, so it waits for a key or a touch. */
        rip(event) {
            const Audio = window.AudioContext ?? window.webkitAudioContext;
            if (muted || !Audio || !audio && !event?.isTrusted) return;
            try {
                audio ??= new Audio();
                if (event?.isTrusted) audio.resume();
                if (event || audio.state !== 'running') return;
                if (!noise) {
                    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
                    const line = noise.getChannelData(0);
                    // Threads give one after another, so the hiss comes in grains.
                    for (let i = 0, grain = 1; i < line.length; i++) { if (i % 90 === 0) grain = Math.random() ** 2; line[i] = (Math.random() * 2 - 1) * grain; }
                }
                const at = audio.currentTime, long = .15 + Math.random() * .05;
                const cloth = audio.createBufferSource(), band = audio.createBiquadFilter(), loud = audio.createGain();
                cloth.buffer = noise;
                band.type = 'bandpass';
                band.Q.value = .8;
                band.frequency.setValueAtTime(700, at);
                band.frequency.exponentialRampToValueAtTime(3600, at + long);
                loud.gain.setValueAtTime(.0001, at);
                loud.gain.exponentialRampToValueAtTime(.055, at + .012);
                loud.gain.exponentialRampToValueAtTime(.0001, at + long);
                cloth.connect(band).connect(loud).connect(audio.destination);
                cloth.start(at, Math.random() * .7, long + .02);
            } catch {
                // He still tears the room without a sound.
            }
        },
        async play(event, notes = DOOR) {
            if (muted || !event?.isTrusted) return;
            const Audio = window.AudioContext ?? window.webkitAudioContext;
            if (!Audio) return;
            try {
                audio ??= new Audio();
                await audio.resume();
                if (muted) return;
                const start = audio.currentTime;
                for (const [offset, frequency, type, volume, tail] of notes) {
                    const at = start + offset;
                    const note = audio.createOscillator();
                    const gain = audio.createGain();
                    note.type = type;
                    note.frequency.value = frequency;
                    gain.gain.setValueAtTime(.0001, at);
                    gain.gain.exponentialRampToValueAtTime(volume, at + .012);
                    gain.gain.exponentialRampToValueAtTime(.0001, at + tail);
                    note.connect(gain).connect(audio.destination);
                    note.start(at);
                    note.stop(at + tail + .012);
                }
            } catch {
                // The panel still opens if audio is unavailable or playback is blocked.
            }
        },
    };
}
