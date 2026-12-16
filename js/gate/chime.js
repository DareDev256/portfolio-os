const DOOR = [
    [0, 208, 'triangle', .027, .082],
    [.023, 554.37, 'sine', .050, .18],
    [.091, 739.99, 'sine', .047, .19],
    [.158, 1108.73, 'sine', .030, .27],
    [.158, 1479.98, 'triangle', .008, .15],
];
export function systemChime() {
    let audio, muted = false;

    return {
        toggle() {
            muted = !muted;
            return muted;
        },
        // Rogue's two-note hello.
        chirp(event) {
            return this.play(event, [[0, 1318.5, 'sine', .030, .10], [.075, 1975.5, 'sine', .034, .24], [.075, 2637, 'triangle', .006, .12]]);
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
