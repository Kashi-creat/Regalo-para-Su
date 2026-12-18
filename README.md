# Regalo para Su

Ramo navideño de flores de Pascua hecho de partículas en Three.js (con pino, bayas, nieve y lucecitas), con una tarjeta con foto y un mensaje, y un "Feliz Navidad" final.
Pensado para verse en el celular (iPhone) y grabarse en pantalla.

## Estructura

- `index.html`: página y mapa de imports.
- `src/bouquet.js`: genera el ramo en partículas (flores de Pascua, pino, bayas, hojas, flor de nube, papel, moño) y calcula sombras propias y oclusión.
- `src/main.js`: escena, shader de iluminación, nieve, lucecitas de fondo, brillo, viñeta y loop de render.
- `vendor/three/`: Three.js r170 y los addons de post-procesado que se usan (licencia MIT en `vendor/three/LICENSE`).
- `src/config.js`: **todo lo personalizable**: texto del inicio, mensaje de la tarjeta, firma, pie de la foto, frase final, foto y música.
- `src/card.js` y `src/styles.css`: la tarjeta (se abre y se escribe a mano) y la pantalla de inicio.
- `assets/`: fuentes (Caveat y Cormorant Garamond, licencia OFL), foto y música.

## Ver en local

Hace falta un servidor estático (los módulos ES no cargan con `file://`):

```
npx serve .
```

y abrir `http://localhost:3000`. Parámetros útiles: `?d=1.2` fuerza la densidad de partículas, `?debug` muestra placa de video y fps, `?t=25` salta a ese segundo y `?freeze` congela el tiempo (para revisar un momento).

## Publicar

GitHub Pages desde la rama `main`, carpeta raíz.
