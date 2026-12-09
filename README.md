# Bingo entre amigos

Bombo de bingo de 90 bolas y cuentas de la noche para jugar en casa con cartones
de papel. Un solo dispositivo (móvil, tablet o tele) hace de bombo y apunta lo
que pone y gana cada uno. Al finalizar la noche calcula los mínimos pagos para
quedar en paz.

- Partida normal: la línea se lleva el 26,67 % del bote redondeado a 0,50 € y
  el bingo el resto (con 7,50 € de bote: 2,00 € y 5,50 €). El porcentaje se
  puede cambiar al preparar la partida.
- Partida supertop: precio del cartón × multiplicador (2 por defecto), sin línea
  y todo el bote al bingo.
- Empates: el premio se reparte a partes iguales. Los importes se guardan exactos
  y solo se redondean al céntimo en los pagos finales.
- Al finalizar, cada jugador tiene su tarjeta con lo que paga o recibe, con el
  mínimo número de pagos posible. Cada pago se puede marcar como pagado.
- Los jugadores se pueden renombrar, borrar (si nunca han jugado) u ocultar.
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

La app pide siempre primero la versión de internet y solo usa la copia guardada
si no hay conexión, así que una versión nueva se ve en cuanto se abre con
conexión. Aun así, cambia `CACHE` en `sw.js` en cada versión (por ejemplo a
`bingo-v4`) para renovar la copia sin conexión. Si añades
un archivo a la app, añádelo también a `FILES` en `sw.js` (una prueba lo
comprueba).

Los iconos salen de `icons/icon.svg`. Para regenerarlos:

```bash
node scripts/make-icons.js
```
