# Regalo para Su

Ramo de lirios hecho de partículas en Three.js, con una tarjeta con foto y un mensaje.
Pensado para verse en el celular (iPhone) y grabarse en pantalla.

## Estructura

- `index.html`: página y mapa de imports.
- `src/bouquet.js`: genera el ramo en partículas (lirios, capullos, hojas, flor de nube, papel, moño) y calcula sombras propias y oclusión.
- `src/main.js`: escena, shader de iluminación, brillo, viñeta y loop de render.
- `vendor/three/`: Three.js r170 y los addons de post-procesado que se usan (licencia MIT en `vendor/three/LICENSE`).
- `assets/`: foto y música (por agregar).

## Ver en local

Hace falta un servidor estático (los módulos ES no cargan con `file://`):

```
npx serve .
```

y abrir `http://localhost:3000`. Parámetro opcional `?d=1.2` para forzar la densidad de partículas.

## Publicar

GitHub Pages desde la rama `main`, carpeta raíz.
