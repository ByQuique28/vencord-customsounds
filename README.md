# CustomSounds para Vencord

Plugin para [Vencord](https://vencord.dev) que te deja poner **tus propias canciones o audios** como sonido de notificación de Discord.

- 🎵 Un sonido para los **mensajes directos**
- 👥 Otro para los **grupos de MD**
- 📣 Otro para cuando te **mencionan en un servidor** (a ti, a un rol tuyo o @everyone)
- 💕 Un sonido **especial para cada persona** (clic derecho sobre ella → «Sonido de notificación…»)
- 🗂️ Un sonido especial para **cada grupo** (clic derecho sobre el grupo en la lista de MD)

Los audios se suben desde el propio Discord y se guardan en tu PC. Cada sonido tiene su volumen, puedes cortarlo a los X segundos y no suena si ya tienes abierto ese chat. Respeta los chats silenciados y el modo No molestar.

## Instalación (Windows)

1. Arriba en esta página: botón verde **Code → Download ZIP**.
2. Descomprime el ZIP (clic derecho → Extraer todo).
3. Doble clic en **`instalar.bat`**.
   - Si te falta Git o Node.js, el instalador te ofrece instalarlos. Después vuelve a abrir `instalar.bat`.
   - Cuando lo pida, cerrará Discord y te preguntará qué Discord usar: elige con las flechas y pulsa Enter.
4. Abre Discord → **Ajustes de usuario → Plugins → CustomSounds** (engranaje) y pon tus sonidos.

**Tus plugins y ajustes de Vencord se conservan:** el instalador los copia la primera vez.

> ⚠️ El instalador descarga Vencord en `C:\Users\<tu usuario>\Vencord`. **No borres esa carpeta**: Discord carga Vencord desde ahí.

### Actualizar

Vuelve a hacer doble clic en `instalar.bat` (con la versión nueva del ZIP). Actualiza Vencord y el plugin a la vez.

### Desinstalar

Ejecuta el [instalador oficial de Vencord](https://vencord.dev/download) y elige *Uninstall* (o *Install* para volver al Vencord normal).

## Consejo

En **Ajustes de usuario → Notificaciones → Sonidos**, desactiva el sonido «Mensaje» de Discord para que no suene a la vez que el tuyo.

## Instalación manual (si ya compilas Vencord tú mismo)

Copia la carpeta `customSounds` a `src/userplugins/` de tu Vencord y ejecuta `pnpm build`.

---

**English:** CustomSounds is a Vencord userplugin to set your own audio files as notification sounds: one for DMs, one for group DMs, one for server mentions, plus per-user and per-group sounds via the context menu. Copy `customSounds` into `src/userplugins/` and build, or run `instalar.bat` on Windows.

Licencia: GPL-3.0-or-later, igual que Vencord.
