/* opening.js: the film on the first screen of a plain page (public/sitebar.css, .opening).
 * It plays while it is on the screen. With less motion it stays a picture until someone presses Play. */
(() => {
    const less = matchMedia('(prefers-reduced-motion: reduce)');
    for (const wall of document.querySelectorAll('.opening-wall')) {
        const film = wall.querySelector('video'), button = wall.querySelector('button');
        if (!film || !button) continue;
        let wanted = !less.matches, seen = false;
        const run = () => {
            button.textContent = wanted ? 'Pause' : 'Play';
            if (wanted && seen && !document.hidden) film.play().catch(() => {});
            else film.pause();
        };
        button.hidden = false;
        button.addEventListener('click', () => { wanted = !wanted; run(); });
        new IntersectionObserver((entries) => { seen = entries[entries.length - 1].isIntersecting; run(); }, { threshold: .2 }).observe(film);
        document.addEventListener('visibilitychange', run);
        run();
    }
})();
