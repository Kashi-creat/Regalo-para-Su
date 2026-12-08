// Escena del ramo: render de partículas con luz, sombras propias, translucidez, brillo y viñeta.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildBouquet, KEY_LIGHT } from './bouquet.js';

const params = new URLSearchParams(location.search);
const isMobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
// densidad de partículas: ~300k en celular, ~1M en escritorio (se puede forzar con ?d=)
const density = parseFloat(params.get('d') || (isMobile ? '0.6' : '0.7'));
const maxPR = 1.5;
// niveles de calidad: [pixel ratio máximo, brillo activo]. Se baja solo si el dispositivo no llega.
const QUALITY = [[1.5, true], [1.25, true], [1.0, true], [1.0, false], [0.8, false]];
let qLevel = 0;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, maxPR));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
const target = new THREE.Vector3(0, 1.05, 0);
let camDist = 9.4;

// dejamos pintar el texto de carga antes del cálculo pesado
await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
const b = buildBouquet({ density });
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
geo.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
geo.setAttribute('color', new THREE.BufferAttribute(b.colors, 3));
geo.setAttribute('size', new THREE.BufferAttribute(b.sizes, 1));
geo.setAttribute('occ', new THREE.BufferAttribute(b.occ, 2));
geo.setAttribute('mat', new THREE.BufferAttribute(b.mat, 2));

const uniforms = {
  uScale: { value: 1 },
  uKey: { value: new THREE.Vector3() },
  uFill: { value: new THREE.Vector3() },
  uRim: { value: new THREE.Vector3() },
};
const FILL_W = new THREE.Vector3(0.7, 0.1, 0.7).normalize();
const RIM_W = new THREE.Vector3(0.2, 0.5, -1).normalize();

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexColors: true,
  vertexShader: /* glsl */`
    attribute float size; attribute vec2 occ; attribute vec2 mat;
    varying vec3 vColor; varying vec3 vN; varying vec3 vView; varying vec2 vOcc; varying vec2 vMat;
    uniform float uScale;
    void main(){
      vColor = color; vOcc = occ; vMat = mat;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
      gl_PointSize = min(size * uScale * (6.0 / -mv.z), uScale * 1.6);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vColor; varying vec3 vN; varying vec3 vView; varying vec2 vOcc; varying vec2 vMat;
    uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uRim;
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
      // nunca dejar pasar valores inválidos al brillo (se verían como parpadeos negros)
      col = clamp(col, 0.0, 8.0); if (any(isnan(col))) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const bouquet = new THREE.Points(geo, material);
scene.add(bouquet);

// polvo flotante de fondo
const dustGeo = new THREE.BufferGeometry();
const dustN = 300, dustP = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { dustP[i * 3] = (Math.random() - 0.5) * 8; dustP[i * 3 + 1] = Math.random() * 6 - 2; dustP[i * 3 + 2] = (Math.random() - 0.5) * 6; }
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfff0f5, size: 0.022, transparent: true, opacity: 0.5 }));
scene.add(dust);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// el brillo se calcula a media resolución: casi no se nota y cuesta mucho menos
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.2, 0.25, 0.92);
composer.addPass(bloom);
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = (vUv - 0.5) * vec2(1.0, 1.25); c.rgb *= mix(1.0, 0.55, smoothstep(0.25, 0.85, length(d))); gl_FragColor = c; }',
}));
composer.addPass(new OutputPass());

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
  // con menos partículas, cada punto se dibuja un poco más grande para no dejar huecos
  uniforms.uScale.value = renderer.getPixelRatio() * innerHeight * 0.0042 * Math.sqrt(1.6 / density) * (9.4 / camDist);
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let running = true;
let rafId = 0;
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  cancelAnimationFrame(rafId);
  if (running) { lastFrame = 0; perfSince = performance.now() + 1500; loop(); }
});

// tope de 60 cuadros por segundo (en monitores de 120/144 Hz no tiene sentido dibujar más)
const FRAME_MS = 1000 / 60;
let lastFrame = 0;
// calidad automática: medimos el tiempo entre cuadros y, si va lento, bajamos un nivel
let perfAcc = 0, perfN = 0, perfSince = performance.now() + 2500; // esperamos 2,5 s a que se estabilice
function adaptQuality(now, dt) {
  if (now < perfSince || qLevel >= QUALITY.length - 1) return;
  perfAcc += dt; perfN++;
  if (perfN >= 90) {
    const avg = perfAcc / perfN;
    if (avg > 22) { qLevel++; resize(); perfSince = now + 1500; }
    perfAcc = 0; perfN = 0;
  }
}

function loop(now = performance.now()) {
  if (!running) return;
  rafId = requestAnimationFrame(loop);
  if (lastFrame && now - lastFrame < FRAME_MS - 1) return;
  if (lastFrame) adaptQuality(now, now - lastFrame);
  lastFrame = now;
  const t = clock.getElapsedTime();
  // giro lento y "respiración" suave mientras armamos la animación final
  const ang = Math.sin(t * 0.25) * 0.35;
  camera.position.set(Math.sin(ang) * camDist, 1.5 + Math.sin(t * 0.4) * 0.1, Math.cos(ang) * camDist);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  bouquet.scale.setScalar(1 + Math.sin(t * 1.2) * 0.006);
  dust.rotation.y = t * 0.02;
  const inv = camera.matrixWorldInverse;
  uniforms.uKey.value.copy(KEY_LIGHT).transformDirection(inv);
  uniforms.uFill.value.copy(FILL_W).transformDirection(inv);
  uniforms.uRim.value.copy(RIM_W).transformDirection(inv);
  composer.render();
}
document.getElementById('loading')?.remove();
window.__ready = true;
window.__quality = () => qLevel;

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
      box.textContent = `GPU: ${gpu}\nfps: ${Math.round(frames * 1000 / (now - t0))}\npartículas: ${b.count.toLocaleString('es')}\ncalidad: nivel ${qLevel} de ${QUALITY.length - 1}`;
      frames = 0; t0 = now;
    }
    requestAnimationFrame(tick);
  })();
}
loop();
