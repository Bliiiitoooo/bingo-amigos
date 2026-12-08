# Bingo entre amigos: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web instalable (PWA) que hace de bombo de bingo de 90 bolas en un solo dispositivo y lleva la contabilidad de cada noche para liquidarla al final con el mínimo de pagos.

**Architecture:** HTML + JavaScript (módulos ES) sin framework ni paso de compilación. La lógica (dinero exacto con fracciones, contabilidad, liquidación, bombo, transiciones de estado) son módulos puros probados con `node:test`. La interfaz son pantallas que pintan desde un único estado guardado en `localStorage` tras cada cambio. Rutas por hash.

**Tech Stack:** JavaScript ES2022, `node:test` (Node 22) para la lógica, Playwright (ya instalado globalmente, se carga con `createRequire`) para las pruebas de extremo a extremo, Web Speech API para la voz y service worker escrito a mano. Cero dependencias en `package.json`.

**Spec:** `docs/specs/2026-12-08-bingo-amigos-design.md`

## Global Constraints

- Raíz del proyecto: `/home/user/bingo-amigos`. Todas las rutas son relativas a ella.
- Sin dependencias npm. `package.json` con `"type": "module"` y scripts `"test": "node --test tests/unit/"`, `"test:e2e": "node --test --test-concurrency=1 tests/e2e/"` y `"serve": "node scripts/serve.js"`.
- Interfaz en español. Textos exactos de los botones (los tests los buscan por texto): `Nueva noche`, `Retomar noche`, `Historial`, `Jugadores`, `Copia de seguridad`, `Añadir jugador`, `Empezar`, `Sacar bola`, `Auto`, `Deshacer`, `¡Línea!`, `¡Bingo!`, `Confirmar`, `Cancelar`, `Saldo`, `Pausar`, `Finalizar`, `Anular partida`, `Compartir`, `Exportar copia`, `Importar copia`, `Volver`.
- 90 bolas (1–90), sin repetición.
- Dinero en el estado guardado: siempre enteros en **céntimos**. Los importes derivados son fracciones exactas (`src/money.js`) y solo se redondean en `roundToCents` (Task 3).
- Reparto: normal **30 % línea / 70 % bingo**; supertop **0 % línea / 100 % bingo**; precio supertop = precio base × multiplicador.
- Valores por defecto: precio base `100` céntimos, en pasos de `50`; multiplicador supertop `2` (entero ≥ 1); auto cada `5` s (de 3 a 15); cartones por jugador y partida `0..3`.
- Formato de importes: `formatEuros(105) === "1,05 €"`, `formatEuros(-200) === "-2,00 €"`, `formatSigned(450) === "+4,50 €"`. Siempre con espacio normal antes de `€`.
- Clave de `localStorage`: `"bingo-amigos/v1"`. `state.version === 1`.
- Solo puede haber una noche abierta (`en_curso` o `pausada`) a la vez.
- Commits con el pie de atribución que indique la sesión.

## Review Focus

1. **Bingo en partida normal sin haber dado la línea**: el premio de la línea no puede perderse. Se suma al bingo y se reparte entre los ganadores del bingo (test en Task 2).
2. **Recargar o cerrar el navegador a mitad de partida**: al volver, la app ofrece retomar la noche y el bombo muestra las mismas bolas (test e2e en Task 8).
3. **Importar un archivo corrupto o de otra app**: se rechaza con un mensaje y los datos actuales no cambian (test en Task 6 y e2e en Task 9).
4. **Jugador añadido a mitad de noche**: aparece en saldos y liquidación solo con lo de las partidas que jugó (test en Task 2).
5. **Dispositivo sin voz o sin voz en español**: el bombo funciona en silencio, sin errores (test e2e en Task 8 con `speechSynthesis` eliminado).

---

### Task 1: Proyecto y dinero exacto

**Files:**
- Create: `package.json`, `.gitignore` (`node_modules/`, `test-results/`), `src/money.js`
- Test: `tests/unit/money.test.js`

**Interfaces:**
- Produces: `Rational = { n: number, d: number }` (enteros, `d > 0`, simplificado por mcd, el cero es `{n:0,d:1}`); `r(n, d = 1): Rational`, `add(a, b)`, `sub(a, b)`, `mul(a, b)`, `div(a, b)` (lanza `Error` si `b` es cero), `neg(a)`, `eq(a, b): boolean`, `ZERO`.

- [ ] **Step 1:** `git init` en la raíz y crear `package.json` y `.gitignore` según Global Constraints.
- [ ] **Step 2: Write the failing tests** en `tests/unit/money.test.js`:
  - `r(245, 2)` → `{n:245,d:2}`; `r(10, 4)` → `{n:5,d:2}`; `r(3, -6)` → `{n:-1,d:2}`.
  - `add(r(1,3), r(1,6))` → `{n:1,d:2}`; `sub(r(1,2), r(1,2))` → `ZERO`.
  - `mul(r(350), r(30,100))` → `{n:105,d:1}`; `div(r(245), r(2))` → `{n:245,d:2}`.
  - `div(r(1), ZERO)` lanza error.
- [ ] **Step 3:** Ejecutar `npm test`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 4:** Implementar `src/money.js`.
- [ ] **Step 5:** Ejecutar `npm test`. Esperado: PASS.
- [ ] **Step 6:** Commit `feat: proyecto base y aritmética exacta de dinero`.

### Task 2: Contabilidad de partidas y noches

**Files:**
- Create: `src/accounting.js`
- Test: `tests/unit/accounting.test.js`

**Interfaces:**
- Consumes: `money.js`.
- Uses these shapes (defined in full in Task 5; for these tests, build the objects by hand):
  `Game = { id, type: 'normal'|'supertop', priceCents, cards: {[playerId]: 0..3}, drawn: number[], lineWinners: string[]|null, lineAtBall: number|null, bingoWinners: string[]|null, status: 'en_juego'|'cerrada'|'anulada' }`,
  `Night = { id, games: Game[], ... }`.
- Produces:
  - `gamePotCents(game): number` = suma de cartones × `priceCents`.
  - `gamePrizes(game): { line: Rational, bingo: Rational }`. Si es normal: línea = bote × 30/100 y bingo = bote × 70/100. Si es supertop: línea `ZERO` y bingo = bote. Si la partida está cerrada y `lineWinners === null` en una normal, `bingo` incluye también la línea.
  - `gameDeltas(game): {[playerId]: { paid: Rational, won: Rational }}`, solo para jugadores con cartones > 0. Cada ganador recibe premio ÷ número de ganadores (y acumula si gana línea y bingo).
  - `nightBalances(night): {[playerId]: { paid, won, net }}`. Suma solo las partidas `cerrada`, ignora `anulada` y `en_juego`. `net = won − paid`.

- [ ] **Step 1: Write the failing tests:**
  - 7 cartones a 50 → `gamePotCents === 350`, `line` = `r(105)`, `bingo` = `r(245)`.
  - Dos ganadores del bingo en esa partida → cada uno `won` = `r(245,2)` (1,225 €).
  - Supertop con `priceCents: 200` y 3 cartones → `line` = `ZERO`, `bingo` = `r(600)`.
  - **(Review Focus 1)** Normal, cerrada, `lineWinners: null`, bote 1000 → el único ganador del bingo gana `r(1000)`.
  - Mismo jugador gana línea y bingo → `won` = bote completo.
  - **(Review Focus 4)** Noche con partida 1 (A y B) y partida 2 (A, B y C): C solo tiene `paid`/`won` de la partida 2, y la suma de todos los `net` es `ZERO`.
  - Una partida `anulada` y otra `en_juego` no cambian `nightBalances`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar `src/accounting.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: contabilidad de partidas y saldos de la noche`.

### Task 3: Liquidación y formato

**Files:**
- Create: `src/settlement.js`, `src/format.js`
- Test: `tests/unit/settlement.test.js`, `tests/unit/format.test.js`

**Interfaces:**
- Consumes: `money.js`, `nightBalances` (Task 2).
- Produces:
  - `roundToCents(netById: {[id]: Rational}): {[id]: number}`. Entrada con suma cero → salida entera con suma exactamente cero. Método del mayor resto: se hace `floor` de todos y se reparte el déficit +1 céntimo a los de mayor parte fraccionaria. Los empates de parte fraccionaria se deshacen a favor del mayor valor exacto (así el céntimo va al que cobra) y, si persiste el empate, por orden de las claves.
  - `settle(centsById: {[id]: number}): Array<{ from: string, to: string, cents: number }>`. Algoritmo voraz: el que más debe paga al que más tiene que recibir por `min(deuda, crédito)` y se repite. Ignora saldos cero.
  - `formatEuros(cents: number): string`, `formatSigned(cents: number): string` (con los formatos de Global Constraints).
  - `shareText({ date: Date, rows: Array<{ name, cents }>, transfers: Array<{ fromName, toName, cents }> }): string`.

- [ ] **Step 1: Write the failing tests:**
  - `roundToCents({a: r(245,2), b: r(245,2), c: r(-245)})` → `{a:123, b:122, c:-245}`.
  - `roundToCents({a: r(1,3), b: r(1,3), c: r(-2,3)})` → suma 0 y cada valor a menos de 1 céntimo del exacto.
  - `settle({ana:450, luis:-200, marta:-250})` → contiene exactamente `{from:'marta',to:'ana',cents:250}` y `{from:'luis',to:'ana',cents:200}`.
  - `settle` con 4 jugadores `{a:500,b:-100,c:-300,d:-100}` → 3 pagos que cuadran cada saldo.
  - `settle({a:0,b:0})` → `[]`.
  - `formatEuros(105) === "1,05 €"`, `formatEuros(-200) === "-2,00 €"`, `formatEuros(0) === "0,00 €"`, `formatSigned(450) === "+4,50 €"`, `formatSigned(-250) === "-2,50 €"`.
  - `shareText` con fecha 2026-12-08 y los datos del ejemplo devuelve exactamente:
    ```
    Bingo · 08/12/2026
    Saldos:
    Ana +4,50 €
    Luis -2,00 €
    Marta -2,50 €
    Pagos:
    Marta paga 2,50 € a Ana
    Luis paga 2,00 € a Ana
    ```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar los dos módulos.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: liquidación con mínimo de pagos y formato de importes`.

### Task 4: Bombo

**Files:**
- Create: `src/drum.js`
- Test: `tests/unit/drum.test.js`

**Interfaces:**
- Produces: `BALLS = 90`; `drawBall(drawn: number[], random = secureRandom): number | null`. Devuelve una bola al azar entre las que quedan, o `null` si ya han salido las 90. `secureRandom(): number` en `[0,1)` usando `crypto.getRandomValues`.

- [ ] **Step 1: Write the failing tests:**
  - `drawBall([], () => 0) === 1`; `drawBall([], () => 0.9999) === 90`.
  - Con `drawn` = 1..89 → `90`.
  - 90 extracciones con `secureRandom` dan los números 1..90 sin repetir, y la 91.ª devuelve `null`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar `src/drum.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: bombo de 90 bolas`.

### Task 5: Modelo de estado (jugadores, noches, partidas)

**Files:**
- Create: `src/model.js`
- Test: `tests/unit/model.test.js`

**Interfaces:**
- Consumes: `drawBall` (Task 4), forma de `Game` (Task 2).
- Produces (todas son funciones puras que devuelven un **estado nuevo**, sin mutar el de entrada, y lanzan `Error` con un mensaje en español cuando la operación no es válida):
  - `AppState = { version: 1, players: Array<{id, name}>, nights: Night[] }`.
  - `Night = { id, createdAt: ISOString, finishedAt: ISOString|null, status: 'en_curso'|'pausada'|'finalizada', basePriceCents, supertopMultiplier, presentIds: string[], games: Game[] }`.
  - `emptyState()`, `newId(): string` (`crypto.randomUUID()`).
  - `addPlayer(state, name) → { state, id }`. Recorta espacios; rechaza vacío y nombres repetidos sin distinguir mayúsculas.
  - `openNight(state) → { state, nightId }`. Lanza error si ya hay una abierta. Valores por defecto: 100 y 2.
  - `getOpenNight(state): Night | null`, `currentGame(night): Game | null` (la `en_juego`).
  - `setNightSettings(state, { basePriceCents, supertopMultiplier })`: precio entero > 0 y múltiplo de 50; multiplicador entero ≥ 1.
  - `setPresent(state, ids)` sobre la noche abierta.
  - `defaultCards(night): {[id]: number}`. Para los presentes: lo de la última partida `cerrada`, o 1 si no hay ninguna o el jugador no estaba en ella.
  - `startGame(state, { type, cards })`. Requiere que no haya partida `en_juego`, cartones enteros de 0 a 3 y al menos 1 en total. Fija `priceCents` según el tipo.
  - `drawInGame(state, random?)`. Añade una bola a la partida en juego. Si `drawBall` devuelve `null`, no hace nada.
  - `undoLastBall(state)`. Quita la última bola. Lanza error si no hay bolas o si `lineAtBall === drawn.length` (no se puede deshacer la bola que dio la línea).
  - `awardLine(state, winnerIds)`. Solo en normal, una vez, con al menos una bola. Los ganadores deben tener cartones > 0 y no puede haber lista vacía. Guarda `lineWinners` y `lineAtBall = drawn.length`.
  - `awardBingo(state, winnerIds)`. Mismas validaciones; guarda `bingoWinners` y pasa a `status: 'cerrada'`.
  - `annulGame(state, gameId)` → `status: 'anulada'`.
  - `pauseNight(state)`, `resumeNight(state)`.
  - `finishNight(state)`. Lanza error si hay una partida `en_juego`; si no, pasa a `finalizada` con `finishedAt`.

- [ ] **Step 1: Write the failing tests**, una por comportamiento de la lista anterior, incluidas las de error: segunda noche abierta, precio 75, 4 cartones, 0 cartones en total, línea en supertop, segunda línea, ganador sin cartones, deshacer tras la línea y finalizar con partida en juego. Además:
  - Un recorrido completo: añadir A y B, abrir noche, `setPresent`, empezar normal con `{A:2, B:1}` a 100, sacar 3 bolas, línea A, bingo B → la noche tiene 1 partida cerrada con `priceCents 100`.
  - Supertop con precio base 150 y multiplicador 2 → `priceCents 300`.
  - `defaultCards` tras esa partida → `{A:2, B:1}`; un jugador C nuevo presente → 1.
  - El estado de entrada no se modifica (compararlo con un `structuredClone` previo).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar `src/model.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: modelo de noches y partidas`.

### Task 6: Guardado, exportar e importar

**Files:**
- Create: `src/storage.js`
- Test: `tests/unit/storage.test.js`

**Interfaces:**
- Consumes: `emptyState` (Task 5).
- Produces: `STORAGE_KEY = "bingo-amigos/v1"`; `loadState(storage = globalThis.localStorage): AppState` (si no hay nada o es ilegible, `emptyState()`); `saveState(state, storage = globalThis.localStorage)`; `exportState(state): string` (JSON con sangría de 2); `importState(text): AppState`, que lanza `Error("El archivo no es una copia válida de Bingo entre amigos")` si no es JSON, si `version !== 1` o si `players` o `nights` no son arrays, o si algún jugador no tiene `id` y `name` de tipo string.

- [ ] **Step 1: Write the failing tests** con un objeto `storage` falso (`getItem`/`setItem` sobre un `Map`):
  - Ida y vuelta `saveState` → `loadState` con el estado del recorrido de Task 5.
  - `loadState` con `"{basura"` guardado → `emptyState()`.
  - `importState(exportState(s))` es igual en profundidad a `s`.
  - **(Review Focus 3)** `importState` lanza el mensaje exacto con `"hola"`, `'{"version":2,"players":[],"nights":[]}'` y `'{"version":1,"players":[{"id":1}],"nights":[]}'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar `src/storage.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: guardado local y copia de seguridad`.

### Task 7: Interfaz base: inicio, jugadores y preparar partida

**Files:**
- Create: `index.html`, `styles.css`, `src/app.js`, `src/ui/dom.js`, `src/ui/home.js`, `src/ui/players.js`, `src/ui/setup.js`, `scripts/serve.js`
- Test: `tests/e2e/helpers.js`, `tests/e2e/setup.test.js`

**Interfaces:**
- Consumes: Tasks 2, 3, 5 y 6.
- Produces:
  - `scripts/serve.js`: servidor estático con `node:http` sobre la raíz del proyecto y los tipos MIME de `.html`, `.js`, `.css`, `.json`, `.webmanifest`, `.png` y `.svg`. Puerto `process.env.PORT || 5173`. Exporta `startServer(port): Promise<{ url, close }>` y arranca solo si se ejecuta directamente.
  - `src/app.js`: `store = { get(): AppState, update(fn: (s) => AppState) }`. `update` guarda con `saveState` y vuelve a pintar; si `fn` lanza, muestra el mensaje en un aviso (`role="alert"`) sin cambiar el estado. Router por hash: `#/` inicio, `#/jugadores`, `#/preparar`, `#/bombo`, `#/saldo`, `#/liquidacion/<nightId>`, `#/historial`, `#/copia`.
  - Cada pantalla: `export function render(root: HTMLElement, store, go: (hash) => void)`.
  - `src/ui/dom.js`: `h(tag, attrs, ...children)`, una ayuda mínima para crear elementos.
  - `tests/e2e/helpers.js`: `withApp(async ({ page, url }) => …)`, que arranca el servidor en un puerto libre y Chromium mediante `createRequire(import.meta.url)('playwright')`, y lo cierra todo al terminar.
- Comportamiento:
  - **Inicio**: `Nueva noche` (desactivado si hay una abierta), `Retomar noche` (solo si hay una abierta; lleva a `#/bombo` si hay partida en juego o a `#/preparar` si no), `Historial`, `Jugadores` y `Copia de seguridad`.
  - **Jugadores**: lista, campo de nombre y `Añadir jugador`.
  - **Preparar partida** (`#/preparar`, requiere una noche abierta):
    - casillas de presentes;
    - `Añadir jugador` en línea, que lo añade y lo marca presente;
    - precio base en euros (`step 0.50`) y multiplicador;
    - tipo normal o supertop;
    - por cada presente, botones `0`, `1`, `2` y `3` con el valor de `defaultCards` preseleccionado;
    - resumen en vivo: `Cartón: X`, `Bote: X` y `Línea X · Bingo X`, o solo `Bingo X` en supertop;
    - `Empezar` → `#/bombo`. Enlaces a `Saldo`, `Pausar` y `Finalizar`.
  - Estilo: botones grandes (alto mínimo 48 px), contraste alto, diseño adaptable de móvil vertical a tele horizontal.

- [ ] **Step 1: Write the failing e2e test** `setup.test.js`: abrir la app, `Jugadores` → añadir "Ana", "Luis" y "Marta" → `Volver` → `Nueva noche` → marcar los tres → precio 0,50 → Ana 3, Luis 2, Marta 2 → el resumen muestra `Bote: 3,50 €` y `Línea 1,05 € · Bingo 2,45 €` → elegir supertop con multiplicador 2 → `Cartón: 1,00 €`, `Bote: 7,00 €`, `Bingo 7,00 €`, sin texto de línea.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar los archivos de la lista.
- [ ] **Step 4:** `npm run test:e2e` y `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: pantallas de inicio, jugadores y preparar partida`.

### Task 8: Pantalla del bombo

**Files:**
- Create: `src/ui/drum.js`, `src/speech.js`
- Modify: `styles.css`
- Test: `tests/e2e/drum.test.js`

**Interfaces:**
- Consumes: `drawInGame`, `undoLastBall`, `awardLine`, `awardBingo`, `pauseNight` (Task 5), `gamePrizes` (Task 2).
- Produces:
  - `speak(n: number): void` en `src/speech.js`. Si no existe `window.speechSynthesis`, no hace nada. Usa la primera voz cuyo `lang` empiece por `es`; si no hay ninguna, no habla. Cancela lo que esté sonando antes de hablar. Hay un interruptor de sonido guardado en `localStorage["bingo-amigos/mute"]`.
- Comportamiento (`#/bombo`):
  - bola actual en grande (`data-role="current-ball"`);
  - últimas 5, de la más reciente a la más antigua (`data-role="recent"`);
  - tablero 1–90 en el que cada celda tiene `data-ball="n"` y la clase `drawn` si ya ha salido;
  - contador `Bolas: X/90`;
  - premios de la partida a la vista.
  - Botones:
    - `Sacar bola`;
    - `Auto` alterna el modo automático con un selector de segundos (3–15, por defecto 5);
    - `Deshacer`;
    - silencio 🔊/🔇;
    - `¡Línea!` (oculto en supertop y tras dar la línea) y `¡Bingo!`;
    - `Saldo` y `Pausar`.
  - `¡Línea!` y `¡Bingo!` paran el modo automático y abren un panel con las casillas de los jugadores que tienen cartones, más `Confirmar` y `Cancelar`. Tras confirmar el bingo, la partida se cierra y la app vuelve a `#/preparar`, con un aviso de los ganadores y sus premios.
  - Al llegar a 90 bolas se desactiva `Sacar bola`.

- [ ] **Step 1: Write the failing e2e tests:**
  - Preparar una partida normal con Ana 1 y Luis 1 a 1,00 €. Pulsar `Sacar bola` 3 veces → `Bolas: 3/90`, 3 celdas con `.drawn` y 3 bolas en `recent`. `Deshacer` → `Bolas: 2/90`.
  - `¡Línea!` → marcar Ana → `Confirmar` → `¡Línea!` deja de verse. `¡Bingo!` → marcar Ana y Luis → `Confirmar` → URL `#/preparar` y el aviso contiene `Ana` y `Luis`.
  - Auto: con `page.clock.install()`, pulsar `Auto` y avanzar 15 s con `page.clock.runFor(15000)` → `Bolas: 3/90`.
  - **(Review Focus 2)** Sacar 4 bolas, `page.reload()` → la ruta sigue siendo `#/bombo` y hay 4 celdas `.drawn`. Ir a `#/` → aparece `Retomar noche` → la pulsa y vuelve al bombo con 4 bolas.
  - **(Review Focus 5)** Con `page.addInitScript(() => { delete window.speechSynthesis })` sacar 2 bolas → sin errores en `page.on('pageerror')` y `Bolas: 2/90`.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar `src/ui/drum.js` y `src/speech.js`.
- [ ] **Step 4:** `npm run test:e2e` → PASS.
- [ ] **Step 5:** Commit `feat: pantalla del bombo con voz y modo automático`.

### Task 9: Saldo, pausar o finalizar, liquidación, historial y copia

**Files:**
- Create: `src/ui/balance.js`, `src/ui/settlement.js`, `src/ui/history.js`, `src/ui/backup.js`
- Test: `tests/e2e/night.test.js`

**Interfaces:**
- Consumes: `nightBalances` (Task 2), `roundToCents`, `settle`, `formatSigned`, `shareText` (Task 3), `annulGame`, `pauseNight`, `finishNight` (Task 5), `exportState` e `importState` (Task 6).
- Comportamiento:
  - **Saldo** (`#/saldo`):
    - por jugador: puesto, ganado y neto (`formatSigned` de `roundToCents`);
    - lista de partidas (número, tipo, bote, ganadores de línea y bingo, estado);
    - `Anular partida` en las cerradas, con `confirm()`.
  - **Pausar**: `pauseNight` y vuelta a `#/`.
  - **Finalizar** (desde preparar o saldo):
    - si hay una partida en juego, pregunta con `confirm("Hay una partida a medias. ¿Anularla y finalizar?")`. Si acepta, la anula y finaliza; si no, no hace nada;
    - después va a `#/liquidacion/<id>`.
  - **Liquidación**:
    - saldos y lista de pagos `"<De> paga <X> a <A>"`;
    - `Compartir` usa `navigator.share({ text })` si existe y, si no, `navigator.clipboard.writeText(text)` con el aviso `Copiado`;
    - `Volver` lleva a `#/`.
  - **Historial**: noches finalizadas, de la más reciente a la más antigua, con su fecha. Cada una abre su liquidación en solo lectura.
  - **Copia de seguridad**:
    - `Exportar copia` descarga `bingo-amigos-AAAA-MM-DD.json`;
    - `Importar copia` usa un `<input type="file">` y pide `confirm("Esto sustituye todos los datos actuales. ¿Continuar?")`;
    - si el archivo no es válido, muestra el mensaje del error y no toca nada.

- [ ] **Step 1: Write the failing e2e test** de una noche completa:
  - Ana, Luis y Marta a 0,50 €, partida normal con Ana 3, Luis 2 y Marta 2. Sacar bolas, línea para Luis y bingo para Ana y Marta.
  - Partida supertop con 1 cartón cada uno (1,00 €) y bingo para Ana.
  - En `Saldo`, comprobar los netos exactos:
    - Ana: pone 1,50 + 1,00 y gana 1,225 + 3,00 → **+1,73 €** (exacto: +1,725);
    - Luis: pone 1,00 + 1,00 y gana 1,05 → **-0,95 €**;
    - Marta: pone 1,00 + 1,00 y gana 1,225 → **-0,78 €** (exacto: -0,775).

    La suma de las cifras mostradas es 0.
  - `Finalizar` → la liquidación muestra pagos que suman 1,73 € hacia Ana.
  - `Historial` muestra 1 noche.
  - `Anular partida`: en una noche nueva, anular una partida cerrada deja los saldos a 0.
  - **(Review Focus 3)** En `Copia de seguridad`, importar un archivo con el texto `hola` → aparece `El archivo no es una copia válida de Bingo entre amigos` y `Historial` sigue mostrando 1 noche. Exportar → el archivo descargado se puede volver a importar.
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar las cuatro pantallas.
- [ ] **Step 4:** `npm run test:e2e` y `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: saldo, liquidación, historial y copia de seguridad`.

### Task 10: Instalable y sin conexión

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `scripts/make-icons.js`, `README.md`
- Modify: `index.html` (enlaces al manifest, `apple-touch-icon` y `theme-color`), `src/app.js` (registrar `sw.js`)
- Test: `tests/e2e/pwa.test.js`

**Interfaces:**
- `manifest.webmanifest`: `name` "Bingo entre amigos", `short_name` "Bingo", `start_url` "./", `display` "standalone", `lang` "es", iconos de 192 y 512.
- `sw.js`: precarga una lista fija de todos los archivos de la app con un nombre de caché versionado (`bingo-v1`). Responde primero desde la caché y borra las cachés antiguas en `activate`.
- `scripts/make-icons.js`: genera los PNG desde `icon.svg` con Playwright (captura a 192 y 512). Se ejecuta una vez y los PNG se suben al repositorio.
- `README.md`: cómo arrancar (`npm run serve`), cómo probar y que se necesita HTTPS para instalarla.

- [ ] **Step 1: Write the failing e2e test:** cargar la app, esperar a `navigator.serviceWorker.ready`, poner `context.setOffline(true)`, recargar → aparece `Nueva noche` o `Retomar noche`. El manifest se descarga con `name` "Bingo entre amigos".
- [ ] **Step 2:** `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implementar los archivos y ejecutar `node scripts/make-icons.js`.
- [ ] **Step 4:** `npm run test:e2e` y `npm test` → todo PASS.
- [ ] **Step 5:** Commit `feat: app instalable y sin conexión`.
