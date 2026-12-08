# Bingo entre amigos

Bombo de bingo de 90 bolas y cuentas de la noche para jugar en casa con cartones
de papel. Un solo dispositivo (móvil, tablet o tele) hace de bombo y apunta lo
que pone y gana cada uno. Al finalizar la noche calcula los mínimos pagos para
quedar en paz.

- Partida normal: 30 % del bote a la línea y 70 % al bingo.
- Partida supertop: precio del cartón × multiplicador (2 por defecto), sin línea
  y todo el bote al bingo.
- Empates: el premio se reparte a partes iguales. Los importes se guardan exactos
  y solo se redondean al céntimo en los pagos finales.
- Los datos se guardan en el dispositivo. Usa *Copia de seguridad* para
  exportarlos o pasarlos a otro.

## Arrancar en local

No hay dependencias que instalar. Hace falta Node 22.

```bash
npm run serve
```

Abre `http://localhost:5173`.

## Pruebas

```bash
npm test
```

```bash
npm run test:e2e
```

Las pruebas de extremo a extremo usan Playwright con Chromium.

## Publicarla e instalarla en el móvil

Es una web estática: sirve la carpeta tal cual en cualquier alojamiento con
HTTPS (GitHub Pages, Netlify, Cloudflare Pages…). HTTPS es necesario para poder
instalarla y para que funcione sin conexión.

- **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** botón *Compartir* → *Añadir a pantalla de inicio*.

Cuando publiques una versión nueva, cambia `CACHE` en `sw.js` (por ejemplo a
`bingo-v2`) para que los dispositivos descarguen los archivos nuevos. Si añades
un archivo a la app, añádelo también a `FILES` en `sw.js` (una prueba lo
comprueba).

Los iconos salen de `icons/icon.svg`. Para regenerarlos:

```bash
node scripts/make-icons.js
```
