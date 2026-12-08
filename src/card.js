// Tarjeta del ramo: elemento HTML que sigue un punto 3D del ramo y, en su momento,
// se acerca al centro de la pantalla, se abre y escribe el mensaje a mano.
import { CONFIG } from './config.js';

export function createCard() {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `
    <div class="card-inner">
      <div class="card-page card-left">
        <figure class="photo">
          ${CONFIG.foto
            ? `<img src="${CONFIG.foto}" alt="" decoding="async">`
            : `<div class="photo-empty"><span>acá va la foto</span></div>`}
        </figure>
      </div>
      <div class="card-page card-right">
        <div class="message" aria-live="polite"></div>
        <svg class="heart" viewBox="0 0 40 36" aria-hidden="true">
          <path d="M20 33 C 8 24, 2 17, 4 10 C 6 3, 15 2, 20 10 C 25 2, 34 3, 36 10 C 38 17, 32 24, 20 33 Z"/>
        </svg>
        <div class="signature">${escapeHTML(CONFIG.firma)}</div>
      </div>
      <div class="card-cover"><svg class="emboss" viewBox="0 0 40 36" aria-hidden="true"><path d="M20 33 C 8 24, 2 17, 4 10 C 6 3, 15 2, 20 10 C 25 2, 34 3, 36 10 C 38 17, 32 24, 20 33 Z"/></svg></div>
    </div>`;
  document.body.appendChild(el);

  const msg = el.querySelector('.message');
  // armamos el texto letra por letra con su retardo, para que se "escriba" a mano
  let delay = 0;
  const CHAR = 0.055, SPACE = 0.02, LINE = 0.45;
  CONFIG.mensaje.forEach((line, li) => {
    const row = document.createElement('div');
    row.className = 'line';
    // agrupamos por palabra para que el salto de línea nunca corte una palabra al medio
    line.split(' ').forEach((word, wi) => {
      if (wi > 0) { const sp = document.createElement('span'); sp.className = 'sp'; sp.textContent = ' '; row.appendChild(sp); delay += SPACE; }
      const w = document.createElement('span');
      w.className = 'word';
      for (const ch of word) {
        const s = document.createElement('span');
        s.textContent = ch;
        s.style.setProperty('--d', `${delay.toFixed(3)}s`);
        delay += CHAR * (0.8 + Math.random() * 0.4);
        w.appendChild(s);
      }
      row.appendChild(w);
    });
    msg.appendChild(row);
    if (li < CONFIG.mensaje.length - 1) delay += LINE;
  });
  const heartAt = delay + 0.35, signAt = heartAt + 1.0;
  el.querySelector('.heart').style.setProperty('--d', `${heartAt.toFixed(2)}s`);
  el.querySelector('.signature').style.setProperty('--d', `${signAt.toFixed(2)}s`);
  const writeDuration = signAt + 1.4; // segundos que tarda en escribirse todo

  function setState({ x, y, scale, opacity, rotate = 0 }) {
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)}) rotate(${rotate.toFixed(2)}deg)`;
  }
  return {
    el,
    writeDuration,
    setState,
    width: () => el.offsetWidth,
    open() { el.classList.add('is-open'); },
    write() { el.classList.add('is-writing'); },
    reset() { el.classList.remove('is-open', 'is-writing'); el.style.opacity = '0'; },
  };
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
