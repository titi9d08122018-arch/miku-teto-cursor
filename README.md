# Miku & Teto Cursor `v1.0.0`

Mascota/cursor animado estilo *sticker* para escritorio (macOS y Windows) con **Pipsqueak Hatsune Miku** y **Pipsqueak Kasane Teto**, física de seguimiento suave tipo *Cat Cursor*, 17 animaciones con *squash & stretch* + *cross-fade* 3D, voces reales aleatorias, música temática al dormir y **Studio** con exportador de *Sprite Sheets* en PNG.

---

## Descargas — Versión `v1.0.0`

Puedes descargar la aplicación lista para usar o todos los archivos editables desde la sección de **[Releases (v1.0.0)](https://github.com/titi9d08122018-arch/miku-teto-cursor/releases/tag/v1.0.0)**:

| Opción | Archivo | Qué incluye |
|---|---|---|
| **App lista para macOS (Apple Silicon `arm64`)** | [`Miku-Teto-Cursor-1.0.0-arm64.dmg`](https://github.com/titi9d08122018-arch/miku-teto-cursor/releases/download/v1.0.0/Miku-Teto-Cursor-1.0.0-arm64.dmg) | Instalador `.dmg` listo para arrastrar **Miku & Teto Cursor.app** a **Aplicaciones**. |
| **Versión portable macOS (`.zip`)** | [`Miku-Teto-Cursor-1.0.0-arm64-mac.zip`](https://github.com/titi9d08122018-arch/miku-teto-cursor/releases/download/v1.0.0/Miku-Teto-Cursor-1.0.0-arm64-mac.zip) | Bundle `.app` comprimido listo para descomprimir y abrir sin montar `.dmg`. |
| **Todos los archivos para modificar (`.zip`)** | [`miku-teto-cursor-v1.0.0-source.zip`](https://github.com/titi9d08122018-arch/miku-teto-cursor/releases/download/v1.0.0/miku-teto-cursor-v1.0.0-source.zip) | Código fuente completo (`src/`), atlas PNG de Pipsqueak Miku y Teto, 22 clips de voz/temas, código Swift del monitor nativo e íconos `.icns`/`.png`. |

> **Primera apertura en macOS:** Como la app está firmada localmente (sin certificado de Apple Developer), la primera vez haz **clic derecho → Abrir** sobre la app, o en *Ajustes del Sistema → Privacidad y seguridad* pulsa **Abrir de todos modos**. Si en alguna app el scroll global no responde, agrega **Miku & Teto Cursor** en *Privacidad y seguridad → Accesibilidad* (o *Monitoreo de entrada*).

---

## Características principales

- **Modelos estilo Pipsqueak en alta resolución** ([`src/assets/`](src/assets/)):
  - **Pipsqueak Miku**: piezas reales extraídas del atlas Live2D (cabello, flequillo, coletas, lazos, blusa, falda, brazos con `01`, botas, puerro, micrófono y notas pastel).
  - **Pipsqueak Teto**: atlas pintado a juego con cabello carmesí, taladros espirales, ahoge curvo, chaqueta oscura, baguette y nube de pensamiento con baguette al descansar.
- **Física fluida sin temblores** ([`src/controller.js`](src/controller.js)):
  - Velocidad máxima estándar constante (no se teletransporta al mover el cursor lejos).
  - Zona muerta de cercanía (gira suavemente la cabeza y mirada hacia tu puntero sin vibrar).
  - Histéresis *idle / walk / run*, pasos acoplados a la velocidad, inercia secundaria y *cross-fade* quíntico 3D entre animaciones.
- **Interacciones globales en macOS** ([`src/native/mac-input-monitor.swift`](src/native/mac-input-monitor.swift)):
  - Click izquierdo, click derecho, click central, arrastrar (`drag`), scroll, sacudida suave (baila) y sacudida fuerte (*dizzy*).
  - Progresión automática al esperar: `idle` → `sit` → `fidget` (sueña despierta) → `sleep` (`Zzz`) → `wake`.
- **Voces reales y temas al dormir** ([`src/sounds/`](src/sounds/)):
  - Pool aleatorio de voces originales de Miku y Teto por acción.
  - Al quedarse dormida entra suavemente con *fade-in* su música característica (*PoPiPo* / *Around the World* para Miku; *Tetoris* / *Around the World* para Teto) y se desvanece al despertar.
- **Atajo global:** `Cmd + Shift + M` (macOS) o `Ctrl + Shift + M` (Windows) para alternar entre Miku y Teto en cualquier momento.
- **Studio integrado:** pestaña interactiva `Play`, visor de 17 animaciones en 8 direcciones, modo `Show bones` y exportador de *Sprite Sheets* en PNG.

---

## Estructura de archivos (para modificar el proyecto)

```text
miku-teto-cursor/
├── build/
│   ├── icon.icns                  # Ícono nativo de macOS
│   └── icon.png                   # Ícono base 1024x1024
├── src/
│   ├── assets/
│   │   ├── pipsqueak-miku.png     # Atlas Retina de Pipsqueak Miku
│   │   ├── pipsqueak-miku.json    # Coordenadas de las 35 piezas
│   │   └── pipsqueak-teto.png     # Atlas Retina de Pipsqueak Teto
│   ├── bin/
│   │   └── mac-input-monitor      # Monitor nativo compilado (arm64 macOS)
│   ├── native/
│   │   └── mac-input-monitor.swift # Código fuente Swift para clicks/scroll globales
│   ├── sounds/                    # 22 clips MP3 de voces y temas al dormir
│   ├── controller.js              # Física de seguimiento, velocidad, histéresis y cross-fade
│   ├── engine.js                  # Rig 3D, renderizado Pipsqueak, 17 animaciones y audio
│   ├── main.js                    # Proceso principal Electron, menú de barra superior y atajos
│   ├── overlay.html               # Ventana transparente click-through del escritorio
│   ├── preload.js                 # Puente IPC seguro
│   └── studio.html                # Ventana de Studio (Play + Sprite Sheet + Export PNG)
├── package.json
└── README.md
```

---

## Cómo ejecutar y compilar desde el código fuente

Requiere **Node.js 18+**:

```bash
git clone https://github.com/titi9d08122018-arch/miku-teto-cursor.git
cd miku-teto-cursor
npm install
# Si npm 12 bloquea el postinstall de Electron:
node node_modules/electron/install.js

npm start          # Abre la mascota en tu escritorio + el Studio
```

### Compilar instaladores

```bash
npm run build:mac      # Genera .dmg y .zip para macOS en dist/
npm run build:win      # Genera instalador .exe y portable en dist/
npm run build:linux    # Genera .AppImage en dist/
npm run build:monitor  # (macOS) Recompila src/native/mac-input-monitor.swift
```
