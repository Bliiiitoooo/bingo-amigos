# Bingo entre amigos: documento de diseño

Fecha: 2026-12-08
Estado: pendiente de aprobación

## 1. Intención y por qué

Un grupo de amigos juega al bingo en persona, todos en la misma habitación y con
cartones de papel. Hoy cada partida se paga con efectivo o con Bizums, lo que
satura y es incómodo. La app hace dos cosas:

1. **Bombo digital**: sustituye al bombo físico. Saca y canta las bolas y muestra
   las que han salido para comprobar las jugadas.
2. **Monedero virtual estilo Tricount**: apunta lo que cada uno pone y gana en
   cada partida y, al terminar la noche, calcula los mínimos pagos para quedar en
   paz. El único momento de hacer Bizums es al final.

Éxito: una noche entera de bingo sin tocar dinero ni hacer Bizums hasta el
final, con unas cuentas en las que todos confían.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos**
- Bombo de 90 bolas manejable desde un solo dispositivo que todos ven.
- Contabilidad exacta por partida: cartones, bote, premios y empates.
- Liquidación final con el mínimo número de pagos.
- Poder pausar una noche y retomarla, o finalizarla y liquidar.

**No-objetivos (por ahora)**
- Cartones digitales o comprobación automática de cartones (los cartones son de
  papel).
- Juego a distancia o varios dispositivos sincronizados.
- Cuentas de usuario, servidor o sincronización en la nube.
- Integración con pagos reales (Bizum, banco…).

**Anti-objetivos** (cosas que la harían fracasar aunque funcione)
- Que las cuentas no cuadren: la suma de lo que se paga tiene que ser
  exactamente la suma de lo que se cobra.
- Que el anfitrión tenga que hacer muchos pasos entre partidas y frene el juego.
- Que se pierdan los datos de una noche a medias sin aviso.

## 3. Restricciones

- Un único dispositivo (el del anfitrión: móvil, tablet u ordenador conectado a
  la tele) maneja todo. Los demás jugadores no necesitan la app.
- Sin servidor: los datos viven en el dispositivo.
- Debe funcionar sin conexión una vez cargada.
- Interfaz en español.
- Importes mínimos del cartón: 0,50 € o múltiplos de euro (pero la app no debe
  depender de ello para cuadrar las cuentas, ver §6.4).

## 4. Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
|---|---|---|
| **1. App web instalable (PWA)**, **elegido** | Funciona en Android, iPhone y PC sin tiendas, gratis, sin conexión, voz con el propio navegador | Los datos quedan en ese navegador; se mitiga con exportar/importar copia |
| 2. App nativa (Play Store / App Store) | Sensación de app "de verdad" | Mucho más trabajo, coste de publicación en iOS, no aporta nada necesario |
| 3. Web con cuentas en la nube | Cada amigo ve su saldo, el historial no depende de un dispositivo | Servidor, registro y mantenimiento; contradice "un dispositivo, sin complicaciones" |

**Elegido: 1.** Cubre todo con la menor complejidad y deja la puerta abierta a
la 3 en el futuro. Lo decidió el usuario.

## 5. Conceptos

- **Jugador**: un amigo, con nombre. Hay una lista de jugadores que se reutiliza
  entre noches.
- **Noche (sesión)**: conjunto de partidas con su propia contabilidad. Puede
  estar *en curso*, *pausada* o *finalizada*.
- **Partida**: una ronda del bombo. Tipo *normal* o *supertop*.
- **Saldo**: lo que un jugador ha ganado menos lo que ha puesto en una noche.

## 6. Comportamiento

### 6.1 Configuración de la noche
- Precio base del cartón: editable (por defecto 1,00 €, en pasos de 0,50 €).
  Se puede cambiar entre partidas.
- Multiplicador de la supertop: editable (por defecto ×2).
- Se eligen los jugadores presentes de la lista y se pueden añadir jugadores
  nuevos en cualquier momento, incluso a mitad de noche.

### 6.2 Inicio de una partida
- El anfitrión elige el tipo: **normal** o **supertop**.
- Para cada jugador presente indica cuántos cartones juega: **0, 1, 2 o 3**.
  Por defecto se repite lo de la partida anterior, para que sea un toque.
- Precio del cartón en la partida:
  - normal: precio base;
  - supertop: precio base × multiplicador.
- Bote = número total de cartones × precio del cartón en la partida.
- Reparto:
  - normal: **30 % línea, 70 % bingo**;
  - supertop: **sin línea, 100 % bingo**.
- Los cartones quedan fijados al sacar la primera bola.

### 6.3 El bombo
- 90 bolas, sin repetición.
- Pantalla pensada para verse de lejos (horizontal en tablet o tele; también
  usable en móvil vertical):
  - bola actual en grande;
  - las últimas 5 bolas;
  - tablero del 1 al 90 con las que han salido iluminadas;
  - contador de bolas sacadas.
- Botón "sacar bola" y **modo automático** cada X segundos (ajustable;
  por defecto 5 s), con pausa y reanudación.
- **Voz en español** que canta el número (con la voz del navegador). Se puede
  silenciar. Si el dispositivo no tiene voz en español, funciona sin voz.
- Deshacer la última bola (por si se pulsa por error).

### 6.4 Cantar línea y bingo
- Botón **"¡Línea!"** (solo en partida normal, mientras no se haya dado la
  línea) y botón **"¡Bingo!"**. Al pulsarlos se detiene el modo automático.
- El anfitrión comprueba el cartón en papel con el tablero y elige el ganador o
  los ganadores entre los jugadores que tienen cartones en esa partida.
  - **Empates**: si cantan varios con la misma bola, se seleccionan todos y el
    premio se reparte a partes iguales.
  - Si era un error, se cancela y el juego sigue.
- Tras la línea el juego continúa hasta el bingo. El bingo cierra la partida.
- **Exactitud**: el reparto puede dar fracciones de céntimo (p. ej. 7 cartones a
  0,50 € → línea 1,05 € y bingo 2,45 €; dos ganadores del bingo → 1,225 € cada
  uno). La app guarda los importes **exactos** (sin redondear) durante toda la
  noche y redondea al céntimo **solo** en los pagos finales.

### 6.5 Saldo durante la noche
- Una vista con el saldo actual de cada jugador (puesto, ganado y neto) y la
  lista de partidas jugadas (tipo, bote y ganadores).
- Se puede **anular** una partida cerrada por error: desaparecen tanto lo que se
  puso como lo que se ganó en ella.

### 6.6 Pausar o finalizar
- **Pausar**: guarda la noche tal cual, incluida una partida a medias (bolas
  sacadas y cartones). Al abrir la app se puede retomar.
- **Finalizar**: si hay una partida a medias, avisa y deja elegir entre anularla
  o volver a terminarla. Después cierra la noche y muestra la **liquidación**.
- La app guarda el estado continuamente, así que cerrar el navegador por
  accidente equivale a pausar.

### 6.7 Liquidación
- Calcula el saldo neto de cada jugador en la noche.
- Genera la lista de pagos "X paga N € a Y" con el **mínimo número de
  transferencias** razonable (algoritmo voraz: el que más debe paga al que más
  tiene que recibir, y así sucesivamente).
- Redondeo a céntimos: los pagos son importes en céntimos y su suma cuadra
  exactamente. Si al redondear sobra o falta un céntimo, se ajusta en un solo
  pago para que todo cuadre.
- Se puede compartir el resumen como texto (por ejemplo para pegarlo en el grupo
  de WhatsApp).
- Cada noche se liquida por separado. Las noches finalizadas quedan en un
  historial de solo lectura.

### 6.8 Datos y copia de seguridad
- Todo se guarda en el dispositivo (almacenamiento del navegador).
- **Exportar copia**: descarga un archivo con jugadores, noches e historial.
- **Importar copia**: restaura desde ese archivo, con confirmación porque
  sustituye lo que hay.

## 7. Pantallas (boceto)

```
Inicio
  [Nueva noche]  [Retomar noche pausada]  [Historial]  [Jugadores]  [Copia]

Preparar partida
  Tipo: (•) Normal  ( ) Supertop      Cartón: 1,00 €   Bote: 9,00 €
  Ana   [0][1][2][3]                  Línea 2,70 € · Bingo 6,30 €
  Luis  [0][1][2][3]
  + Añadir jugador                    [Empezar]

Bombo
  ┌──────────┐  Últimas: 12 · 45 · 7 · 88 · 31     Bolas: 23/90
  │    67    │  [ tablero 1–90 con las salidas iluminadas ]
  └──────────┘
  [Sacar bola] [Auto ▶] [Deshacer] [🔊]   [¡Línea!] [¡Bingo!]   [Saldo] [Pausar]

Liquidación
  Ana +4,50 €   Luis −2,00 €   Marta −2,50 €
  Luis paga 2,00 € a Ana
  Marta paga 2,50 € a Ana
  [Compartir] [Terminar]
```

## 8. Lo que decidió el usuario
- Cartones de papel, en persona, con un bombo digital en un solo dispositivo.
- Precio del cartón editable. De 1 a 3 cartones por jugador y partida.
- Partida normal: 30 % línea y 70 % bingo.
- Partida supertop: normalmente el doble de precio, sin línea, 100 % al bingo.
- Nadie se queda parte del bote.
- Los empates se reparten a partes iguales.
- Se puede pausar o finalizar. Se liquida al finalizar.
- Bombo de 90 bolas, bola grande, últimas 5, tablero, sacar bola manual y
  automático, voz en español.
- Enfoque: app web instalable (opción 1).

## 9. Decisiones propias, a revisar
- Importes exactos durante la noche y redondeo solo en los pagos finales.
- Precio por defecto de 1,00 € y multiplicador ×2 para la supertop, ambos
  editables.
- Por defecto se repiten los cartones de la partida anterior.
- Cartones fijados al sacar la primera bola.
- Deshacer la última bola y anular partidas por error.
- Liquidación por noche, no acumulada entre noches. Historial de solo lectura.
- Una sola lista de jugadores (no hay varios grupos).
- Exportar/importar copia como protección ante pérdida de datos.

## 10. Lo que queda a quien lo construya
- Tecnología concreta (framework o JavaScript sin framework), estructura del
  código y estilo visual, respetando que se vea bien de lejos.
- Cómo representar los importes exactos (p. ej. fracciones o unidades
  enteras muy pequeñas), siempre que se cumplan §6.4 y §6.7.
- Dónde alojarla (cualquier alojamiento de webs estáticas con HTTPS, necesario
  para que sea instalable y funcione sin conexión).
- Pruebas automáticas, sobre todo de la contabilidad y la liquidación.
