# Mejoras de liquidación, línea, jugadores y automático: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Liquidación y saldo con una tarjeta por jugador y "Marcar pagado", mínimo exacto de pagos, línea al 26,67 % redondeada a 0,50 €, renombrar/borrar/ocultar jugadores y reanudación del automático.

**Architecture:** Se amplía la app existente (JS sin dependencias). Lógica pura en `src/accounting.js`, `src/settlement.js`, `src/model.js` y `src/storage.js`, probada con `node:test`; pantallas en `src/ui/*`, probadas con Playwright. Los campos nuevos del estado son opcionales para que los datos antiguos sigan valiendo.

**Tech Stack:** Igual que antes: JavaScript ES2022, `node:test`, Playwright global y service worker.

**Spec:** `docs/superpowers/specs/2026-12-08-mejoras-liquidacion-design.md`. Lo que no cambia está en `docs/specs/2026-12-08-bingo-amigos-design.md`.

## Global Constraints

- Sin dependencias npm. `npm test` y `npm run test:e2e` en verde al final de cada tarea.
- `state.version` sigue siendo `1`. Campos nuevos, todos **opcionales**:
  - `player.hidden?: boolean`;
  - `night.lineBp?: number`;
  - `night.paid?: string[]`;
  - `game.lineBp?: number`.
- Porcentaje de línea en **puntos básicos enteros**: `2667` = 26,67 %, rango `0..10000`. Por defecto `DEFAULT_LINE_BP = 2667`.
- Línea de una partida normal con `lineBp`: `lineCents = 50 × redondeoHaciaArriba(bote × lineBp / 500000)`, en aritmética entera, con los empates hacia arriba. `bingo = bote − línea`. Una partida **sin** `lineBp` (guardada por la versión anterior) usa el 30 % exacto de antes.
- Supertop sin cambios. Si se cierra una partida normal sin dar la línea, la línea se suma al bingo (sin cambios).
- Textos nuevos exactos (los tests los buscan):
  - botones `Renombrar`, `Borrar`, `Ocultar`, `Mostrar`, `Guardar`, `Marcar pagado`, `✓ Pagado`;
  - campo `Línea (%)`;
  - frases de tarjeta `Le tienen que pagar`, `Tiene que pagar`, `Está en paz`;
  - líneas de pago `Paga a <Nombre>` y `Recibe de <Nombre>`;
  - sección `Ocultos`.
- Clave de un pago para las marcas: `transferKey({from,to,cents}) === \`${from}>${to}:${cents}\``.
- `sw.js`: `CACHE = 'bingo-v2'` y lista `FILES` completa (la prueba `sw.test.js` lo comprueba).

## Review Focus

1. **Datos guardados por la versión anterior** (sin `lineBp`, `hidden` ni `paid`): cargan e importan, y los saldos del historial no cambian (test en Task 3).
2. **Ocultar a alguien que está jugando la partida en curso**: no se le quita de esa partida ni de los presentes; deja de salir en las siguientes (test en Task 3).
3. **Renombrar a un nombre que ya existe** (sin distinguir mayúsculas) se rechaza. Renombrar al mismo nombre cambiando mayúsculas se permite (test en Task 3).
4. **Las marcas de pagado sobreviven a recargar** la página y a exportar e importar (test e2e en Task 5).
5. **Porcentaje de línea en los extremos** (0 % y 100 %) y bote de 0,50 €: las cuentas cuadran y no hay premios negativos (test en Task 1).

---

### Task 1: Reparto de la línea con redondeo a 0,50 €

**Files:**
- Modify: `src/accounting.js`
- Test: `tests/unit/accounting.test.js`

**Interfaces:**
- Produces:
  - `DEFAULT_LINE_BP = 2667`;
  - `lineCents(potCents: number, lineBp: number): number`;
  - `gamePrizes(game)`, que ahora usa `game.lineBp` si existe.

- [ ] **Step 1: Write the failing tests:**
  - `lineCents(pot, 2667)` para los botes `50, 500, 600, 750, 1000, 1500` → `0, 150, 150, 200, 250, 400`.
  - `lineCents(750, 0) === 0` y `lineCents(750, 10000) === 750`.
  - Empate hacia arriba: `lineCents(100, 2500) === 50` (0,25 € → 0,50 €).
  - `gamePrizes` normal con `lineBp: 2667`, `priceCents: 50` y 15 cartones → `line` = `r(200)`, `bingo` = `r(550)`.
  - `gamePrizes` normal **sin** `lineBp` y 7 cartones a 50 → sigue siendo `r(105)` / `r(245)`.
  - Normal cerrada sin línea con `lineBp: 2667` y bote 750 → `bingo` = `r(750)`.
  - **(Review Focus 5)** Para los botes 50..3000 en pasos de 50 y `lineBp ∈ {0, 2667, 10000}`: `line + bingo === bote`, `line ≥ 0` y `bingo ≥ 0`.
- [ ] **Step 2:** `npm test` → FAIL (`lineCents` no existe).
- [ ] **Step 3:** Implementar `lineCents` con enteros, `num = pot × lineBp` y `den = 500000`, de forma que el resultado sea `50 × floor((2·num + den) / (2·den))`. Usarlo en `gamePrizes` cuando `typeof game.lineBp === 'number'`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: línea al porcentaje de la noche redondeada a 0,50 €`.

### Task 2: Mínimo exacto de pagos

**Files:**
- Modify: `src/settlement.js`
- Test: `tests/unit/settlement.test.js`

**Interfaces:**
- Produces:
  - `settle(centsById)`, con la misma firma, que ahora devuelve el mínimo de pagos;
  - `transferKey(t: {from,to,cents}): string`.
- Algoritmo:
  - `ids` = jugadores con saldo ≠ 0, en orden de claves. Si hay más de 20, se usa el voraz actual (renombrado a `settleGreedy`, interno).
  - `sum[mask]` = suma de los saldos del subconjunto.
  - `best[mask]` = máximo de grupos que cuadran a cero en los que se puede partir `mask`: `best[mask] = max_i best[mask sin i] + (sum[mask] === 0 ? 1 : 0)`.
  - Reconstruir los grupos: recorrer `mask` completo; cuando `sum[sub] === 0` cierra un grupo, se aplica `settleGreedy` a ese grupo y se concatenan los pagos.

- [ ] **Step 1: Write the failing tests:**
  - Primera noche real:

    ```
    { cristobal:780, pablo:290, vanesa:290, natalia:10, josefa:10, alan:10, juancarlos:10,
      david:-200, cristina:-200, carlos:-200, olga:-200, martina:-200, pol:-200, carla:-200 }
    ```

    → 12 pagos que dejan a todos a 0 y con importes > 0.
  - Los tests actuales de `settle` siguen pasando (2 pagos y 3 pagos).
  - Con 22 jugadores (11 a +100 y 11 a −100) devuelve pagos que cuadran y termina en menos de 1 s.
  - `transferKey({from:'a',to:'b',cents:250}) === 'a>b:250'`.
- [ ] **Step 2:** `npm test` → FAIL (13 ≠ 12).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: liquidación con el mínimo exacto de pagos`.

### Task 3: Modelo y guardado: porcentaje de línea, jugadores y pagos marcados

**Files:**
- Modify: `src/model.js`, `src/storage.js`
- Test: `tests/unit/model.test.js`, `tests/unit/storage.test.js`

**Interfaces:**
- Consumes: `DEFAULT_LINE_BP` (Task 1), `transferKey` (Task 2).
- Produces (funciones puras, con errores en español):
  - `openNight(state)`: la noche nueva recibe `lineBp` = el de la última noche que lo tenga, o `DEFAULT_LINE_BP`.
  - `setNightSettings(state, { basePriceCents, supertopMultiplier, lineBp })`:
    - `lineBp` es opcional y, si viene, debe ser un entero de 0 a 10000 (`'El porcentaje de línea debe estar entre 0 y 100'`).
  - `startGame`: guarda `game.lineBp = night.lineBp ?? DEFAULT_LINE_BP` en las partidas normales.
  - `renamePlayer(state, id, name)`: mismas reglas que `addPlayer`, pero ignora al propio jugador al comprobar repetidos.
  - `playerHasPlayed(state, id): boolean`: `true` si aparece en `cards` de alguna partida de alguna noche.
  - `deletePlayer(state, id)`:
    - si ha jugado, lanza `'Este jugador ya ha jugado: ocúltalo en vez de borrarlo'`;
    - si no, lo quita de `players` y de los `presentIds` de la noche abierta.
  - `setPlayerHidden(state, id, hidden: boolean)`:
    - marca `hidden` (o borra el campo si es `false`);
    - al ocultar, lo quita de los `presentIds` de la noche abierta, salvo que tenga cartones en la partida `en_juego`.
  - `setTransferPaid(state, nightId, key, paid: boolean)`: añade o quita `key` en `night.paid`.
- `storage.js`: el validador acepta los campos opcionales con su tipo:
  - `hidden` booleano;
  - `lineBp` entero de 0 a 10000 en la noche y en la partida;
  - `paid` array de strings.

  Rechaza tipos incorrectos con el mensaje de siempre.

- [ ] **Step 1: Write the failing tests** (`model.test.js`):
  - `openNight` → `lineBp === 2667`. Tras `setNightSettings(...lineBp: 3000)` y `finishNight`, la siguiente `openNight` → `3000`.
  - `startGame` normal → `game.lineBp === 2667`.
  - `setNightSettings` con `lineBp: 10001` o `-1` lanza error.
  - `renamePlayer(s, idA, 'Beto')` cuando existe "beto" → lanza `/Ya existe/`. `renamePlayer(s, idA, 'ANA')` sobre "Ana" → permitido.
  - `deletePlayer` de un jugador sin partidas → desaparece de `players` y de `presentIds`. De uno con partidas → lanza `/ocúltalo/`.
  - **(Review Focus 2)** Con partida en juego en la que A tiene cartones y B no: `setPlayerHidden(s, A, true)` deja a A en `presentIds` y en `cards`; `setPlayerHidden(s, B, true)` quita a B de `presentIds`. `setPlayerHidden(s, B, false)` → B sin `hidden`.
  - `setTransferPaid(s, nightId, 'a>b:250', true)` y luego `false` → `paid` igual a `['a>b:250']` y después `[]`.
- [ ] **Step 2: Write the failing tests** (`storage.test.js`):
  - **(Review Focus 1)** Un estado al estilo de la versión anterior (el `sampleState` actual sin campos nuevos, con `lineBp` borrado de noches y partidas) carga e importa, y `nightBalances` de su noche da los mismos valores que antes de guardar.
  - Un estado con `hidden`, `lineBp` y `paid` válidos hace ida y vuelta con `exportState`/`importState`.
  - `importState` rechaza `hidden: "sí"`, `lineBp: 20000` y `paid: [1]`.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implementar.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: porcentaje de línea por noche, gestión de jugadores y pagos marcados`.

### Task 4: Pantallas de jugadores y de preparar partida

**Files:**
- Modify: `src/ui/players.js`, `src/ui/setup.js`, `styles.css`, y los tests existentes cuyas cifras cambian (`tests/e2e/setup.test.js`)
- Test: `tests/e2e/players.test.js` (nuevo), `tests/e2e/setup.test.js`

**Interfaces:**
- Consumes: `renamePlayer`, `deletePlayer`, `setPlayerHidden`, `playerHasPlayed`, `setNightSettings` con `lineBp` (Task 3), `gamePrizes` (Task 1).
- Comportamiento:
  - **Jugadores**:
    - cada fila visible tiene `Renombrar`, que abre un campo con `Guardar` y `Cancelar` en la propia fila;
    - y además `Borrar` (con `confirm`) si el jugador no ha jugado, o `Ocultar` si ya ha jugado;
    - los ocultos van en una sección `Ocultos` con `Mostrar`;
    - cada fila es un `li` con `data-player="<nombre>"`.
  - **Preparar partida**:
    - los jugadores ocultos no aparecen;
    - nuevo campo `Línea (%)` (number, step 0.01, de 0 a 100), visible solo en las partidas normales y con valor inicial `night.lineBp / 100`;
    - el resumen calcula la línea con `lineCents`;
    - `Empezar` guarda `lineBp = Math.round(valor × 100)` junto con el precio y el multiplicador.

- [ ] **Step 1: Update/write e2e tests:**
  - `setup.test.js`: con 7 cartones a 0,50 € el resumen muestra `Bote: 3,50 €` y `Línea 1,00 € · Bingo 2,50 €`. Con 15 cartones a 0,50 € (5 jugadores × 3) → `Línea 2,00 € · Bingo 5,50 €`. Si se cambia `Línea (%)` a `50` con 7 cartones → `Línea 2,00 € · Bingo 1,50 €` (1,75 € se redondea hacia arriba a 2,00 €).
  - `players.test.js`:
    - renombrar "Ana" a "Anabel" → la fila muestra "Anabel";
    - renombrar a "luis" cuando existe "Luis" → aviso `Ya existe un jugador con ese nombre`;
    - borrar a un jugador que nunca ha jugado → desaparece;
    - tras jugar una partida con Ana, su fila tiene `Ocultar` y no `Borrar`. `Ocultar` → aparece en `Ocultos` y no en *Preparar partida* de la siguiente partida. `Mostrar` → vuelve.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` y `npm run test:e2e` → PASS (si los tests de `drum.test.js` y `night.test.js` fallan por las cifras nuevas, se arreglan en las Tasks 5 y 6; anótalo en el ledger y déjalos para entonces).
- [ ] **Step 5:** Commit `feat: renombrar, borrar y ocultar jugadores; porcentaje de línea`.

### Task 5: Tarjetas por jugador en Saldo y Liquidación, con Marcar pagado

**Files:**
- Create: `src/ui/cards.js`
- Modify: `src/ui/summary.js`, `src/ui/balance.js`, `src/ui/settlement.js`, `styles.css`, `tests/e2e/night.test.js`

**Interfaces:**
- Consumes: `nightSummary` (ya existe; sus `transfers` vienen del `settle` de Task 2), `transferKey` (Task 2), `setTransferPaid` (Task 3).
- Produces: `playerCards(summary, { paidKeys: Set<string> | null, onToggle?: (key, paid) => void }): HTMLElement` en `src/ui/cards.js`.
  - Una tarjeta `div.player-card` por fila, con `data-player="<nombre>"`:
    - nombre;
    - saldo con `data-role="net"` (`formatSigned`);
    - frase de rol;
    - borde dorado si cobra y granate si paga.
  - Orden: saldo de mayor a menor.
  - Por cada pago en el que participa: `div.debt` con `data-role="debt"`, que contiene:
    - la flecha `→` (paga) o `←` (recibe);
    - el texto `Paga a <Nombre>` o `Recibe de <Nombre>`;
    - el importe;
    - y, si `paidKeys` no es `null`, el botón `Marcar pagado` o `✓ Pagado`.

    Un pago marcado lleva la clase `done`.
  - Diseño según la opción A del boceto: rejilla `minmax(320px, 1fr)` y las flechas en círculos.
- Comportamiento:
  - **Saldo**: tarjetas sin botón (`paidKeys: null`); la lista de partidas sigue debajo; se quita la tabla.
  - **Liquidación**: tarjetas con botón; `onToggle` llama a `setTransferPaid`. Se mantienen `Compartir` y `Volver`, y la lista `[data-role="transfer"]` se sustituye por las tarjetas.

- [ ] **Step 1: Update `night.test.js`** con las cifras nuevas (tabla de línea de Task 1):
  - En la noche completa, Luis gana la línea con 1,00 € y Ana y Marta reparten 2,50 €. Supertop: 3,00 € para Ana.
  - Netos: Ana **+1,75 €**, Luis **-1,00 €**, Marta **-0,75 €**.
  - Tras `Finalizar`, en la tarjeta de Ana: dos líneas `Recibe de Luis` 1,00 € y `Recibe de Marta` 0,75 €. En la de Luis: `Paga a Ana` 1,00 €.
  - **(Review Focus 4)** `Marcar pagado` en la línea de Luis dentro de la tarjeta de Ana → esa línea y la de la tarjeta de Luis quedan con `✓ Pagado`. Tras `page.reload()` siguen así. Exportar, borrar el `localStorage`, importar e ir al historial → sigue `✓ Pagado`.
  - El test de "partida a medias" comprueba `Nadie debe nada.` o que ninguna tarjeta tenga líneas de pago.
  - En `Saldo` no hay botones `Marcar pagado`.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` y `npm run test:e2e` → PASS (salvo las cifras de `drum.test.js`, que son de la Task 6).
- [ ] **Step 5:** Commit `feat: tarjetas por jugador con pagos marcables`.

### Task 6: Automático que se reanuda, cifras del bombo y actualización del service worker

**Files:**
- Modify: `src/ui/drum.js`, `sw.js`, `tests/e2e/drum.test.js`, `README.md`

**Interfaces:**
- Consumes: `gamePrizes` (Task 1).
- Comportamiento:
  - Al abrir un canto se guarda `resumeAuto = auto.timer !== null` y se para.
  - `Cancelar`, o `Confirmar` de la línea con éxito → si `resumeAuto`, `startAuto(store)`.
  - Confirmar el bingo → no se reanuda.
  - `sw.js`:
    - `CACHE = 'bingo-v2'`;
    - añadir `src/ui/cards.js` a `FILES`.
  - README: mencionar el porcentaje de línea y el redondeo.

- [ ] **Step 1: Update/write e2e tests en `drum.test.js`:**
  - "cambiar cartones antes de la primera bola": la cabecera esperada pasa a `Línea 1,00 € · Bingo 2,00 €` (bote 3,00 €).
  - Nuevo: automático en marcha (con `page.clock`) → `¡Bingo!` → `Cancelar` → avanzar 10 s → han salido 2 bolas más.
  - Nuevo: automático en marcha → `¡Línea!` → marcar Ana → `Confirmar` → avanzar 5 s → sale 1 bola más.
  - Nuevo: automático en marcha → `¡Bingo!` → confirmar → la partida termina y en *Preparar partida* el automático no está activo.
  - `node --test tests/unit/sw.test.js` en verde con `cards.js`.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` y `npm run test:e2e` → todo PASS.
- [ ] **Step 5:** Commit `feat: el automático se reanuda tras una falsa alarma; caché v2`.
