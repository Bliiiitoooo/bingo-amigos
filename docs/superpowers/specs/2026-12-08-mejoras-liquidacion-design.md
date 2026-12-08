# Mejoras: liquidación por jugador, reparto de la línea, jugadores y automático

Fecha: 2026-12-08
Estado: pendiente de aprobación
Parte de: `docs/specs/2026-12-08-bingo-amigos-design.md`. Lo que no se menciona aquí no cambia.

## Por qué

Tras la primera noche real (15 jugadores) el grupo quiere:
- ver el reparto de deudas **por jugador y de forma visual**, al estilo Tricount, en vez de una lista de pagos y otra de saldos;
- un reparto de la línea igual al que usan en la mesa (2,00 € de línea y 5,50 € de bingo con un bote de 7,50 €);
- poder corregir jugadores (nombres mal escritos, invitados puntuales);
- que el modo automático no les obligue a reactivarlo tras una falsa alarma.

**Éxito:** al finalizar, cada uno encuentra su tarjeta, ve a quién paga o de quién cobra y lo marca como pagado al hacer el Bizum.

## Objetivos y anti-objetivos

**Objetivos**
1. Liquidación con una tarjeta por jugador (opción A del boceto elegida por el usuario).
2. Mínimo número de pagos real.
3. Línea al 26,67 % del bote redondeada a 0,50 €, configurable por noche.
4. Renombrar, borrar u ocultar jugadores.
5. El automático se reanuda tras *Cancelar* o tras confirmar la línea.

**Anti-objetivos**
- Que cambie el resultado de partidas ya jugadas o de noches del historial al actualizar la app.
- Que los datos guardados de la versión actual dejen de cargarse.
- Que borrar un jugador deje cuentas descuadradas.

## Comportamiento

### 1. Tarjetas por jugador (decidido por el usuario: opción A, tal como en el boceto)
- **Liquidación** (`#/liquidacion/<id>`):
  - una tarjeta por jugador con su nombre y su saldo grande (dorado si cobra, granate si paga), y la frase "Le tienen que pagar", "Tiene que pagar" o "Está en paz";
  - borde superior dorado o granate según el caso;
  - orden: primero los que cobran (de más a menos) y luego los que pagan;
  - dentro de cada tarjeta, **una línea por pago**: "→ Paga a **X** 2,00 €" con flecha granate, o "← Recibe de **X** 2,00 €" con flecha dorada;
  - cada línea lleva el botón **Marcar pagado**. Al pulsarlo, el pago se tacha y se atenúa en las tarjetas de los dos jugadores y el botón pasa a "✓ Pagado". Volver a pulsar lo desmarca;
  - las marcas se guardan con la noche, también en las noches del historial;
  - se mantienen *Compartir* (mismo texto que ahora) y *Volver*.
- **Saldo** (`#/saldo`, durante la noche): las mismas tarjetas **sin** el botón de pagado, mostrando los pagos "si acabáramos ahora". Desaparece la tabla *Ha puesto / Ha ganado*. La lista de partidas con *Anular partida* se queda debajo.

### 2. Mínimo de pagos
- Se sustituye el reparto voraz por uno que busca el **mínimo exacto** de pagos: se agrupan los jugadores en el mayor número posible de grupos que cuadran a cero por separado, y dentro de cada grupo se reparte como ahora. Pagos = jugadores con saldo distinto de cero − número de grupos.
- Con los datos de la primera noche (Cristobal +7,80; Pablo y Vanesa +2,90; Natalia, Josefa, Alan y Juan Carlos +0,10; siete jugadores −2,00) salen **12 pagos** (antes 13).
- Si hubiera más de 20 jugadores con saldo, se usa el reparto voraz actual para no bloquear el dispositivo.

### 3. Reparto de la línea (decidido por el usuario: opción 2)
- Partida normal:
  - línea = bote × porcentaje de línea, **redondeado a los 0,50 € más cercanos** (los empates a 0,25 € se redondean hacia arriba);
  - bingo = bote − línea.
  - Con el 26,67 %:

    | Bote | Línea | Bingo |
    |---|---|---|
    | 0,50 € | 0,00 € | 0,50 € |
    | 5,00 € | 1,50 € | 3,50 € |
    | 6,00 € | 1,50 € | 4,50 € |
    | 7,50 € | 2,00 € | 5,50 € |
    | 10,00 € | 2,50 € | 7,50 € |
    | 15,00 € | 4,00 € | 11,00 € |
- Porcentaje por defecto: **26,67 %** (4/15). *Propuesta mía:* se puede cambiar en *Preparar partida* (campo "Línea (%)"), aplica a la noche y se recuerda para la siguiente.
- Cada partida guarda al empezar el porcentaje con el que se jugó. Cambiarlo después no altera partidas ya empezadas. Las partidas guardadas por la versión actual (sin ese dato) siguen calculándose con el 30 % exacto, para que el historial no cambie.
- Supertop: sin cambios (todo al bingo). Bingo sin línea: sin cambios (la línea se suma al bingo).
- El resumen de *Preparar partida*, la cabecera del bombo, el panel de cantar y los avisos muestran las nuevas cifras.

### 4. Jugadores (propuesta mía)
- En *Jugadores*, cada nombre tiene **Renombrar** y **Borrar u Ocultar**:
  - **Renombrar**: mismo control de nombre vacío o repetido que al añadir. El nombre nuevo se ve en todas partes, historial incluido.
  - **Borrar**: solo si el jugador no aparece en ninguna partida de ninguna noche. Pide confirmación.
  - **Ocultar**: si ya ha jugado. Deja de salir en *Preparar partida* y se quita de los presentes de la noche abierta si no está jugando la partida en curso. Sigue en saldos, liquidaciones e historial. En *Jugadores* aparece en una sección "Ocultos" con el botón **Mostrar**.

### 5. Modo automático (propuesta mía)
- Al pulsar *¡Línea!* o *¡Bingo!*, el automático se para (como ahora).
- Si estaba en marcha, se reanuda solo al pulsar *Cancelar* o al confirmar la línea. Al confirmar el bingo no se reanuda, porque la partida termina.

## Restricciones
- Misma pila: JavaScript sin dependencias, pruebas con `node:test` y Playwright, y el resto de restricciones del diseño original.
- **Compatibilidad**: los datos guardados y las copias de seguridad de la versión actual se cargan e importan sin cambios. Los campos nuevos son opcionales (jugador oculto, porcentaje de línea de la noche y de cada partida, pagos marcados) y `version` sigue siendo 1.
- Subir la versión de la caché del service worker para que los móviles instalados reciban la actualización.

## Enfoques considerados
- **Liquidación**:
  - *A. Tarjetas por jugador*: **elegida por el usuario**;
  - *B. Barras de saldo con detalle al tocar*: más compacta, pero el usuario prefirió ver todo sin tocar.
- **Reparto de la línea**:
  - *1. Porcentaje exacto*: cifras raras (1,33 €);
  - *2. Redondeo a 0,50 €*: **elegido por el usuario**, cifras fáciles de cantar.
- **Mínimo de pagos**:
  - *voraz actual*: simple, pero a veces da un pago de más;
  - *búsqueda exacta por grupos*: **elegida**, instantánea con menos de ~20 jugadores, y si hay más se usa la voraz.
- **Jugadores que ya han jugado**:
  - *borrar y reescribir el historial*: descuadra cuentas pasadas;
  - *ocultar*: **elegido**, conserva el historial.

## Lo que queda a quien lo construya
- La forma exacta en que se guardan las marcas de pagado, siempre que sobrevivan a recargas y a exportar/importar.
- El aspecto de los controles nuevos (renombrar, ocultar, porcentaje), siguiendo el estilo actual.
- Las pruebas, que deben cubrir al menos:
  - la tabla de la línea;
  - los 12 pagos de la primera noche;
  - la compatibilidad con datos guardados antiguos;
  - borrar u ocultar jugadores;
  - la reanudación del automático;
  - las marcas de pagado tras recargar.
