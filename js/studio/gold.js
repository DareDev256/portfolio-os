/* The gold plaque, built in the set: gold frame, the real plaque photographed flat, the record raised
   off it. Lettering stays the photo's own, so nothing on the award is redrawn. */
const W = 1.18, H = 1.44, F = 0.07;

export function hangGold(THREE, { scene, hits, hitMat, z }) {
    const g = new THREE.Group();
    g.position.set(4.42, 2.57, z + 0.12);
    scene.add(g);
    // a drawn matcap keeps the frame shining under any of the set's lights, day or night
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 128, 128);
    [[0, '#5a3d08'], [0.28, '#fff2b8'], [0.46, '#d9a227'], [0.62, '#7a530c'], [0.8, '#ffdf7a'], [1, '#6b4809']].forEach(([a, col]) => gr.addColorStop(a, col));
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
    const gold = new THREE.MeshMatcapMaterial({ matcap: new THREE.CanvasTexture(c) });
    const bar = (w, h, px, py) => {
        const s = new THREE.Shape();
        s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2);
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 3 });
        const m = new THREE.Mesh(geo, gold);
        m.position.set(px, py, -0.02);
        g.add(m);
    };
    bar(W, F, 0, (H - F) / 2); bar(W, F, 0, -(H - F) / 2); bar(F, H - F * 2, -(W - F) / 2, 0); bar(F, H - F * 2, (W - F) / 2, 0);
    const load = (n) => { const t = new THREE.TextureLoader().load(`/assets/studio/wall/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const iw = W - F * 2, ih = H - F * 2;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), new THREE.MeshBasicMaterial({ map: load('gold-face'), toneMapped: false }));
    face.position.z = 0.012;
    g.add(face);
    // the record: centre and radius measured on the photo
    const r = (300 / 890) * iw;
    const cx = ((504 - 505) / 890) * iw, cy = ((612 - 413) / 1112) * ih;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 72), new THREE.MeshBasicMaterial({ map: load('gold-disc'), toneMapped: false }));
    disc.position.set(cx, cy, 0.04);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 90), gold);
    edge.position.copy(disc.position);
    g.add(disc, edge);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.2), hitMat);
    hit.userData.hot = { type: 'gold', id: 'gold', label: 'Gold plaque · Casper TNG, Dope Boy', tint: '#ffc83d' };
    g.add(hit);
    hits.push(hit);
    return { at: g.position.clone() };
}
