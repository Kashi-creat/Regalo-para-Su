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
          ${CONFIG.pieFoto ? `<figcaption>${escapeHTML(CONFIG.pieFoto)}</figcaption>` : ''}
        </figure>
      </div>
      <div class="card-page card-right">
        <div class="message" aria-live="polite"></div>
        <svg class="doodle" viewBox="0 0 40 36" aria-hidden="true"><path pathLength="40" d="M20.00 3.00 L23.88 13.16 L34.74 13.71 L26.28 20.54 L29.11 31.04 L20.00 25.10 L10.89 31.04 L13.72 20.54 L5.26 13.71 L16.12 13.16 Z"/><circle cx="35" cy="6" r="1.3"/><circle cx="5.5" cy="29" r="1"/></svg>
        <div class="signature">${escapeHTML(CONFIG.firma)}</div>
      </div>
      <div class="card-cover"><svg class="emboss" viewBox="0 0 40 36" aria-hidden="true"><path d="M20.00 3.00 L23.88 13.16 L34.74 13.71 L26.28 20.54 L29.11 31.04 L20.00 25.10 L10.89 31.04 L13.72 20.54 L5.26 13.71 L16.12 13.16 Z"/></svg></div>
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
  el.querySelector('.doodle').style.setProperty('--d', `${heartAt.toFixed(2)}s`);
  el.querySelector('.signature').style.setProperty('--d', `${signAt.toFixed(2)}s`);
  const writeDuration = signAt + 1.4; // segundos que tarda en escribirse todo

  // el tamaño de letra se ajusta para que el mensaje entre en la hoja, sea cual sea su largo
  function fitText() {
    let size = el.offsetWidth * 0.062;
    msg.style.fontSize = `${size}px`;
    const lines = [...msg.querySelectorAll('.line')];
    const overflows = () => msg.scrollHeight > msg.clientHeight + 1 || lines.some((l) => l.offsetWidth > msg.clientWidth * 0.92);
    while (size > 9 && overflows()) { size -= 0.5; msg.style.fontSize = `${size}px`; }
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitText);
  addEventListener('resize', fitText);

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

// Frase final: se escribe letra por letra en dorado, con chispitas que titilan alrededor.
export function createFinale() {
  const el = document.createElement('div');
  el.className = 'finale';
  el.setAttribute('aria-live', 'polite');
  const text = document.createElement('div');
  text.className = 'finale-text';
  let delay = 0;
  for (const ch of CONFIG.final || '') {
    const s = document.createElement('span');
    s.textContent = ch;
    if (ch === ' ') s.className = 'sp';
    s.style.setProperty('--d', `${delay.toFixed(2)}s`);
    delay += ch === ' ' ? 0.08 : 0.11;
    text.appendChild(s);
  }
  el.appendChild(text);
  for (let i = 0; i < 26; i++) {
    const k = document.createElement('i');
    const along = Math.random();
    k.style.left = `${(4 + along * 92).toFixed(1)}%`;
    k.style.top = `${(Math.random() * 120 - 10).toFixed(1)}%`;
    k.style.setProperty('--d', `${(along * delay + Math.random() * 0.4).toFixed(2)}s`);
    k.style.setProperty('--s', `${(3 + Math.random() * 4).toFixed(1)}px`);
    k.style.setProperty('--t', `${(1.6 + Math.random() * 2.2).toFixed(2)}s`);
    el.appendChild(k);
  }
  document.body.appendChild(el);
  return {
    play() { el.classList.add('is-playing'); },
    reset() { el.classList.remove('is-playing'); },
  };
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
