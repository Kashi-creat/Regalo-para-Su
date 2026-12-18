// Generador procedural del ramo de lirios en partículas (v2: normales + sombras + AO).
// Devuelve atributos listos para BufferGeometry: position, normal, color (lineal), size, occ (sombra, AO).
import * as THREE from 'three';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const KEY_LIGHT = V(-0.45, 0.75, 0.55).normalize(); // luz principal (mundo)
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const toLin = (c) => Math.pow(c, 2.2);

function randDir0(R) { return new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(); }

export function buildBouquet({ density = 1, seed = 7 } = {}) {
  const R = mulberry32(seed);
  const rnd = (a = 0, b = 1) => a + (b - a) * R();
  const P = [], NRM = [], C = [], S = [], W = [], M = []; // W: peso de oclusión, M: material (translucidez, brillo)
  let MAT = [0.2, 0.4];
  const setMat = (t, g) => { MAT = [t, g]; };
  const N = (k) => Math.max(1, Math.round(k * density));

  function push(p, col, size, n, occW = 1) {
    const jitter = 1 + (R() - 0.5) * 0.06; // micro-variación de color
    P.push(p.x, p.y, p.z);
    const nn = n ? n : V(0, 1, 0);
    NRM.push(nn.x, nn.y, nn.z);
    C.push(col[0] * jitter, col[1] * jitter, col[2] * jitter);
    S.push(size);
    W.push(occW);
    M.push(MAT[0], MAT[1]);
  }
  function basis(dir) {
    const up = Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const b1 = V().crossVectors(dir, up).normalize();
    const b2 = V().crossVectors(dir, b1).normalize();
    return [b1, b2];
  }
  // ruido suave (suma de senos con fases aleatorias) para arrugas
  const NZ = Array.from({ length: 6 }, () => [randDir0(R), rnd(5, 18), rnd(0, 6.28)]);
  function noise3(p) { let a = 0; for (const [d, f, ph] of NZ) a += Math.sin(p.x * d.x * f + p.y * d.y * f + p.z * d.z * f + ph); return a / NZ.length; }
  function noiseGrad(p) { const e = 0.01, n0 = noise3(p); return V(noise3(V(p.x + e, p.y, p.z)) - n0, noise3(V(p.x, p.y + e, p.z)) - n0, noise3(V(p.x, p.y, p.z + e)) - n0).divideScalar(e); }
  const randDir = () => V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();

  // ---------- Paleta (sRGB, se pasa a lineal al final) ----------
  const PETAL_W = [0.97, 0.95, 0.95], BLUSH = [0.93, 0.6, 0.72], BLUSH_D = [0.86, 0.42, 0.58];
  const SPOT = [0.8, 0.36, 0.5], THROAT = [0.82, 0.88, 0.62];
  const STEM = [0.42, 0.54, 0.32], LEAF_D = [0.17, 0.33, 0.17], LEAF_L = [0.36, 0.52, 0.27];
  const ANTHER = [0.76, 0.42, 0.16], FILAMENT = [0.86, 0.9, 0.76];
  const PAPER = [0.17, 0.38, 0.26], PAPER_L = [0.95, 0.91, 0.82];
  const RIB = [0.95, 0.76, 0.38], RIB_D = [0.72, 0.5, 0.2];

  // ---------- Lirio ----------
  function lily(center, dir, scale, blushAmt, open = 1) {
    dir = dir.clone().normalize();
    const [b1, b2] = basis(dir);
    const rot = rnd(0, Math.PI * 2);
    for (let i = 0; i < 6; i++) {
      const inner = i % 2 === 1;
      const phi = rot + (i * Math.PI) / 3 + rnd(-0.08, 0.08);
      const r = b1.clone().multiplyScalar(Math.cos(phi)).addScaledVector(b2, Math.sin(phi));
      const side = V().crossVectors(dir, r).normalize();
      const L = scale * (inner ? 1.0 : 0.95) * rnd(0.95, 1.05);
      const Wd = scale * (inner ? 0.3 : 0.23);
      const th0 = 0.3 + 0.12 * open, th1 = (0.95 + 0.95 * open) * rnd(0.92, 1.05);
      const twist = rnd(-0.25, 0.25);
      const steps = 48, cl = [], nm = [];
      let p = center.clone();
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const th = th0 + (th1 - th0) * Math.pow(u, 1.7);
        const t = dir.clone().multiplyScalar(Math.cos(th)).addScaledVector(r, Math.sin(th));
        const n = dir.clone().multiplyScalar(-Math.sin(th)).addScaledVector(r, Math.cos(th));
        cl.push(p.clone()); nm.push(n);
        p.addScaledVector(t, L / steps);
      }
      const count = N(5200 * scale * scale * 2.2);
      for (let j = 0; j < count; j++) {
        const u = R();
        const w = Wd * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85) + Wd * 0.04;
        const v = rnd(-1, 1);
        const fk = u * steps, k = Math.min(steps - 1, Math.floor(fk)), fr = fk - k;
        const sd = side.clone().applyAxisAngle(nm[k], twist * u);
        const cup = 0.42 * w * v * v;
        const groove = -0.035 * scale * Math.exp(-(v * v) / 0.015);
        const ruffle = 0.05 * scale * Math.sin(u * 26 + i * 1.7 + v * 2) * Math.pow(Math.abs(v), 2.5) + 0.015 * scale * Math.sin(u * 9 + i) ;
        const pt = cl[k].clone().lerp(cl[k + 1], fr).addScaledVector(sd, v * w).addScaledVector(nm[k], cup + groove + ruffle);
        // normal aproximada: inclinada por el ahuecado
        const n = nm[k].clone().addScaledVector(sd, -0.9 * v * (w / (Wd + 1e-6))).normalize();
        // color: blanco con rubor rosado hacia el centro del pétalo
        const center01 = Math.pow(1 - Math.abs(v), 1.6);
        const blush = center01 * smooth(0.06, 0.32, u) * (1 - smooth(0.55, 0.95, u)) * blushAmt;
        let col = mix(PETAL_W, BLUSH, Math.min(1, blush));
        col = mix(col, BLUSH_D, Math.max(0, blush - 0.6) * 0.8);
        col = mix(col, THROAT, (1 - smooth(0.02, 0.2, u)) * 0.8);
        const vein = Math.pow(Math.abs(Math.cos(v * 13 + Math.sin(u * 4) * 0.6)), 14) * smooth(0.05, 0.25, u) * (1 - u);
        col = mix(col, blush > 0.15 ? BLUSH_D : [0.9, 0.84, 0.86], vein * 0.35);
        if (u > 0.12 && u < 0.5 && Math.abs(v) < 0.45 && R() < 0.02) col = mix(col, SPOT, 0.7);
        if (Math.abs(v) > 0.9) col = mix(col, [1, 0.99, 0.99], 0.5); // borde más claro y fino
        setMat(0.75, 0.35 + 0.5 * Math.abs(Math.sin(u * 7 + v * 3 + i)));
        push(pt, col, rnd(0.85, 1.1), n, 1);
      }
    }
    // estambres + pistilo
    for (let s = 0; s < 7; s++) {
      const pistil = s === 6;
      const ang = rot + s * (Math.PI / 3) + 0.5;
      const spread = pistil ? 0.04 : 0.3;
      const d = dir.clone().addScaledVector(b1, Math.cos(ang) * spread).addScaledVector(b2, Math.sin(ang) * spread).normalize();
      const len = scale * (pistil ? 1.05 : 0.85);
      const bend = b1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b2, Math.sin(ang));
      const n = N(260 * scale * 2);
      for (let j = 0; j < n; j++) {
        const u = R();
        const pt = center.clone().addScaledVector(d, u * len).addScaledVector(bend, u * u * 0.1 * scale);
        push(pt, FILAMENT, 0.32, randDir(), 0.2);
      }
      const tip = center.clone().addScaledVector(d, len).addScaledVector(bend, 0.1 * scale);
      const along = V().crossVectors(d, bend).normalize();
      const nt = N(60 * scale * 2);
      for (let j = 0; j < nt; j++) {
        const a = randDir();
        const pt = tip.clone().addScaledVector(a, 0.018 * scale).addScaledVector(along, rnd(-1, 1) * (pistil ? 0.02 : 0.055) * scale);
        push(pt, pistil ? [0.62, 0.72, 0.45] : ANTHER, 0.75, a, 0.4);
      }
    }
  }

  // ---------- Flor de Pascua (poinsettia) ----------
  // brácteas rojas ovadas y en punta, en dos coronas casi planas, con nervaduras marcadas;
  // en el centro, el racimo de ciatios verde-amarillos.
  const RED = [0.8, 0.05, 0.09], RED_D = [0.5, 0.02, 0.06], RED_L = [0.95, 0.2, 0.2];
  const CYA = [0.5, 0.62, 0.18], GLAND = [1.15, 0.86, 0.22];
  function poinsettia(center, dir, scale, open = 1) {
    dir = dir.clone().normalize();
    const [b1, b2] = basis(dir);
    const rot = rnd(0, Math.PI * 2);
    const rings = [
      { n: 7, L: 1.0, W: 0.52, th0: 1.2 + 0.25 * open, th1: 1.62 + 0.2 * open, off: 0 },
      { n: 6, L: 0.74, W: 0.5, th0: 0.95 + 0.3 * open, th1: 1.35 + 0.25 * open, off: 0.5 },
      { n: 5, L: 0.48, W: 0.46, th0: 0.65 + 0.3 * open, th1: 1.0 + 0.3 * open, off: 0.2 },
    ];
    const a = 0.55, bb = 0.75, um = a / (a + bb), smax = Math.pow(um, a) * Math.pow(1 - um, bb);
    const shape = (u) => Math.pow(u, a) * Math.pow(1 - u, bb) / smax;
    for (const ring of rings) {
      for (let i = 0; i < ring.n; i++) {
        const phi = rot + ((i + ring.off) * Math.PI * 2) / ring.n + rnd(-0.12, 0.12);
        const r = b1.clone().multiplyScalar(Math.cos(phi)).addScaledVector(b2, Math.sin(phi));
        const side = V().crossVectors(dir, r).normalize();
        const L = scale * ring.L * rnd(0.88, 1.08);
        const Wd = L * ring.W * rnd(0.9, 1.1);
        const th0 = ring.th0 * rnd(0.92, 1.06), th1 = ring.th1 * rnd(0.94, 1.06);
        const twist = rnd(-0.3, 0.3);
        const steps = 40, cl = [], nm = [];
        let p = center.clone().addScaledVector(dir, scale * 0.02);
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const th = th0 + (th1 - th0) * Math.pow(u, 1.5);
          const t = dir.clone().multiplyScalar(Math.cos(th)).addScaledVector(r, Math.sin(th));
          const n = dir.clone().multiplyScalar(-Math.sin(th)).addScaledVector(r, Math.cos(th));
          cl.push(p.clone()); nm.push(n);
          p.addScaledVector(t, L / steps);
        }
        const count = N(30000 * L * Wd * 2.2);
        const tone = rnd(-0.05, 0.05);
        let made = 0, guard = 0;
        while (made < count && guard++ < count * 4) {
          const u = R();
          const sh = shape(u);
          if (R() > sh * 0.98 + 0.02) continue;
          made++;
          const v = rnd(-1, 1);
          const w = Wd * sh * 0.5;
          const fk = u * (steps - 1e-6), k = Math.floor(fk), fr = fk - k;
          const sd = side.clone().applyAxisAngle(nm[k], twist * u);
          // nervaduras pinnadas: central + laterales que salen en diagonal hacia la punta
          const mid = Math.exp(-(v * v) / 0.004);
          const vp = u * 7.5 - Math.abs(v) * 1.6;
          const lat = Math.pow(Math.abs(Math.cos(Math.PI * vp)), 22) * smooth(0.04, 0.2, Math.abs(v)) * (1 - smooth(0.8, 1, Math.abs(v))) * (1 - smooth(0.75, 1, u));
          const vein = Math.max(mid, lat * 0.8);
          const cup = -0.16 * w * v * v;                                  // bordes un poquito hacia abajo
          const relief = -0.012 * scale * vein + 0.01 * scale * (1 - vein) * Math.sin(u * 30 + v * 5 + i);
          const pt = cl[k].clone().lerp(cl[k + 1], fr).addScaledVector(sd, v * w).addScaledVector(nm[k], cup + relief);
          const n = nm[k].clone().addScaledVector(sd, 0.5 * v * (w / (Wd * 0.5 + 1e-6))).normalize();
          let col = mix(RED, RED_L, smooth(0.45, 1, u) * 0.35 + tone);
          col = mix(col, RED_D, (1 - smooth(0.0, 0.18, u)) * 0.7);           // base más oscura
          col = mix(col, RED_D, vein * 0.45);
          if (Math.abs(v) > 0.93) col = mix(col, RED_L, 0.3);
          setMat(0.55, 0.35 + 0.45 * (1 - vein) * Math.abs(Math.sin(u * 9 + v * 4 + i)));
          push(pt, col, rnd(0.85, 1.1), n, 1);
        }
      }
    }
    // centro: racimo de ciatios (bolitas verdes con glándula amarilla)
    setMat(0.3, 0.6);
    const nc = Math.round(rnd(12, 16));
    for (let c = 0; c < nc; c++) {
      const ang = rnd(0, Math.PI * 2), rr = scale * 0.11 * Math.sqrt(R());
      const cc = center.clone().addScaledVector(b1, Math.cos(ang) * rr).addScaledVector(b2, Math.sin(ang) * rr)
        .addScaledVector(dir, scale * (0.07 - 4 * rr * rr / scale));
      const rad = scale * rnd(0.024, 0.032);
      for (let j = 0; j < N(110 * scale * 2); j++) {
        const d = randDir();
        const up = d.dot(dir);
        let col = mix(CYA, [0.7, 0.1, 0.1], smooth(0.2, 0.9, -up) * 0.5);
        col = mix(col, GLAND, smooth(0.55, 0.85, up) * (Math.abs(Math.sin(Math.atan2(d.dot(b2), d.dot(b1)) * 2.5)) > 0.6 ? 1 : 0.3));
        push(cc.clone().addScaledVector(d, rad), col, 0.55, d, 0.4);
      }
    }
  }

  // ---------- Ramita de pino (agujas cortas en espiral, puntas apenas escarchadas) ----------
  const NEEDLE_D = [0.07, 0.2, 0.11], NEEDLE_L = [0.2, 0.38, 0.22], TWIG = [0.36, 0.25, 0.16], FROST = [0.92, 0.95, 1.0];
  function pine(base, dir, len, sub = 2) {
    dir = dir.clone().normalize();
    const [b1, b2] = basis(dir);
    const bend = b1.clone().multiplyScalar(rnd(-0.15, 0.15)).addScaledVector(b2, rnd(-0.1, 0.1));
    const at = (t) => base.clone().addScaledVector(dir, t * len).addScaledVector(bend, t * t * len);
    setMat(0.1, 0.3);
    for (let j = 0; j < N(len * 260); j++) push(at(R()).addScaledVector(randDir(), 0.006), TWIG, 0.45, randDir(), 0.5);
    const needles = N(len * 950);
    const tone = rnd(-0.05, 0.05);
    for (let j = 0; j < needles; j++) {
      const t = Math.pow(R(), 0.8);
      const c = at(t);
      const tang = at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
      const [n1, n2] = basis(tang);
      const ang = rnd(0, Math.PI * 2);
      const out = n1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n2, Math.sin(ang));
      const nd = out.multiplyScalar(0.8).addScaledVector(tang, 0.6).normalize();   // agujas hacia la punta
      const nl = len * rnd(0.1, 0.15) * (1 - 0.45 * t);
      const frosty = nd.y > 0.35 && R() < 0.3;
      for (let k = 0; k < 4; k++) {
        const u = (k + R() * 0.5) / 4;
        let col = mix(NEEDLE_D, NEEDLE_L, 0.25 + 0.5 * u + tone + rnd(-0.05, 0.05));
        if (frosty && u > 0.6) col = mix(col, FROST, 0.75);
        setMat(0.25, 0.45);
        push(c.clone().addScaledVector(nd, u * nl), col, 0.5, nd, 0.8);
      }
    }
    // ramitas laterales más cortas
    for (let k = 0; k < sub; k++) {
      const t = rnd(0.3, 0.7);
      const side = b1.clone().multiplyScalar(Math.cos(k * 3.1 + rnd(-0.5, 0.5))).addScaledVector(b2, Math.sin(k * 3.1));
      pine(at(t), dir.clone().addScaledVector(side, 0.9), len * rnd(0.4, 0.55), 0);
    }
  }

  // ---------- Bayas rojas (racimos de bolitas brillantes) ----------
  const BERRY = [0.78, 0.04, 0.06], BERRY_D = [0.42, 0.02, 0.04];
  function berries(center, count = 4) {
    const stemBase = center.clone().add(V(rnd(-0.05, 0.05), -0.16, rnd(-0.05, 0.05)));
    for (let b = 0; b < count; b++) {
      const bc = center.clone().add(randDir().multiplyScalar(rnd(0.03, 0.07)));
      const rad = rnd(0.028, 0.038);
      stem(stemBase, bc, V(0, 0.02, 0), 0.004, 0.35, [0.3, 0.32, 0.16], 400, 0.2);
      setMat(0.3, 1.0);
      for (let j = 0; j < N(300); j++) {
        const d = randDir();
        let col = mix(BERRY, BERRY_D, smooth(-0.2, -0.9, d.dot(KEY_LIGHT)) * 0.6);
        if (d.y > 0.93) col = [0.18, 0.08, 0.05];               // puntito del cáliz
        push(bc.clone().addScaledVector(d, rad), col, 0.55, d, 0.6);
      }
    }
  }

  // ---------- Capullo ----------
  function bud(base, dir, scale) {
    setMat(0.45, 0.5);
    dir = dir.clone().normalize();
    const [b1, b2] = basis(dir);
    const L = scale * 1.15;
    const n = N(3400 * scale * scale * 2);
    for (let j = 0; j < n; j++) {
      const u = R(), a = rnd(0, Math.PI * 2);
      const rr = scale * 0.15 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.9) * (1 + 0.1 * Math.cos(a * 3));
      const nrm = b1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b2, Math.sin(a));
      const pt = base.clone().addScaledVector(dir, u * L).addScaledVector(nrm, rr);
      const col = mix([0.62, 0.74, 0.5], [0.94, 0.95, 0.88], smooth(0.15, 0.8, u));
      push(pt, mix(col, BLUSH, smooth(0.8, 1, u) * 0.25), 0.95, nrm.clone().addScaledVector(dir, -0.3 * Math.cos(Math.PI * u)).normalize(), 1);
    }
  }

  // ---------- Tallo ----------
  const bez = (a, m, b, t) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * (1 - t) * t).addScaledVector(b, t * t);
  function stem(a, b, bend, radius = 0.014, size = 0.62, col = STEM, dens = 2400, occW = 1) {
    setMat(0.15, 0.35);
    radius *= rnd(0.8, 1.25);
    const toneS = rnd(-0.07, 0.07);
    const n = N(a.distanceTo(b) * dens);
    const mid = a.clone().lerp(b, 0.5).add(bend);
    for (let j = 0; j < n; j++) {
      const t = R();
      const p = bez(a, mid, b, t);
      const off = randDir();
      const c = mix(col, [0.5, 0.62, 0.38], 0.25 * t + toneS + rnd(-0.04, 0.04));
      push(p.addScaledVector(off, radius), c, size, off, occW);
    }
    return (t) => bez(a, mid, b, t);
  }

  // ---------- Hoja (lanceolada, con torsión y nervio central plegado) ----------
  function leaf(base, dir, len, width, droop = rnd(0.15, 0.4)) {
    dir = dir.clone().normalize();
    const [b1] = basis(dir);
    const nrm0 = V().crossVectors(dir, b1).normalize();
    const n = N(len * width * 46000);
    setMat(0.35, 0.7);
    const twist = rnd(-0.9, 0.9), fold = rnd(0.25, 0.5);
    const tone = rnd(-0.06, 0.06);
    for (let j = 0; j < n; j++) {
      const u = R(), v = rnd(-1, 1);
      const w = width * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.5)), 1.1) * (1 - 0.15 * u);
      const ang = twist * u;
      const side = b1.clone().applyAxisAngle(dir, ang);
      const up = nrm0.clone().applyAxisAngle(dir, ang);
      const p = base.clone().addScaledVector(dir, u * len).addScaledVector(side, v * w);
      p.y -= droop * u * u * len;                      // arco hacia abajo
      p.addScaledVector(up, fold * Math.abs(v) * w);   // pliegue en V del nervio
      const n = up.clone().addScaledVector(side, -fold * Math.sign(v) * 0.9).addScaledVector(dir, 1.6 * droop * u).normalize();
      const mid = Math.exp(-(v * v) / 0.006);
      const veins = 0.04 * Math.sin(v * 9 + u * 3);
      let col = mix(LEAF_D, LEAF_L, 0.2 + 0.45 * u + tone + veins);
      col = mix(col, [0.62, 0.72, 0.5], mid * 0.55);
      if (Math.abs(v) > 0.94) col = mix(col, LEAF_L, 0.4);
      push(p, col, 0.85, n, 1);
    }
  }

  // ---------- Gypsophila (pompones de estrellitas) ----------
  function babyBreath(center, radius) {
    setMat(0.5, 0.2);
    const filaments = Math.round(rnd(60, 95));
    for (let f = 0; f < filaments; f++) {
      let d = randDir(); if (d.y < -0.3) d.y = -d.y * 0.5; d.normalize();
      const len = radius * rnd(0.7, 1.0);
      const nf = N(6);
      for (let j = 0; j < nf; j++) {
        push(center.clone().addScaledVector(d, R() * len), [0.72, 0.8, 0.62], 0.32, d, 0.05);
      }
      const tip = center.clone().addScaledVector(d, len);
      const nt = N(7);
      for (let j = 0; j < nt; j++) {
        const a = randDir();
        push(tip.clone().addScaledVector(a, 0.012), [1.4, 1.38, 1.35], 0.7, a, 0.15);
      }
    }
    stem(center.clone().add(V(rnd(-0.1, 0.1), -0.5, rnd(-0.1, 0.1))), center, V(0, 0, 0), 0.006, 0.45, [0.55, 0.66, 0.45], 160, 0.1);
  }

  // ---------- Papel plegado ----------
  // panel cónico con pliegues en zigzag; r0 abajo, r1 arriba
  function paper(a0, a1, y0, y1, r0, r1, pleats, tint, flareTop = true) {
    const n = N((a1 - a0) * (y1 - y0) * ((r0 + r1) / 2) * 20000);
    for (let j = 0; j < n; j++) {
      const s = R(), t = r1 > r0 ? Math.pow(R(), 0.62) : R();
      const a = a0 + (a1 - a0) * s;
      const ph = (s * pleats) % 1;
      const tri = Math.abs(ph - 0.5) * 2; // 0..1 zigzag
      const prof = flareTop ? Math.pow(t, 0.8) : t;
      const base = r0 + (r1 - r0) * prof;
      const depth = 0.1 * (0.3 + t) * (flareTop ? 1 : 0.5);
      const r = base + depth * (tri - 0.5);
      const edge = flareTop ? 0.18 * Math.sin(s * Math.PI * pleats) * t : 0;
      const y = y0 + (y1 - y0) * t + edge;
      const p = V(Math.sin(a) * r, y, Math.cos(a) * r);
      const radial = V(Math.sin(a), 0, Math.cos(a));
      const tang = V(Math.cos(a), 0, -Math.sin(a));
      const slope = (ph < 0.5 ? -1 : 1) * depth * 2 * pleats / ((a1 - a0) * base + 1e-6);
      const n = radial.clone().addScaledVector(tang, -slope * 1.2).add(V(0, -(r1 - r0) / (y1 - y0) * 0.6, 0)).normalize();
      const wr = noiseGrad(p.clone().multiplyScalar(1.3));
      n.addScaledVector(wr, 0.045).normalize();                // arrugas
      p.addScaledVector(n, noise3(p.clone().multiplyScalar(1.3)) * 0.012);
      setMat(0.5, 0.25);
      push(p, tint, 0.95, n, 1.1);
    }
  }

  // ---------- Moño con lazo ----------
  function ribbon() {
    setMat(0.08, 1.0);
    const z0 = 0.44, ky = 0.03;
    // dos vueltas de cinta alrededor del papel
    for (let j = 0; j < N(7000); j++) {
      const a = rnd(0, Math.PI * 2);
      const n = V(Math.sin(a), 0, Math.cos(a));
      const h = rnd(-0.055, 0.055);
      push(V(Math.sin(a) * 0.4, h, Math.cos(a) * 0.4), mix(RIB, RIB_D, Math.abs(h) * 6), 0.9, n, 1);
      const h2 = rnd(-0.045, 0.045);
      push(V(Math.sin(a) * 0.41, h2 - 0.15, Math.cos(a) * 0.41), mix(RIB, RIB_D, Math.abs(h2) * 6), 0.9, n, 1);
    }
    // lazos: la cinta sale del nudo, se abre hacia el costado y vuelve por detrás
    for (const sgn of [-1, 1]) {
      const L = 0.44, tilt = 0.32;
      for (let j = 0; j < N(14000); j++) {
        const t = rnd(0, Math.PI * 2), w = rnd(-1, 1);
        const ox = (L / 2) * (1 - Math.cos(t));          // 0 en el nudo, L en la punta
        const oz = 0.11 * Math.sin(t);                    // adelante / atrás
        const width = 0.06 + 0.07 * Math.pow(ox / L, 0.8);           // se ensancha hacia afuera
        const x = sgn * (0.035 + ox);
        const y = ky + tilt * ox * (1 - 0.35 * ox / L) + w * width + 0.05 * Math.sin(t) * (ox / L);
        const z = z0 + 0.06 + oz;
        const front = Math.sin(t) > 0;
        const n = V(sgn * 0.35 * Math.cos(t), -0.25 * w, front ? 1 : -1).normalize();
        const shade = front ? 0 : 0.35;
        push(V(x, y, z), mix(RIB, RIB_D, shade + 0.25 * Math.abs(w)), 0.9, n, 1);
      }
    }
    // nudo
    for (let j = 0; j < N(1800); j++) {
      const a = rnd(0, Math.PI * 2), h = rnd(-0.055, 0.055);
      const n = V(Math.sin(a), 0, Math.cos(a));
      push(V(Math.sin(a) * 0.055, ky + h * 1.3, z0 + 0.08 + Math.cos(a) * 0.045), mix(RIB, RIB_D, 0.15 + Math.abs(h) * 4), 0.9, n, 1);
    }
    // colas con corte en V
    for (const sgn of [-1, 1]) {
      const len = sgn < 0 ? 0.95 : 1.1;
      for (let j = 0; j < N(6500); j++) {
        const t = R(), w = rnd(-1, 1);
        const cut = 0.06 * (1 - Math.abs(w));
        if (t * len > len - cut) continue;
        const width = 0.05 + 0.012 * t;
        const x = sgn * (0.03 + 0.17 * t) + 0.035 * Math.sin(t * 6 + sgn) + w * width * 0.9;
        const z = z0 + 0.07 + 0.06 * t + 0.025 * Math.sin(t * 7);
        const n = V(0.4 * Math.cos(t * 6 + sgn), 0, 1).normalize();
        push(V(x, ky - 0.03 - t * len, z), mix(RIB, RIB_D, 0.2 + 0.3 * Math.abs(Math.cos(t * 6))), 0.9, n, 1);
      }
    }
  }

  // ======= Composición =======
  const tie = V(0, 0, 0);
  const flowers = [
    { p: V(0, 2.95, 0.3), d: V(0, 0.6, 1), s: 0.7, b: 0.8 },
    { p: V(-0.68, 2.55, 0.4), d: V(-0.7, 0.35, 1), s: 0.66, b: 0.6 },
    { p: V(0.72, 2.6, 0.35), d: V(0.75, 0.35, 1), s: 0.66, b: 0.7 },
    { p: V(-0.3, 2.0, 0.75), d: V(-0.25, 0.05, 1), s: 0.66, b: 1.0 },
    { p: V(0.42, 2.05, 0.7), d: V(0.3, 0.0, 1), s: 0.64, b: 0.4 },
    { p: V(-1.0, 1.95, 0.0), d: V(-1, 0.15, 0.5), s: 0.58, b: 0.3, o: 0.7 },
    { p: V(1.02, 2.0, 0.0), d: V(1, 0.2, 0.5), s: 0.58, b: 0.75 },
    { p: V(0.05, 2.6, -0.3), d: V(0.1, 0.8, 0.5), s: 0.56, b: 0.6, o: 0.6 },
  ];
  const buds = [
    { p: V(0, 3.55, -0.05), d: V(0, 1, 0.05), s: 0.6 },
    { p: V(-1.3, 2.75, -0.2), d: V(-0.6, 1, 0), s: 0.5 },
    { p: V(1.35, 2.8, -0.2), d: V(0.6, 1, 0), s: 0.5 },
    { p: V(-0.55, 3.25, -0.2), d: V(-0.2, 1, 0), s: 0.45 },
    { p: V(0.6, 3.3, -0.2), d: V(0.25, 1, 0), s: 0.45 },
  ];

  // papel superior (detrás y a los costados, abierto adelante)
  paper(Math.PI * 0.55, Math.PI * 1.45, 0.05, 2.6, 0.36, 1.35, 7, PAPER);
  paper(Math.PI * 0.3, Math.PI * 0.75, 0.05, 2.2, 0.37, 1.42, 3, PAPER_L);
  paper(Math.PI * 1.25, Math.PI * 1.7, 0.05, 2.2, 0.37, 1.42, 3, PAPER_L);
  paper(Math.PI * 0.18, Math.PI * 0.42, 0.05, 1.55, 0.38, 1.15, 2, PAPER);
  paper(Math.PI * 1.58, Math.PI * 1.82, 0.05, 1.55, 0.38, 1.15, 2, PAPER);
  // papel inferior (envuelve los tallos)
  paper(0, Math.PI * 2, -1.3, 0.05, 0.5, 0.35, 9, PAPER, false);
  paper(-Math.PI * 0.45, Math.PI * 0.45, -1.3, 0.05, 0.505, 0.355, 4, PAPER, false); // refuerzo del frente, que se ve de cerca

  // hojas alternadas a lo largo de cada tallo (filotaxis espiral)
  function stemLeaves(curve, count, t0, t1, scale) {
    let phase = rnd(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const t = t0 + (t1 - t0) * (i + rnd(0.1, 0.9)) / count;
      const p = curve(t), tang = curve(Math.min(1, t + 0.02)).sub(p).normalize();
      phase += 2.4; // ángulo áureo
      const [b1, b2] = basis(tang);
      const out = b1.clone().multiplyScalar(Math.cos(phase)).addScaledVector(b2, Math.sin(phase));
      out.z += 0.35; // más hojas hacia el frente, que se vean
      const d = tang.clone().multiplyScalar(0.9).addScaledVector(out.normalize(), 0.75).normalize();
      leaf(p, d, rnd(0.42, 0.62) * scale, rnd(0.055, 0.075) * scale, rnd(0.1, 0.3));
    }
  }
  for (const f of flowers) {
    const base = f.p.clone().addScaledVector(f.d.clone().normalize(), -0.1);
    const c = stem(tie.clone().add(V(rnd(-0.08, 0.08), 0, rnd(-0.12, 0.0))), base, V(rnd(-0.1, 0.1), 0, -0.25));
    poinsettia(f.p, f.d, f.s * rnd(0.92, 1.06), f.o ?? rnd(0.85, 1.05));
    stemLeaves(c, 4, 0.38, 0.86, 1.0);
  }
  const pines = [
    { p: V(0, 2.95, -0.25), d: V(0, 1, 0.1), l: 1.0 },
    { p: V(-0.7, 2.55, -0.2), d: V(-0.5, 1, 0.1), l: 0.95 },
    { p: V(0.75, 2.6, -0.2), d: V(0.55, 1, 0.1), l: 0.95 },
    { p: V(-1.05, 2.05, -0.1), d: V(-1, 0.5, 0.25), l: 0.85 },
    { p: V(1.08, 2.1, -0.1), d: V(1, 0.55, 0.25), l: 0.85 },
    { p: V(-0.35, 2.75, -0.3), d: V(-0.2, 1, -0.1), l: 0.8 },
    { p: V(0.4, 2.8, -0.3), d: V(0.25, 1, -0.1), l: 0.8 },
    { p: V(-0.9, 1.6, 0.35), d: V(-1, 0.15, 0.6), l: 0.7 },
    { p: V(0.95, 1.65, 0.3), d: V(1, 0.2, 0.6), l: 0.7 },
  ];
  for (const pn of pines) {
    stem(tie.clone().add(V(rnd(-0.08, 0.08), 0, rnd(-0.1, 0))), pn.p, V(0, 0, -0.15), 0.011, 0.55, STEM, 1600);
    pine(pn.p, pn.d, pn.l * rnd(0.9, 1.1));
  }
  for (const c of [V(-0.5, 3.15, 0.0), V(0.55, 3.2, 0.0), V(-1.2, 2.35, 0.2), V(1.25, 2.4, 0.2), V(0.0, 1.55, 0.95), V(-0.75, 1.75, 0.75), V(0.8, 1.8, 0.7)]) {
    berries(c, Math.round(rnd(3, 5)));
  }
  for (let k = 0; k < 14; k++) {
    const x = rnd(-0.22, 0.22), z = rnd(-0.22, 0.22);
    stem(V(x, -1.0, z), V(x * 0.9, -1.75, z * 0.9), V(0, 0, 0), 0.02, 0.7);
  }
  // hojas grandes que asoman entre el papel y las flores, en abanico
  for (let k = 0; k < 9; k++) {
    const a = -1.25 + (2.5 * k) / 8 + rnd(-0.08, 0.08);
    const base = V(Math.sin(a) * 0.32, rnd(1.15, 1.45), Math.cos(a) * 0.3 + 0.05);
    const d = V(Math.sin(a) * 1.0, rnd(0.9, 1.3), Math.cos(a) * 0.45 + 0.15);
    leaf(base, d, rnd(0.85, 1.05), rnd(0.13, 0.16), rnd(0.25, 0.45));
  }
  for (let k = 0, tries = 0; k < 16 && tries < 400; tries++) {
    const a = rnd(0, Math.PI * 2), rr = rnd(0.35, 1.3);
    const c = V(Math.sin(a) * rr, rnd(1.6, 3.15), Math.cos(a) * rr * 0.8 + 0.1);
    if (flowers.some((f) => f.p.distanceTo(c) < f.s * 0.75)) continue;
    babyBreath(c, rnd(0.14, 0.2)); k++;
  }
  ribbon();
  // polen flotando cerca de las flores
  setMat(0.3, 0.2);
  for (const f of flowers) for (let j = 0; j < N(40); j++) {
    push(f.p.clone().addScaledVector(f.d.clone().normalize(), rnd(0.3, 0.9) * f.s).add(V(rnd(-0.35, 0.35), rnd(-0.2, 0.4), rnd(-0.35, 0.35))), [1.3, 0.95, 0.5], rnd(0.3, 0.6), randDir(), 0);
  }

  const count = S.length;
  const positions = new Float32Array(P), normals = new Float32Array(NRM);
  const colors = new Float32Array(C.map((c) => toLin(Math.min(1.5, c))));
  const sizes = new Float32Array(S);
  const occ = computeOcclusion(positions, normals, new Float32Array(W), count);
  return { positions, normals, colors, sizes, occ, mat: new Float32Array(M), count };
}

// ---------- Sombras propias + oclusión ambiental vía grilla de densidad ----------
function computeOcclusion(pos, nrm, w, count) {
  const min = [-2.2, -2.0, -2.0], cell = 0.06;
  const nx = Math.ceil(4.4 / cell), ny = Math.ceil(6.2 / cell), nz = Math.ceil(4.0 / cell);
  const grid = new Float32Array(nx * ny * nz);
  const idx = (x, y, z) => {
    const i = Math.floor((x - min[0]) / cell), j = Math.floor((y - min[1]) / cell), k = Math.floor((z - min[2]) / cell);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return -1;
    return (j * nz + k) * nx + i;
  };
  for (let p = 0; p < count; p++) { const id = idx(pos[p * 3], pos[p * 3 + 1], pos[p * 3 + 2]); if (id >= 0) grid[id] += w[p]; }
  // normalizar por la densidad típica de una superficie
  let sum = 0, nz0 = 0; for (let i = 0; i < grid.length; i++) if (grid[i] > 0) { sum += grid[i]; nz0++; }
  const typical = sum / Math.max(1, nz0);
  for (let i = 0; i < grid.length; i++) grid[i] = Math.min(grid[i] / typical, 3);
  const g = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? 0 : grid[(j * nz + k) * nx + i];
  const sample = (x, y, z) => { // trilineal: sombras suaves, sin bloques
    const fx = (x - min[0]) / cell - 0.5, fy = (y - min[1]) / cell - 0.5, fz = (z - min[2]) / cell - 0.5;
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), u = fx - i, v = fy - j, w = fz - k;
    const a = g(i, j, k) * (1 - u) + g(i + 1, j, k) * u, b = g(i, j + 1, k) * (1 - u) + g(i + 1, j + 1, k) * u;
    const c = g(i, j, k + 1) * (1 - u) + g(i + 1, j, k + 1) * u, d = g(i, j + 1, k + 1) * (1 - u) + g(i + 1, j + 1, k + 1) * u;
    return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w; };

  const L = KEY_LIGHT;
  const out = new Float32Array(count * 2);
  const dirs = [];
  for (let i = 0; i < 14; i++) { // direcciones en esfera (Fibonacci)
    const y = 1 - (i + 0.5) / 14 * 2, r = Math.sqrt(1 - y * y), th = i * 2.39996;
    dirs.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  for (let p = 0; p < count; p++) {
    const x = pos[p * 3], y = pos[p * 3 + 1], z = pos[p * 3 + 2];
    // sombra: marchar hacia la luz
    let acc = 0;
    for (let s = 1; s <= 16; s++) {
      const d = 0.05 + s * 0.07;
      acc += sample(x + L.x * d, y + L.y * d, z + L.z * d) * (1 - s / 20);
    }
    const shadow = Math.exp(-acc * 0.55);
    // AO: densidad alrededor (las dos caras, ya que las superficies son finas)
    let ao = 0;
    for (const dd of dirs) {
      ao += sample(x + dd[0] * 0.14, y + dd[1] * 0.14, z + dd[2] * 0.14) * 0.6;
      ao += sample(x + dd[0] * 0.3, y + dd[1] * 0.3, z + dd[2] * 0.3) * 0.4;
    }
    const aoV = 1 / (1 + Math.max(0, ao / dirs.length - 0.25) * 1.6);
    out[p * 2] = shadow; out[p * 2 + 1] = aoV;
  }
  return out;
}
