// The Spirit: a ghost-flame sprite that floats beside James. One sprite, one draw call.
// Gray-lavender fire with a violet core and slit eyes (art: public/assets/gate/spirit.webp).
export function makeSpirit(T, url = '/assets/gate/spirit.webp') {
    const texture = new T.TextureLoader().load(url);
    texture.colorSpace = T.SRGBColorSpace;
    const material = new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0, fog: false });
    const sprite = new T.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 6;
    const goal = new T.Vector3(), seed = Math.random() * 6.28;
    let show = 0, flare = 0, pulse = 0, placed = false;

    return {
        sprite,
        // Brief glow when the tab changes.
        pulse() { pulse = 1; },
        update({ target, size, visible, flaring, time, dt, reduce, low }) {
            show += ((visible ? 1 : 0) - show) * (1 - Math.exp(-dt * 3.2));
            if (show < .01 && !visible) { sprite.visible = false; placed = false; return; }
            const calm = reduce || low;
            const t = time + seed;
            goal.copy(target);
            if (!calm) {
                goal.x += Math.sin(t * .7) * .06 * size;
                goal.y += Math.sin(t * 1.6) * .07 * size + Math.sin(t * 3.1) * .012 * size;
                goal.z += Math.cos(t * .5) * .05 * size;
            }
            if (!placed) { sprite.position.copy(goal); placed = true; }
            else sprite.position.lerp(goal, 1 - Math.exp(-dt * 3.6));
            pulse = Math.max(0, pulse - dt * 1.4);
            flare += ((flaring ? 1 : 0) - flare) * (1 - Math.exp(-dt * 6));
            const glow = Math.max(flare, pulse);
            const breathe = calm ? 0 : Math.sin(t * 2.3) * .035;
            const s = size * (1 + .22 * glow + breathe);
            sprite.scale.set(s * (1 - breathe * .5), s * (1 + breathe * .6), 1);
            material.rotation = calm ? 0 : Math.sin(t * .9) * .09 + Math.sin(t * 2.7) * .015;
            material.opacity = show * (.88 + .12 * glow);
            sprite.visible = true;
        },
    };
}
