# Plugins de ByQuique28 para Vencord

Plugins para [Vencord](https://vencord.dev) con un instalador de un solo comando que también los mantiene actualizados.

## Instalar o actualizar (Windows)

Abre **PowerShell** (tecla Windows → escribe `PowerShell` → Enter), pega esto y pulsa Enter:

```powershell
irm https://raw.githubusercontent.com/ByQuique28/vencord-customsounds/main/instalar.ps1 | iex
```

- **La primera vez** descarga Vencord, instala los plugins, **conserva tus plugins y ajustes de Vencord** y lo instala en Discord (cerrará Discord y te preguntará cuál: elige con las flechas y pulsa Enter).
- Si te falta Git o Node.js, te ofrece instalarlos. Después abre otra ventana de PowerShell y pega el comando otra vez.
- Te deja en el escritorio un acceso directo **«Actualizar Vencord»**: doble clic y se baja lo último de Vencord y de estos plugins.
- Ejecutar el mismo comando otra vez también actualiza.

> ⚠️ Vencord queda en `C:\Users\<tu usuario>\Vencord`. **No borres esa carpeta**: Discord carga Vencord desde ahí.

¿Prefieres no usar PowerShell? Botón verde **Code → Download ZIP**, descomprime y doble clic en `instalar.bat` (hace lo mismo).

## Plugins

### 🎵 CustomSounds

Pon **tus propias canciones o audios** como sonido de notificación.

- Un sonido para los **mensajes directos**
- Otro para los **grupos de MD**
- Otro para cuando te **mencionan en un servidor** (a ti, a un rol tuyo o @everyone)
- 💕 Uno **especial para cada persona**: clic derecho sobre ella → «Sonido de notificación…»
- 👥 Uno especial para **cada grupo**: clic derecho sobre el grupo en la lista de MD
- 🏠 Uno especial para **cada servidor**: clic derecho sobre el icono del servidor. Suena cuando te mencionan allí, o con cada mensaje si en Discord tienes ese servidor en «Todos los mensajes».

Los audios se suben desde el propio Discord (Ajustes → Plugins → CustomSounds) y se guardan en tu PC. Cada sonido tiene su volumen, puedes cortarlo a los X segundos y no suena si ya tienes abierto ese chat. Respeta los chats silenciados y el modo No molestar.

Cuando suena uno de tus sonidos, el sonido normal de Discord se quita solo para que no suenen los dos a la vez. Los mensajes sin sonido personalizado siguen sonando como siempre.

### 🔥 Rachas

Rachas como en TikTok para tus mensajes directos.

- Un día cuenta cuando **los dos** os mandáis al menos **5 mensajes** por MD (puedes cambiar el mínimo).
- Al lado de su nombre aparece un 🔥 con los **días seguidos**: en los mensajes (también en servidores) y en la lista de MD.
- Si hoy todavía no habéis llegado al mínimo, la llama sale **apagada** para que no se te olvide. Pasa el ratón por encima para ver cuántos mensajes lleva cada uno.
- La llama **cambia de color** según la racha: naranja → roja (7 días) → rosa (30) → morada (100) → azul (200) → dorada (365).

Cuenta también los mensajes mandados desde el móvil, porque lee el historial del chat. Solo lee, no manda nada. Los días ya contados se guardan en tu PC, así que solo se descargan una vez. Cada uno ve su propia racha: para que la otra persona vea el fuego, también tiene que tener el plugin.

> Después de actualizar, actívalo en Ajustes de usuario → Plugins → busca **Rachas**.

## Desinstalar

Ejecuta el [instalador oficial de Vencord](https://vencord.dev/download) y elige *Uninstall* (o *Install* para volver al Vencord normal).

## Para desarrolladores

Cada carpeta de `plugins/` es un userplugin de Vencord: cópiala a `src/userplugins/` y ejecuta `pnpm build`. Para añadir un plugin nuevo basta con crear otra carpeta en `plugins/`; el instalador la recoge sola.

---

**English:** Vencord userplugins by ByQuique28. CustomSounds sets your own audio files as notification sounds for DMs, group DMs, server mentions, and per user / group / server via the context menu. Install or update on Windows with the PowerShell one-liner above, or copy a folder from `plugins/` into `src/userplugins/` and build.

Licencia: GPL-3.0-or-later, igual que Vencord.
