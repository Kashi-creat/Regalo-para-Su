// Regalo para Su: inicio → remolino que arma el ramo → acercamiento a una flor de Pascua →
// tarjeta que se abre y se escribe → la cámara se aleja y el ramo queda respirando.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildBouquet, KEY_LIGHT } from './bouquet.js';
import { createCard, createFinale } from './card.js';
import { CONFIG } from './config.js';

const params = new URLSearchParams(location.search);
const isMobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const density = parseFloat(params.get('d') || (isMobile ? '0.6' : '0.7'));
// niveles de calidad: [pixel ratio máximo, brillo activo]. Se baja solo si el dispositivo no llega.
const QUALITY = [[1.5, true], [1.25, true], [1.0, true], [1.0, false], [0.8, false]];
let qLevel = 0;

// ---------- Inicio ----------
const intro = document.getElementById('intro');
intro.querySelector('.kicker').textContent = CONFIG.intro;
const startBtn = document.getElementById('start');
startBtn.textContent = CONFIG.boton;
const replayBtn = document.getElementById('replay');

// ---------- Render ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
let camDist = 9.4;

// dejamos pintar la pantalla de carga antes del cálculo pesado
await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
const b = buildBouquet({ density });
const rnd = new Float32Array(b.count);
for (let i = 0; i < b.count; i++) rnd[i] = Math.random();

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
geo.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
geo.setAttribute('color', new THREE.BufferAttribute(b.colors, 3));
geo.setAttribute('size', new THREE.BufferAttribute(b.sizes, 1));
geo.setAttribute('occ', new THREE.BufferAttribute(b.occ, 2));
geo.setAttribute('mat', new THREE.BufferAttribute(b.mat, 2));
geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
// la nube inicial ocupa más lugar que el ramo armado: agrandamos la esfera de recorte
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 12);

const uniforms = {
  uScale: { value: 1 },
  uKey: { value: new THREE.Vector3() },
  uFill: { value: new THREE.Vector3() },
  uRim: { value: new THREE.Vector3() },
  uAssemble: { value: 0 }, // 0 = nube, 1 = ramo armado
  uTime: { value: 0 },
  uFade: { value: 0 },
  uBreath: { value: 0 },
};
const FILL_W = new THREE.Vector3(0.7, 0.1, 0.7).normalize();
const RIM_W = new THREE.Vector3(0.2, 0.5, -1).normalize();

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexColors: true,
  vertexShader: /* glsl */`
    attribute float size; attribute vec2 occ; attribute vec2 mat; attribute float rnd;
    varying vec3 vColor; varying vec3 vN; varying vec3 vView; varying vec2 vOcc; varying vec2 vMat; varying float vFly;
    uniform float uScale, uAssemble, uTime, uBreath;
    vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
    void main(){
      vColor = color; vOcc = occ; vMat = mat;
      // cada partícula sale con su retardo: primero el papel y los tallos (abajo), al final las flores
      float h = clamp((position.y + 1.8) / 5.6, 0.0, 1.0);
      float r2 = fract(rnd * 7.31), r3 = fract(rnd * 13.7);
      float d = h * 0.5 + rnd * 0.3;
      float l = clamp((uAssemble - d * 0.62) / 0.38, 0.0, 1.0);
      float e = 1.0 - pow(1.0 - l, 3.0);           // llegada suave
      float f = 1.0 - e;                           // cuánto le falta
      vFly = f;
      // remolino: gira alrededor del eje, más abierto y desplazado mientras viaja
      float ang = f * (2.6 + r2 * 3.5) + f * uTime * (0.35 + r3 * 0.4);
      vec3 p = position;
      p.xz = rot(p.xz, ang) * (1.0 + f * (1.0 + r2 * 2.2));
      p.xz += f * vec2(cos(rnd * 40.0), sin(rnd * 40.0)) * (0.8 + r3 * 1.6);
      p.y += f * ((r2 - 0.5) * 5.0 + sin(uTime * 0.7 + rnd * 20.0) * 0.4);
      // respiración muy sutil una vez armado
      p *= 1.0 + uBreath * sin(uTime * 1.2) * 0.006;
      vec3 n = normal; n.xz = rot(n.xz, ang);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * n); vView = normalize(-mv.xyz);
      // durante el vuelo solo se ve una parte de las partículas (polvo, no una pared)
      float keep = step(fract(rnd * 31.7), mix(1.0, 0.18, smoothstep(0.15, 0.85, f)));
      float s = size * mix(1.0, 0.42, f) * keep;
      gl_PointSize = min(s * uScale * (6.0 / -mv.z), uScale * 2.4);
      gl_Position = projectionMatrix * mv;
      if (keep < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vColor; varying vec3 vN; varying vec3 vView; varying vec2 vOcc; varying vec2 vMat; varying float vFly;
    uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uRim; uniform float uFade;
    void main(){
      vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard;
      vec3 N = normalize(vN); vec3 V = normalize(vView);
      if (dot(N, V) < 0.0) N = -N;
      float sh = vOcc.x, ao = vOcc.y, trans = vMat.x, gloss = vMat.y;
      float ndl = dot(N, uKey);
      vec3 keyC = vec3(1.0, 0.95, 0.88);
      vec3 key = keyC * clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * mix(0.12, 1.0, sh);
      vec3 sss = keyC * trans * max(-ndl, 0.0) * 0.55 * mix(0.25, 1.0, sh) * (vColor * 0.6 + 0.4);
      vec3 fill = vec3(0.65, 0.75, 1.0) * 0.16 * clamp(dot(N, uFill) * 0.5 + 0.5, 0.0, 1.0) * ao;
      vec3 amb = mix(vec3(0.02, 0.017, 0.018), vec3(0.15, 0.14, 0.14), N.y * 0.5 + 0.5) * ao;
      float fres = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 2.5);
      vec3 rim = vec3(1.0, 0.9, 0.95) * (fres * 0.35 + trans * max(dot(-V, uRim), 0.0) * 0.15) * max(dot(N, uRim) * 0.5 + 0.5, 0.0) * ao;
      vec3 H = normalize(uKey + V);
      float spec = pow(clamp(dot(N, H), 0.0, 1.0), mix(8.0, 60.0, gloss)) * mix(0.02, 0.22, gloss) * sh;
      vec3 col = vColor * (key + fill + amb + rim) + sss + spec;
      // mientras vuela, la partícula brilla como polvo de luz con un toque de su color
      vec3 glow = mix(vec3(1.0, 0.9, 0.95), vColor, 0.45) * 0.75;
      col = mix(col, glow, smoothstep(0.0, 0.6, vFly) * 0.8);
      col *= uFade;
      col = clamp(col, 0.0, 8.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const bouquet = new THREE.Points(geo, material);
bouquet.visible = false;
scene.add(bouquet);

// polvo flotante de fondo
const dustGeo = new THREE.BufferGeometry();
const dustN = 300, dustP = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { dustP[i * 3] = (Math.random() - 0.5) * 9; dustP[i * 3 + 1] = Math.random() * 7 - 2.5; dustP[i * 3 + 2] = (Math.random() - 0.5) * 7; }
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe6b8, size: 0.022, transparent: true, opacity: 0.45 }));
scene.add(dust);

// ---------- Nieve ----------
// cada copo cae en bucle (posición calculada en el shader, sin costo en JS) y se mece un poquito
const SNOW_N = isMobile ? 650 : 900;
const snowGeo = new THREE.BufferGeometry();
const snowP = new Float32Array(SNOW_N * 3), snowR = new Float32Array(SNOW_N);
for (let i = 0; i < SNOW_N; i++) {
  snowP[i * 3] = (Math.random() - 0.5) * 11; snowP[i * 3 + 1] = Math.random(); snowP[i * 3 + 2] = Math.random() * 9 - 5.5;
  snowR[i] = Math.random();
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowP, 3));
snowGeo.setAttribute('rnd', new THREE.BufferAttribute(snowR, 1));
snowGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 20);
const sceneU = { uTime: uniforms.uTime, uPx: { value: 1 }, uFade: uniforms.uFade, uSnow: { value: 0 } };
const snow = new THREE.Points(snowGeo, new THREE.ShaderMaterial({
  uniforms: sceneU, transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    attribute float rnd; uniform float uTime, uPx; varying float vA;
    void main(){
      vec3 p = position;
      float speed = 0.18 + rnd * 0.22;
      p.y = 6.5 - mod(p.y * 9.5 + uTime * speed, 9.5);
      p.x += sin(uTime * (0.3 + rnd * 0.4) + rnd * 30.0) * 0.25;
      p.z += cos(uTime * (0.25 + rnd * 0.3) + rnd * 17.0) * 0.15;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float near = smoothstep(0.6, 1.8, -mv.z);              // los que pasan pegados a la cámara se desvanecen
      vA = near * (0.45 + 0.55 * fract(rnd * 7.7)) * smoothstep(6.5, 5.6, p.y) * smoothstep(-3.0, -2.2, p.y);
      gl_PointSize = min(uPx * (0.0035 + rnd * 0.004) / -mv.z * 6.0, uPx * 0.012);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uFade, uSnow; varying float vA;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float d = length(c);
      float a = smoothstep(0.5, 0.15, d) * vA * uSnow;
      gl_FragColor = vec4(vec3(1.0, 0.98, 0.96) * 0.95, a);
    }`,
}));
scene.add(snow);

// ---------- Lucecitas cálidas de fondo (bokeh) ----------
const BOKEH_N = 46;
const bokGeo = new THREE.BufferGeometry();
const bokP = new Float32Array(BOKEH_N * 3), bokC = new Float32Array(BOKEH_N * 3), bokR = new Float32Array(BOKEH_N);
const WARM = [[1.0, 0.72, 0.35], [1.0, 0.82, 0.5], [1.0, 0.6, 0.3], [1.0, 0.9, 0.7], [0.95, 0.35, 0.3]];
for (let i = 0; i < BOKEH_N; i++) {
  const a = Math.random() * Math.PI * 2, r = 4.5 + Math.random() * 4;
  bokP[i * 3] = Math.sin(a) * r * 1.2; bokP[i * 3 + 1] = Math.random() * 7 - 1.8; bokP[i * 3 + 2] = -Math.abs(Math.cos(a)) * r - 2.5;
  const c = WARM[i % 5 === 4 && Math.random() < 0.5 ? 4 : Math.floor(Math.random() * 4)];
  bokC.set(c, i * 3); bokR[i] = Math.random();
}
bokGeo.setAttribute('position', new THREE.BufferAttribute(bokP, 3));
bokGeo.setAttribute('color', new THREE.BufferAttribute(bokC, 3));
bokGeo.setAttribute('rnd', new THREE.BufferAttribute(bokR, 1));
bokGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, -5), 20);
const bokeh = new THREE.Points(bokGeo, new THREE.ShaderMaterial({
  uniforms: sceneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  vertexShader: /* glsl */`
    attribute float rnd; uniform float uTime, uPx; varying vec3 vC; varying float vA;
    void main(){
      vC = color;
      vA = 0.55 + 0.45 * sin(uTime * (0.6 + rnd * 0.9) + rnd * 40.0);   // titilan despacito
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = uPx * (0.05 + rnd * 0.05) / -mv.z * 6.0;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uFade, uSnow; varying vec3 vC; varying float vA;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
      if (d > 1.0) discard;
      float disc = smoothstep(1.0, 0.82, d) * (0.55 + 0.45 * smoothstep(0.55, 0.95, d));   // borde un poco más marcado, como una foto
      gl_FragColor = vec4(vC * disc * vA * 0.32 * uSnow, 1.0);
    }`,
}));
bokeh.renderOrder = -1;
scene.add(bokeh);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.2, 0.25, 0.92);
composer.addPass(bloom);
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = (vUv - 0.5) * vec2(1.0, 1.25); c.rgb *= mix(1.0, 0.55, smoothstep(0.25, 0.85, length(d))); gl_FragColor = c; }',
}));
composer.addPass(new OutputPass());

// ---------- Tarjeta ----------
const card = createCard();
const finale = createFinale();
const CARD_ANCHOR = new THREE.Vector3(0.2, -0.42, 0.62); // colgando debajo del moño
const CARD_WORLD_W = 0.62;                                // ancho real de la tarjeta en el ramo

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[qLevel][0]));
  bloom.enabled = QUALITY[qLevel][1];
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth / 2, innerHeight / 2);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  // distancia para que el ramo entre entero (alto ~5.8, ancho ~3.1), según la forma de la pantalla
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camDist = Math.max(2.95 / tanH, 1.6 / (tanH * camera.aspect)) * 1.03;
  sceneU.uPx.value = renderer.getPixelRatio() * innerHeight;
  uniforms.uScale.value = renderer.getPixelRatio() * innerHeight * 0.0042 * Math.sqrt(1.6 / density) * (9.4 / camDist);
  buildTimeline();
}

// ---------- Línea de tiempo ----------
// cada clave: t (segundos), posición de cámara y punto al que mira
let KEYS = [];
const T = {};
function buildTimeline() {
  const D = camDist;
  // distancia para ver un ancho dado (en unidades del ramo) según la forma de la pantalla
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fitW = (w, lo, hi) => Math.min(hi, Math.max(lo, (w / 2) / (tanH * Math.min(camera.aspect, 1.2))));
  const dLily = fitW(1.15, 2.1, 4.6);   // primer plano del lirio
  const dLeaf = fitW(1.4, 2.8, 5.2);    // bajando entre las hojas
  const dCard = fitW(1.0, 2.6, 4.4);    // la tarjeta en el moño
  T.cardIn = 22.5;                       // aparece la tarjeta
  T.cardFocus = 24.0;                    // llega al centro
  T.open = 25.0;                         // se abre
  T.write = 26.6;                        // empieza a escribirse
  T.release = Math.max(36.5, T.write + card.writeDuration + 3.2); // se suelta y vuelve al ramo
  T.end = T.release + 5.0;
  T.finale = T.release + 3.2;              // frase final (CONFIG.final) mientras la cámara se aleja
  KEYS = [
    { t: 0.0, p: [0, 1.4, D * 1.4], l: [0, 1.2, 0] },
    { t: 6.0, p: [D * 0.32, 1.9, D * 1.12], l: [0, 1.3, 0] },
    { t: 11.0, p: [-D * 0.22, 2.3, D * 0.9], l: [0, 1.6, 0] },
    { t: 15.5, p: [0.12 * dLily, 2.92 + 0.22 * dLily, 0.3 + 0.95 * dLily], l: [0, 2.92, 0.3] },
    { t: 19.5, p: [0.1 * dLeaf, 0.75, 0.4 + dLeaf], l: [0.05, 0.55, 0.4] },
    { t: T.cardIn + 0.5, p: [0.06 * dCard, -0.25, 0.6 + dCard], l: [0.18, -0.38, 0.6] },
    { t: T.release, p: [0.02 * dCard, -0.2, 0.6 + dCard * 0.94], l: [0.18, -0.38, 0.6] },
    { t: T.end, p: [0, 1.5, D], l: [0, 1.05, 0] },
  ];
}
const _v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
// interpolación Hermite con tangentes Catmull-Rom (velocidad continua entre tramos)
function sampleKeys(t, key) {
  if (t <= KEYS[0].t) return _v(KEYS[0][key]);
  const last = KEYS.length - 1;
  if (t >= KEYS[last].t) return _v(KEYS[last][key]);
  let i = 0; while (t > KEYS[i + 1].t) i++;
  const k0 = KEYS[i], k1 = KEYS[i + 1], dt = k1.t - k0.t, u = (t - k0.t) / dt;
  const P0 = _v(k0[key]), P1 = _v(k1[key]);
  const tan = (j) => {
    if (j <= 0 || j >= last) return new THREE.Vector3();
    return _v(KEYS[j + 1][key]).sub(_v(KEYS[j - 1][key])).divideScalar(KEYS[j + 1].t - KEYS[j - 1].t);
  };
  const m0 = tan(i).multiplyScalar(dt), m1 = tan(i + 1).multiplyScalar(dt);
  const u2 = u * u, u3 = u2 * u;
  return P0.multiplyScalar(2 * u3 - 3 * u2 + 1).add(m0.multiplyScalar(u3 - 2 * u2 + u))
    .add(P1.multiplyScalar(-2 * u3 + 3 * u2)).add(m1.multiplyScalar(u3 - u2));
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// ---------- Música ----------
let audio = null;
if (CONFIG.musica) {
  audio = new Audio(CONFIG.musica);
  audio.preload = 'auto';
}
function fadeAudioIn() {
  if (!audio) return;
  audio.volume = 0;
  const t0 = performance.now();
  (function step() { const k = clamp01((performance.now() - t0) / 2500); audio.volume = k; if (k < 1) requestAnimationFrame(step); })();
}

// ---------- Estado ----------
let phase = 'intro';   // intro → show
let elapsed = 0;       // segundos desde que tocó "Ver regalo" (solo avanza con la pestaña visible)
let flags = {};

function start() {
  phase = 'show'; elapsed = 0; flags = {};
  bouquet.visible = true;
  card.reset(); finale.reset();
  replayBtn.classList.remove('is-visible');
  intro.classList.add('is-gone');
  if (audio) {
    audio.currentTime = 0;
    // en iPhone el audio solo arranca dentro del toque del usuario: por eso se llama acá
    audio.play().then(fadeAudioIn).catch(() => {});
  }
}
startBtn.addEventListener('click', start);
replayBtn.addEventListener('click', start);

// ---------- Loop ----------
const FRAME_MS = 1000 / 60;   // tope de 60 fps
let lastFrame = 0, rafId = 0, running = true;
let perfAcc = 0, perfN = 0, perfSince = 0;
function adaptQuality(now, dt) {
  if (now < perfSince || qLevel >= QUALITY.length - 1) return;
  perfAcc += dt; perfN++;
  if (perfN >= 90) {
    if (perfAcc / perfN > 22) { qLevel++; resize(); perfSince = now + 1500; }
    perfAcc = 0; perfN = 0;
  }
}
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  cancelAnimationFrame(rafId);
  if (running) {
    lastFrame = 0; perfSince = performance.now() + 1500;
    if (audio && phase === 'show' && !audio.ended) audio.play().catch(() => {});
    loop();
  } else if (audio) audio.pause();
});

const _proj = new THREE.Vector3();
function update(dt) {
  const t = elapsed;
  uniforms.uTime.value += dt;
  dust.rotation.y += dt * 0.02;

  if (phase === 'intro') {
    sceneU.uSnow.value = 0.6;
    camera.position.set(0, 1.4, camDist * 1.4);
    camera.lookAt(0, 1.2, 0);
  } else {
    uniforms.uFade.value = easeInOut(clamp01(t / 1.6));
    uniforms.uAssemble.value = clamp01((t - 0.8) / 10.5);
    uniforms.uBreath.value = clamp01((t - 11) / 3);
    sceneU.uSnow.value = 0.6 + 0.4 * easeInOut(clamp01((t - 2.0) / 4.0));
    const p = sampleKeys(t, 'p'), l = sampleKeys(t, 'l');
    // cuando termina el recorrido, un balanceo suave e infinito
    if (t > T.end) {
      const s = t - T.end, ang = Math.sin(s * 0.25) * 0.22 * clamp01(s / 4);
      p.set(Math.sin(ang) * camDist, 1.5 + Math.sin(s * 0.4) * 0.08 * clamp01(s / 4), Math.cos(ang) * camDist);
    }
    camera.position.copy(p);
    camera.lookAt(l);

    if (t >= T.open && !flags.open) { flags.open = true; card.open(); }
    if (t >= T.write && !flags.write) { flags.write = true; card.write(); }
    if (t >= T.finale && !flags.finale) { flags.finale = true; finale.play(); }
    if (t >= T.end + 2.0 && !flags.replay) { flags.replay = true; replayBtn.classList.add('is-visible'); }
  }
  camera.updateMatrixWorld();

  // tarjeta: aparece colgada del ramo, viene al centro, se abre, se escribe y vuelve a su lugar
  if (phase === 'show' && t >= T.cardIn) {
    _proj.copy(CARD_ANCHOR).project(camera);
    const ax = (_proj.x * 0.5 + 0.5) * innerWidth, ay = (-_proj.y * 0.5 + 0.5) * innerHeight;
    const dist = camera.position.distanceTo(CARD_ANCHOR);
    const pxPerUnit = innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist);
    const anchorScale = (CARD_WORLD_W * pxPerUnit) / card.width();
    const focusIn = easeInOut(clamp01((t - T.cardIn - 0.3) / (T.cardFocus - T.cardIn)));
    const focusOut = easeInOut(clamp01((t - T.release) / 2.8));
    const focus = focusIn * (1 - focusOut);
    card.setState({
      x: ax + (innerWidth / 2 - ax) * focus,
      y: ay + (innerHeight / 2 - ay) * focus,
      scale: anchorScale + (1 - anchorScale) * focus,
      opacity: clamp01((t - T.cardIn) / 0.8),
      rotate: -4 * (1 - focus),
    });
  }

  const inv = camera.matrixWorldInverse;
  uniforms.uKey.value.copy(KEY_LIGHT).transformDirection(inv);
  uniforms.uFill.value.copy(FILL_W).transformDirection(inv);
  uniforms.uRim.value.copy(RIM_W).transformDirection(inv);
}

function loop(now = performance.now()) {
  if (!running) return;
  rafId = requestAnimationFrame(loop);
  if (lastFrame && now - lastFrame < FRAME_MS - 1) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
  if (lastFrame && phase === 'show') adaptQuality(now, now - lastFrame);
  lastFrame = now;
  if (phase === 'show' && !window.__frozen) elapsed += dt;
  update(dt);
  composer.render();
}

addEventListener('resize', resize);
resize();
perfSince = performance.now() + 2500;
intro.classList.add('is-ready');
window.__ready = true;
// para pruebas: ?t=25 arranca directamente en ese segundo de la animación
window.__seek = (s) => {
  if (phase !== 'show') start();
  elapsed = s; uniforms.uTime.value = s;
  flags = {}; card.reset(); finale.reset();
  if (s >= T.open) { flags.open = true; card.open(); }
  if (s >= T.write) { flags.write = true; card.write(); }
};
if (params.has('t')) window.__seek(parseFloat(params.get('t')));
if (params.has('freeze')) window.__frozen = true;
loop();

// modo diagnóstico: agregar ?debug al link para ver qué placa usa el navegador y los fps
if (params.has('debug')) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:8px;padding:8px 10px;background:rgba(0,0,0,.7);color:#fde;font:12px/1.5 monospace;border-radius:6px;z-index:9;max-width:90vw;white-space:pre-wrap';
  document.body.appendChild(box);
  let frames = 0, t0 = performance.now();
  (function tick() {
    frames++;
    const now = performance.now();
    if (now - t0 > 1000) {
      box.textContent = `GPU: ${gpu}\nfps: ${Math.round(frames * 1000 / (now - t0))}\npartículas: ${b.count.toLocaleString('es')}\ncalidad: nivel ${qLevel} de ${QUALITY.length - 1}\nt: ${elapsed.toFixed(1)} s`;
      frames = 0; t0 = now;
    }
    requestAnimationFrame(tick);
  })();
}
