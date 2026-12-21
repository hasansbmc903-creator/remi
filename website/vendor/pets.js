// Pixel-art pets. Each pet is built on a 48x48 grid from simple shapes. Every shape is lit like a
// soft ball (light from the top left) with a 4-tone colour ramp, gets a coloured outline that takes
// its tone from the shape it touches, and is turned into crisp SVG rects.
// Pets.render(kind, mood) -> SVG string. Moods: normal, wave, happy, celebrate, sad, angry, sleepy.
(function (root) {
  const LIST = [
    { id: 'cat', name: 'Mishu', type: 'Cat', desc: 'A little cheeky, a lot of love' },
    { id: 'bunny', name: 'Tultul', type: 'Bunny', desc: 'Soft as cotton, loves to hop' },
    { id: 'bird', name: 'Tuntuni', type: 'Bird', desc: 'Tiny, with a big voice' },
    { id: 'panda', name: 'Pucchu', type: 'Panda', desc: 'Lazy, but never late for prayer' },
    { id: 'cloud', name: 'Meghla', type: 'Cloud', desc: 'Rains a little when sad' },
  ];
  const MOODS = ['normal', 'wave', 'happy', 'celebrate', 'sad', 'angry', 'sleepy'];
  const N = 48;
  const C = 24; // centre column (between pixel 23 and 24)

  // ---------- colour ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hex2rgb(h) {
    const s = h.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  }
  const rgb2hex = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  function rgb2hsl([r, g, b]) {
    r /= 255;
    g /= 255;
    b /= 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn;
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h;
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hsl2rgb([h, s, l]) {
    h = (((h % 360) + 360) % 360) / 360;
    if (!s) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  function mix(a, b, t) {
    const x = hex2rgb(a);
    const y = hex2rgb(b);
    return rgb2hex(x.map((v, i) => v + (y[i] - v) * t));
  }
  // hue moves a little toward warm in the light and toward cool in the shade, like hand-made pixel art
  function towards(h, target, amt) {
    const d = ((target - h + 540) % 360) - 180;
    return h + d * amt;
  }
  function ramp(hex) {
    const [h, s, l] = rgb2hsl(hex2rgb(hex));
    const at = (dl, ds, tgt, amt) => rgb2hex(hsl2rgb([towards(h, tgt, amt), clamp(s + ds, 0, 1), clamp(l + dl, 0, 0.98)]));
    return [at(0.1, -0.04, 55, 0.22), hex, at(-0.09, 0.03, 280, 0.035), at(-0.19, 0.04, 280, 0.07)];
  }
  const tones = (t) => (Array.isArray(t) ? t : ramp(t));

  // ---------- grid ----------
  const key = (x, y) => `${x},${y}`;
  const parse = (k) => k.split(',').map(Number);
  class Grid {
    constructor() {
      this.m = new Map();
    }
    set(x, y, c) {
      this.m.set(key(x, y), c);
    }
    get(x, y) {
      return this.m.get(key(x, y));
    }
    has(x, y) {
      return this.m.has(key(x, y));
    }
  }

  function inPoly(px, py, pts) {
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }

  // For every pixel a primitive covers: how deep inside it is (0 edge .. 1 centre) and its surface normal.
  function probe(pr, px, py) {
    if (pr[0] === 'e') {
      const [, cx, cy, rx, ry, deg = 0] = pr;
      const a = (deg * Math.PI) / 180;
      const co = Math.cos(a);
      const si = Math.sin(a);
      const dx = px - cx;
      const dy = py - cy;
      const u = (dx * co + dy * si) / rx;
      const v = (-dx * si + dy * co) / ry;
      const r = u * u + v * v;
      if (r > 1) return null;
      return { depth: 1 - r, nx: u * co - v * si, ny: u * si + v * co };
    }
    let inside;
    let bx;
    let by;
    let bw;
    let bh;
    if (pr[0] === 'r') {
      const [, x0, y0, w, h] = pr;
      inside = px >= x0 && px < x0 + w && py >= y0 && py < y0 + h;
      [bx, by, bw, bh] = [x0, y0, w, h];
    } else if (pr[0] === 'p') {
      const pts = pr[1];
      inside = inPoly(px, py, pts);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      [bx, by, bw, bh] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    } else {
      inside = pr[1].some(([x, y]) => x === Math.floor(px) && y === Math.floor(py));
      return inside ? { depth: 0.5, nx: 0, ny: 0 } : null;
    }
    if (!inside) return null;
    const nx = clamp((px - (bx + bw / 2)) / (bw / 2 + 0.6), -1, 1) * 0.9;
    const ny = clamp((py - (by + bh / 2)) / (bh / 2 + 0.6), -1, 1) * 0.9;
    return { depth: Math.max(0.05, 1 - nx * nx - ny * ny), nx, ny };
  }

  function bounds(pr) {
    if (pr[0] === 'e') {
      const m = Math.max(pr[3], pr[4]);
      return [pr[1] - m - 1, pr[2] - m - 1, pr[1] + m + 1, pr[2] + m + 1];
    }
    if (pr[0] === 'r') return [pr[1], pr[2], pr[1] + pr[3], pr[2] + pr[4]];
    const pts = pr[1];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  }

  const LIGHT = (() => {
    const v = [-0.5, -0.62, 0.6];
    const n = Math.hypot(...v);
    return v.map((x) => x / n);
  })();
  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  // Draws a lit shape. o.line: inner outline where the shape lies over earlier pixels.
  // o.flat: one tone only. o.soft: less contrast. o.lift: brighter overall.
  function shape(G, prims, t, o = {}) {
    const T = tones(t);
    const P = new Map();
    for (const pr of prims) {
      const [x0, y0, x1, y1] = bounds(pr);
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          const hit = probe(pr, x + 0.5, y + 0.5);
          if (!hit) continue;
          const k = key(x, y);
          const old = P.get(k);
          if (!old || hit.depth > old.depth) P.set(k, hit);
        }
      }
    }
    const has = (x, y) => P.has(key(x, y));
    const writes = [];
    for (const [k, h] of P) {
      const [x, y] = parse(k);
      let col;
      const overOld =
        o.line && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !has(x + dx, y + dy) && G.has(x + dx, y + dy));
      if (overOld) col = mix(T[3], o.line, 0.55);
      else if (o.flat) col = T[1];
      else {
        const nz = Math.sqrt(Math.max(0, 1 - h.nx * h.nx - h.ny * h.ny));
        let I = h.nx * LIGHT[0] + h.ny * LIGHT[1] + nz * LIGHT[2];
        if (o.soft) I = 0.5 + (I - 0.5) * 0.6;
        I += (o.lift || 0) + (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.05;
        col = I > 0.83 ? T[0] : I > 0.36 ? T[1] : I > 0.06 ? T[2] : T[3];
      }
      writes.push([x, y, col]);
    }
    for (const [x, y, col] of writes) G.set(x, y, col);
  }

  // Coloured outline: each outline pixel is a dark version of the pixel it hugs, lighter on the lit side.
  function outline(G, L) {
    const add = new Map();
    for (const [k, c] of G.m) {
      const [x, y] = parse(k);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = key(x + dx, y + dy);
        if (G.m.has(nk)) continue;
        const litSide = dx < 0 || dy < 0;
        const prev = add.get(nk);
        const t = litSide ? 0.62 : 0.84;
        if (!prev || t > prev.t) add.set(nk, { c, t });
      }
    }
    for (const [k, { c, t }] of add) {
      const [x, y] = parse(k);
      G.set(x, y, c.startsWith('#') ? mix(c, L, t) : L);
    }
  }

  // Recolour pixels that already exist (stripes, toe lines, patterns).
  function paint(G, pts, c) {
    for (const [x, y] of pts) if (G.has(x, y)) G.set(x, y, c);
  }
  function put(G, pts, c) {
    for (const [x, y] of pts) G.set(x, y, c);
  }
  function pattern(G, rows, x0, y0, colors) {
    rows.forEach((r, dy) =>
      [...r].forEach((ch, dx) => {
        if (ch !== '.' && ch !== ' ') G.set(x0 + dx, y0 + dy, colors[ch] || colors['#']);
      })
    );
  }
  const mirror = (pts) => pts.map(([x, y]) => [N - 1 - x, y]);

  function toSvg(G) {
    const rows = new Map();
    for (const [k, c] of G.m) {
      const [x, y] = parse(k);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push([x, c]);
    }
    let out = '';
    for (const [y, cells] of rows) {
      cells.sort((a, b) => a[0] - b[0]);
      let i = 0;
      while (i < cells.length) {
        let j = i;
        while (j + 1 < cells.length && cells[j + 1][0] === cells[j][0] + 1 && cells[j + 1][1] === cells[i][1]) j++;
        out += `<rect x="${cells[i][0]}" y="${y}" width="${j - i + 1}" height="1" fill="${cells[i][1]}"/>`;
        i = j + 1;
      }
    }
    return out;
  }

  // ---------- palettes ----------
  const WHITE_WARM = ['#ffffff', '#fbf8ff', '#e9e0f2', '#cdbfdc'];
  const WHITE_COOL = ['#ffffff', '#f7f7fb', '#e2e1ec', '#c3c0d2'];
  const BLACK = ['#55516a', '#3a3646', '#2b2834', '#1e1c25'];
  const PINK = ['#ffd0dc', '#ffadc2', '#f58aa6', '#e06d8e'];
  const SHINE = 'rgba(255,255,255,0.9)';

  // ---------- characters ----------
  const PETS = {
    cat: {
      line: '#4a2410',
      build(G, L) {
        const F = '#f6a24c';
        const FT = tones(F);
        const CREAM = ['#fffaf0', '#fff0d8', '#f7dcb8', '#e8c49a'];
        // tail curling up behind
        shape(G, [['e', 36, 39, 3, 2.6, -20], ['e', 39.2, 35.6, 2.6, 2.8], ['e', 40.4, 31.4, 2.4, 2.8], ['e', 39.8, 27.6, 2.4, 2.4]], F, { line: L });
        paint(G, [[38, 34], [39, 34], [40, 34], [41, 34], [39, 30], [40, 30], [41, 30], [42, 30]], FT[2]);
        // body, belly, feet
        shape(G, [['e', C, 37.5, 10.5, 8.2]], F, { line: L });
        paint(G, [[14, 34], [15, 34], [14, 37], [15, 37], [33, 34], [32, 34], [33, 37], [32, 37]], FT[2]);
        shape(G, [['e', C, 39.4, 5.8, 5.2]], CREAM, { soft: true });
        shape(G, [['e', 18.8, 45, 3.4, 2], ['e', 29.2, 45, 3.4, 2]], F, { line: L, lift: 0.1 });
        paint(G, [[18, 46], [19, 46], [29, 46], [30, 46]], FT[3]);
        // ears
        shape(G, [['p', [[8.6, 16.5], [10.2, 2.6], [20.4, 9.4]]], ['p', [[39.4, 16.5], [37.8, 2.6], [27.6, 9.4]]]], F, { line: L });
        shape(G, [['p', [[11.4, 13], [12, 6.2], [17.4, 9.8]]], ['p', [[36.6, 13], [36, 6.2], [30.6, 9.8]]]], PINK, { soft: true });
        // cheek fluff, then the head on top
        shape(G, [['p', [[9.5, 20], [5.6, 25.5], [11.5, 26]]], ['p', [[38.5, 20], [42.4, 25.5], [36.5, 26]]]], F, {});
        shape(G, [['e', C, 19.2, 15.6, 11.6]], F, { line: L });
        // muzzle, stripes on the forehead
        shape(G, [['e', C, 24.6, 5.2, 3.4]], CREAM, { soft: true, lift: 0.08 });
        paint(G, [[23, 8], [24, 8], [23, 9], [24, 9], [23, 10], [24, 10], [19, 9], [19, 10], [28, 9], [28, 10], [20, 11], [27, 11]], FT[2]);
        // red collar with a little gold bell
        shape(G, [['r', 16, 30, 16, 2]], '#ff5a6a', { line: L });
        shape(G, [['e', C, 33, 1.9, 1.9]], '#ffcf3a', { line: L });
        put(G, [[23, 32]], SHINE);
        paint(G, [[23, 34], [24, 34]], '#b8860b');
      },
      face: { eyeY: 16, dx: 4, mouth: 'cat', nose: '#ff7d9b', blush: '#ff9fb5' },
      arms: { c: '#f6a24c', paws: [[19.2, 37.2, 2.5, 2], [28.8, 37.2, 2.5, 2]], sl: [15.5, 32.5], sr: [32.5, 32.5] },
      fx: [39, 2],
    },

    bunny: {
      line: '#5a4566',
      build(G, L) {
        const W = WHITE_WARM;
        // ears (one a little tilted) with pink insides
        shape(G, [['e', 17.4, 10, 3.4, 9, -10], ['e', 30.8, 10.4, 3.4, 9, 16]], W, { line: L });
        shape(G, [['e', 17.6, 11, 1.5, 6.6, -10], ['e', 30.6, 11.4, 1.5, 6.6, 16]], PINK, { soft: true });
        // cotton tail, body, feet
        shape(G, [['e', 34, 40.5, 3.4, 3.2]], W, { line: L });
        shape(G, [['e', C, 38.2, 9, 7.4]], W, { line: L });
        shape(G, [['e', C, 39.6, 4.6, 4.4]], ['#ffffff', '#ffffff', '#f4eef9', '#e9e0f2'], { soft: true, lift: 0.1 });
        shape(G, [['e', 18.8, 45.3, 3.4, 1.6], ['e', 29.2, 45.3, 3.4, 1.6]], W, { line: L, lift: 0.1 });
        // head and a soft tuft of fur on top
        shape(G, [['e', C, 22, 13.8, 10.6]], W, { line: L });
        shape(G, [['e', 22.6, 11.8, 1.6, 1.8], ['e', 25.2, 11.4, 1.8, 2], ['e', 24, 12.6, 3, 1.4]], W, { lift: 0.12 });
        // pink bow on the right ear
        shape(G, [['p', [[30, 14], [34.6, 11], [35, 17]]], ['p', [[30, 14], [26.6, 11.2], [26.2, 16.6]]]], '#ff6f9a', { line: L });
        shape(G, [['e', 30.4, 14, 1.4, 1.4]], '#ff4f84', { line: L });
        put(G, [[33, 12], [27, 12]], '#ffb3cb');
      },
      face: { eyeY: 20, dx: 4, mouth: 'cat', nose: '#ff8aa8', blush: '#ffadc4' },
      arms: { c: WHITE_WARM, paws: [[20.2, 36.6, 2, 1.8], [27.8, 36.6, 2, 1.8]], sl: [17, 33.5], sr: [31, 33.5] },
      fx: [38, 6],
    },

    bird: {
      line: '#6b3f0c',
      build(G, L) {
        const Y = '#ffd43f';
        const YT = tones(Y);
        // tuft of feathers
        shape(G, [['e', 21.6, 7.8, 1.3, 3.4, -28], ['e', 24.4, 6.6, 1.4, 4, 4], ['e', 27.2, 8, 1.2, 3.2, 32]], '#f6b51e', { line: L });
        // feet
        shape(G, [['r', 18, 44, 4, 2], ['r', 26, 44, 4, 2], ['r', 17, 46, 2, 1], ['r', 21, 46, 2, 1], ['r', 25, 46, 2, 1], ['r', 29, 46, 2, 1]], '#ff9a2e', { line: L, flat: true });
        // round body, cream belly with a little feather pattern
        shape(G, [['e', C, 27.5, 15.2, 15.8]], Y, { line: L });
        shape(G, [['e', C, 34, 9, 7.2]], ['#fffbe6', '#fff3c4', '#f8e09a', '#eecb72'], { soft: true });
        paint(G, [[21, 34], [22, 35], [26, 34], [25, 35], [23, 38], [24, 39]], '#f3dc93');
        paint(G, [[12, 22], [13, 21], [35, 21], [34, 22]], YT[0]);
        put(G, [[15, 17], [16, 16], [17, 16]], SHINE);
      },
      face: { eyeY: 20, dx: 4, mouth: 'beak', blush: '#ff9f9f' },
      arms: { c: '#f6b51e', paws: [[9.6, 29, 2.6, 5.4, 18], [38.4, 29, 2.6, 5.4, -18]], sl: [10, 27], sr: [38, 27], wing: true },
      fx: [39, 6],
    },

    panda: {
      line: '#211d27',
      build(G, L) {
        const W = WHITE_COOL;
        shape(G, [['e', 11.6, 9.4, 4.4, 4.4], ['e', 36.4, 9.4, 4.4, 4.4]], BLACK, { line: L });
        put(G, [[10, 8], [11, 7], [35, 7], [36, 7]], '#6f6a86');
        // body with black legs
        shape(G, [['e', C, 38, 10.2, 7.8]], W, { line: L });
        shape(G, [['e', 18.6, 44.6, 3.8, 2.4], ['e', 29.4, 44.6, 3.8, 2.4]], BLACK, { line: L });
        // head
        shape(G, [['e', C, 20, 15.8, 11.6]], W, { line: L });
        // eye patches tilt outward and down
        shape(G, [['e', 18.4, 20.4, 3.9, 3.2, -38], ['e', 29.6, 20.4, 3.9, 3.2, 38]], BLACK, { soft: true });
        // bamboo sprig on the head
        shape(G, [['r', 32, 6, 1, 4]], '#6aa84f', { line: L, flat: true });
        shape(G, [['e', 35, 5.4, 3, 1.4, -24], ['e', 29.6, 5, 2.6, 1.2, 22]], '#7ccf5a', { line: L });
        put(G, [[34, 5], [35, 4]], '#b6f08e');
      },
      face: { eyeY: 18, dx: 4, mouth: 'smile', nose: '#2b2834', blush: '#ffb3c6', blushY: 24, panda: true, brow: '#3a3646' },
      arms: { c: BLACK, paws: [[18.4, 38.6, 2.8, 2.2], [29.6, 38.6, 2.8, 2.2]], sl: [15.5, 32.5], sr: [32.5, 32.5] },
      fx: [39, 2],
    },

    cloud: {
      line: '#3d5d85',
      build(G, L) {
        const CL = ['#ffffff', '#f0f7ff', '#d2e4fa', '#abc8ec'];
        shape(G, [['e', 13.4, 30, 8.2, 7.6], ['e', C, 22.6, 11, 10.4], ['e', 34.6, 27, 8.6, 8.6], ['e', C, 33.4, 15, 7.6]], CL, { line: L });
        put(G, [[16, 15], [17, 14], [18, 14], [17, 15], [8, 26], [9, 25]], SHINE);
      },
      face: { eyeY: 24, dx: 4, mouth: 'smile', blush: '#ffb0c6' },
      arms: { c: ['#ffffff', '#f0f7ff', '#d2e4fa', '#abc8ec'], paws: [[6.4, 34, 2.4, 2], [41.6, 34, 2.4, 2]], sl: [8, 31], sr: [40, 31] },
      fx: [40, 7],
      float: true,
    },
  };

  // ---------- face ----------
  const EYE = '#24161b';
  const EYE2 = '#5b3a46';
  const MOUTH = '#6b1f30';
  const TONGUE = '#ff7a96';

  const eyeX = (f) => [C - f.dx - 3, C + f.dx];

  function faceStatic(mood, f) {
    const G = new Grid();
    const Y = f.eyeY;
    const [lx, rx] = eyeX(f);
    const E = f.panda ? '#ffffff' : EYE;
    const set = (x, y, col) => G.set(x, y, col);

    // eyes that don't blink: arches for happy, soft lines for sleepy, narrowed for angry
    if (mood === 'happy' || mood === 'celebrate') {
      for (const x of [lx, rx]) put(G, [[x, Y + 3], [x, Y + 2], [x + 1, Y + 1], [x + 2, Y + 2], [x + 2, Y + 3]], E);
    } else if (mood === 'sleepy') {
      for (const x of [lx, rx]) put(G, [[x - 1, Y + 2], [x, Y + 3], [x + 1, Y + 3], [x + 2, Y + 3], [x + 3, Y + 2]], E);
    } else if (mood === 'angry') {
      for (const x of [lx, rx]) {
        put(G, [[x, Y + 2], [x + 1, Y + 2], [x + 2, Y + 2], [x, Y + 3], [x + 1, Y + 3], [x + 2, Y + 3]], f.panda ? '#ffffff' : EYE);
      }
    }

    // brows
    const B = f.brow || EYE;
    if (mood === 'sad') put(G, [[lx, Y - 1], [lx + 1, Y - 2], [lx + 2, Y - 2], [rx, Y - 2], [rx + 1, Y - 2], [rx + 2, Y - 1]], B);
    if (mood === 'angry') put(G, [[lx - 1, Y - 1], [lx, Y - 1], [lx + 1, Y], [lx + 2, Y + 1], [rx + 3, Y - 1], [rx + 2, Y - 1], [rx + 1, Y], [rx, Y + 1]], B);

    // soft pink cheeks
    const by = f.blushY || Y + 5;
    for (const [x0, x1] of [[lx - 3, lx + 1], [rx + 1, rx + 5]]) {
      for (let x = x0; x < x1; x++) {
        const edge = x === x0 || x === x1 - 1;
        set(x, by, edge ? `${f.blush}88` : f.blush);
        if (!edge) set(x, by + 1, `${f.blush}aa`);
      }
    }

    // nose
    const my = Y + 6;
    if (f.nose) {
      put(G, [[C - 1, my - 1], [C, my - 1]], f.nose);
      if (!f.panda) set(C - 1, my - 2, mix(f.nose, '#ffffff', 0.45));
    }

    // mouth
    const open = mood === 'happy' || mood === 'celebrate' || mood === 'wave';
    if (f.mouth === 'beak') {
      const BK = ['#ffc15a', '#ff9a2e', '#e0761a', '#b85a10'];
      put(G, [[C - 2, my - 2], [C - 1, my - 2], [C, my - 2], [C + 1, my - 2]], BK[1]);
      put(G, [[C - 1, my - 2]], BK[0]);
      put(G, [[C - 1, my - 1], [C, my - 1]], BK[2]);
      if (open || mood === 'angry') {
        put(G, [[C - 1, my], [C, my]], MOUTH);
        put(G, [[C - 1, my + 1], [C, my + 1]], BK[2]);
      } else {
        put(G, [[C - 1, my], [C, my]], BK[3]);
      }
    } else if (open) {
      put(G, [[C - 2, my], [C - 1, my], [C, my], [C + 1, my], [C - 2, my + 1], [C + 1, my + 1], [C - 1, my + 2], [C, my + 2]], MOUTH);
      put(G, [[C - 1, my + 1], [C, my + 1]], TONGUE);
    } else if (mood === 'sad') {
      put(G, [[C - 2, my + 1], [C - 1, my], [C, my], [C + 1, my + 1]], MOUTH);
    } else if (mood === 'angry') {
      put(G, [[C - 2, my + 1], [C - 1, my], [C, my], [C + 1, my + 1]], MOUTH);
      put(G, [[C - 1, my + 1], [C, my + 1]], '#ffffff');
    } else if (mood === 'sleepy') {
      put(G, [[C - 1, my], [C, my], [C - 1, my + 1], [C, my + 1]], MOUTH);
    } else if (f.mouth === 'cat') {
      put(G, [[C - 3, my], [C - 2, my + 1], [C - 1, my], [C, my], [C + 1, my + 1], [C + 2, my]], MOUTH);
    } else {
      put(G, [[C - 2, my], [C - 1, my + 1], [C, my + 1], [C + 1, my]], MOUTH);
    }
    return G;
  }

  // Open eyes are 3x4 with a shine; closed eyes are a short line.
  function eyes(f, closed) {
    const G = new Grid();
    const Y = f.eyeY;
    for (const x of eyeX(f)) {
      if (closed) {
        put(G, [[x - 1, Y + 3], [x, Y + 3], [x + 1, Y + 3], [x + 2, Y + 3]], f.panda ? '#ffffff' : EYE);
      } else if (f.panda) {
        for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 4; dy++) G.set(x + dx, Y + dy, '#15131a');
        put(G, [[x, Y], [x + 1, Y], [x, Y + 1]], '#ffffff');
        put(G, [[x + 2, Y + 3]], '#8e88a8');
      } else {
        for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 4; dy++) G.set(x + dx, Y + dy, dy === 3 ? EYE2 : EYE);
        put(G, [[x, Y], [x, Y + 1]], '#ffffff');
        put(G, [[x + 2, Y + 2]], '#d9c6cc');
      }
    }
    return G;
  }

  // ---------- arms ----------
  function paws(p, L, which) {
    const G = new Grid();
    const a = p.arms;
    const list = which === 'both' ? a.paws : which === 'left' ? [a.paws[0]] : [a.paws[1]];
    shape(G, list.map((q) => ['e', ...q]), a.c, { lift: 0.08 });
    outline(G, L);
    if (a.toes) {
      for (const q of list) {
        const x = Math.round(q[0]);
        const y = Math.round(q[1] + q[3] - 0.5);
        paint(G, [[x - 1, y], [x, y]], tones(a.c)[3]);
      }
    }
    return G;
  }

  function raised(p, L, sides, frame) {
    const G = new Grid();
    const a = p.arms;
    const ang = ((frame ? 72 : 40) * Math.PI) / 180;
    const prims = [];
    for (const s of sides) {
      const [sx, sy] = s > 0 ? a.sr : a.sl;
      if (a.wing) {
        prims.push(['e', sx + s * 2.6, sy - (frame ? 5 : 3), 2.6, 5.8, s * (frame ? 62 : 38)]);
        continue;
      }
      for (const t of [0, 2, 4, 6]) prims.push(['e', sx + s * Math.cos(ang) * t, sy - Math.sin(ang) * t, 1.9, 1.9]);
      prims.push(['e', sx + s * Math.cos(ang) * 8.2, sy - Math.sin(ang) * 8.2, 2.6, 2.5]);
    }
    shape(G, prims, a.c, { lift: 0.08 });
    outline(G, L);
    return G;
  }

  // ---------- extras ----------
  const HEART = ['.##.##.', '#w#####', '#######', '.#####.', '..###..', '...#...'];
  const STAR = ['..#..', '..#..', '##w##', '..#..', '..#..'];
  const SMALL = ['.#.', '#w#', '.#.'];

  function extras(mood, p, kind) {
    const [ax, ay] = p.fx;
    const g = (cls, G) => `<g class="${cls}">${toSvg(G)}</g>`;
    if (mood === 'sleepy') {
      return g('fx z1', zGlyph(ax - 1, ay + 3, 4)) + g('fx z2', zGlyph(ax + 3, ay - 4, 5));
    }
    if (mood === 'angry') {
      const G = new Grid();
      pattern(G, ['##..##', '#....#', '......', '......', '#....#', '##..##'], ax - 1, ay + 2, { '#': '#ff3b30' });
      return g('fx vein', G);
    }
    if (mood === 'celebrate') {
      const h1 = new Grid();
      const h2 = new Grid();
      const s1 = new Grid();
      pattern(h1, HEART, 0, 12, { '#': '#ff4f7b', w: '#ffc2d3' });
      pattern(h2, HEART, 41, 5, { '#': '#ff4f7b', w: '#ffc2d3' });
      pattern(s1, STAR, 3, 1, { '#': '#ffcc00', w: '#fff6c2' });
      pattern(s1, STAR, 42, 18, { '#': '#5ac8fa', w: '#e2f6ff' });
      return g('fx up1', h1) + g('fx up2', h2) + g('fx tw', s1);
    }
    if (mood === 'happy') {
      const s = new Grid();
      pattern(s, STAR, 2, 4, { '#': '#ffcc00', w: '#fff6c2' });
      pattern(s, SMALL, 43, 12, { '#': '#ff8fb1', w: '#ffe0ea' });
      return g('fx tw', s);
    }
    if (mood === 'sad' && kind === 'cloud') {
      const r = new Grid();
      [[13, 43], [22, 45], [31, 43], [36, 46]].forEach(([x, y]) => put(r, [[x, y], [x, y + 1], [x, y + 2]], '#5ac8fa'));
      return g('fx rain', r);
    }
    return '';
  }

  function zGlyph(x, y, n) {
    const G = new Grid();
    for (let i = 0; i < n; i++) {
      G.set(x + i, y, '#8e8ef5');
      G.set(x + i, y + n - 1, '#8e8ef5');
      G.set(x + n - 1 - i, y + i, '#8e8ef5');
    }
    return G;
  }

  // ---------- render ----------
  const cache = new Map();

  function render(kind, mood) {
    const k = PETS[kind] ? kind : 'cat';
    const m = MOODS.includes(mood) ? mood : 'normal';
    const ck = `${k}:${m}`;
    if (cache.has(ck)) return cache.get(ck);
    const p = PETS[k];
    const L = p.line;

    const shadow = new Grid();
    shape(shadow, [['e', C, p.float ? 46.6 : 46.8, p.float ? 11 : 12.5, 1.4]], ['rgba(0,0,0,0.12)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.12)'], { flat: true });

    const base = new Grid();
    p.build(base, L);
    outline(base, L);

    let arms;
    if (m === 'wave') {
      arms = `<g>${toSvg(paws(p, L, 'left'))}</g><g class="fa">${toSvg(raised(p, L, [1], 0))}</g><g class="fb">${toSvg(raised(p, L, [1], 1))}</g>`;
    } else if (m === 'celebrate') {
      arms = `<g class="fa">${toSvg(raised(p, L, [-1, 1], 0))}</g><g class="fb">${toSvg(raised(p, L, [-1, 1], 1))}</g>`;
    } else {
      arms = `<g>${toSvg(paws(p, L, 'both'))}</g>`;
    }

    const blinks = m === 'normal' || m === 'wave' || m === 'sad';
    const eyeSvg = blinks ? `<g class="eo">${toSvg(eyes(p.face, false))}</g><g class="ec">${toSvg(eyes(p.face, true))}</g>` : '';

    let tears = '';
    if (m === 'sad') {
      const t = new Grid();
      const Y = p.face.eyeY;
      const [lx, rx] = eyeX(p.face);
      for (const x of [lx, rx + 2]) put(t, [[x, Y + 4], [x, Y + 5], [x, Y + 6]], '#5ac8fa');
      tears = `<g class="tear">${toSvg(t)}</g>`;
    }

    const svg = `<svg class="pet pixel pet-${k} mood-${m}" viewBox="-4.5 -7.5 57 57" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<g class="shadow">${toSvg(shadow)}</g><g class="body"><g>${toSvg(base)}</g>${arms}<g>${toSvg(faceStatic(m, p.face))}</g>${eyeSvg}${tears}</g>${extras(m, p, k)}</svg>`;
    cache.set(ck, svg);
    return svg;
  }

  const Pets = { LIST, MOODS, render, byId: (id) => LIST.find((p) => p.id === id) || LIST[0] };
  root.Pets = Pets;
  if (typeof module !== 'undefined') module.exports = Pets;
})(typeof window !== 'undefined' ? window : globalThis);
