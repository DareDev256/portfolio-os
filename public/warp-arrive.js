/* arriving through the warp: cover the page from its first paint (a plain script, so it runs before anything draws) */
if (new URLSearchParams(location.search).has('warp') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('warped');
    setTimeout(() => document.documentElement.classList.remove('warped'), 20000);
}
