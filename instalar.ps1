# Instala o actualiza Vencord con los plugins de este repositorio.
#
# Instalar o actualizar (pegar en PowerShell):
#   irm https://raw.githubusercontent.com/ByQuique28/vencord-customsounds/main/instalar.ps1 | iex
#
# Variables opcionales, solo para pruebas:
#   $env:VCP_INSTALL_DIR  carpeta de Vencord a usar
#   $env:VCP_SOURCE       carpeta local del repo en vez de descargarlo de GitHub
#   $env:VCP_TEST = "1"   compila pero no toca Discord, los ajustes ni el escritorio

$Repo = "ByQuique28/vencord-customsounds"
$Branch = "main"

function Install-VencordPlugins {
    $ErrorActionPreference = "Stop"
    $testMode = $env:VCP_TEST -eq "1"

    function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
    function Run($exe, [string[]]$arguments) {
        & $exe @arguments
        if ($LASTEXITCODE -ne 0) { throw "Falló: $exe $($arguments -join ' ')" }
    }

    Write-Host "Instalador / actualizador de plugins para Vencord ($Repo)" -ForegroundColor Magenta

    # --- Requisitos ---
    Step "Comprobando Git y Node.js"
    $missing = @()
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { $missing += "Git.Git" }
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $missing += "OpenJS.NodeJS.LTS" }

    if ($missing.Count -gt 0) {
        Write-Host "Falta por instalar: $($missing -join ', ')" -ForegroundColor Yellow
        if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
            throw "Instala Git (https://git-scm.com) y Node.js (https://nodejs.org) y vuelve a ejecutar el comando."
        }
        $answer = Read-Host "¿Los instalo ahora con winget? (s/n)"
        if ($answer -notmatch "^[sSyY]") { throw "Instala Git y Node.js y vuelve a ejecutar el comando." }
        foreach ($id in $missing) { winget install --id $id -e --accept-source-agreements --accept-package-agreements }
        Write-Host "`nListo. CIERRA esta ventana, abre otra de PowerShell y vuelve a pegar el comando para continuar." -ForegroundColor Green
        return
    }

    if (-not (Get-Command pnpm.cmd -ErrorAction SilentlyContinue)) {
        Step "Instalando pnpm"
        Run "npm.cmd" @("install", "-g", "pnpm")
    }

    # --- ¿Dónde está Vencord? ---
    # Si Discord ya carga un Vencord compilado por nosotros, usamos esa carpeta (así se actualiza en vez de duplicarse)
    $patchedDir = $null
    $asars = Get-ChildItem "$env:LOCALAPPDATA\Discord*\app-*\resources\app.asar" -ErrorAction SilentlyContinue
    foreach ($asar in $asars) {
        $text = [IO.File]::ReadAllText($asar.FullName)
        $m = [regex]::Match($text, '([A-Za-z]:(?:\\\\|\\)[^"\x00-\x1f]+?)(?:\\\\|\\)dist(?:\\\\|\\)patcher\.js')
        if ($m.Success) {
            $dir = $m.Groups[1].Value -replace '\\\\', '\'
            if (Test-Path (Join-Path $dir ".git")) { $patchedDir = $dir; break }
        }
    }

    $installDir = if ($env:VCP_INSTALL_DIR) { $env:VCP_INSTALL_DIR }
        elseif ($patchedDir) { $patchedDir }
        else { Join-Path $env:USERPROFILE "Vencord" }
    $alreadyInstalled = (-not $testMode) -and ($patchedDir -eq $installDir)

    # --- Vencord ---
    if (Test-Path (Join-Path $installDir ".git")) {
        Step "Actualizando Vencord en $installDir"
        Run "git" @("-C", $installDir, "pull", "--ff-only")
    } else {
        if ((Test-Path $installDir) -and (Get-ChildItem $installDir -Force | Select-Object -First 1)) {
            throw "La carpeta $installDir ya existe y no es Vencord. Bórrala o muévela y vuelve a probar."
        }
        Step "Descargando Vencord en $installDir"
        Run "git" @("clone", "--depth", "1", "https://github.com/Vendicated/Vencord.git", $installDir)
    }

    # --- Plugins ---
    $tempDir = $null
    if ($env:VCP_SOURCE) {
        $source = $env:VCP_SOURCE
    } else {
        Step "Descargando los últimos plugins de $Repo"
        $tempDir = Join-Path $env:TEMP "vcp-$(Get-Random)"
        New-Item -ItemType Directory $tempDir | Out-Null
        $zip = Join-Path $tempDir "repo.zip"
        Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/$Branch.zip" -OutFile $zip -UseBasicParsing
        Expand-Archive $zip $tempDir
        $source = (Get-ChildItem $tempDir -Directory | Select-Object -First 1).FullName
    }

    Step "Copiando plugins"
    $userplugins = Join-Path $installDir "src\userplugins"
    New-Item -ItemType Directory -Force $userplugins | Out-Null
    $marker = ".instalado-por-vcp"
    $pluginDirs = @(Get-ChildItem (Join-Path $source "plugins") -Directory)
    $pluginNames = @()
    # Plugins this installer had never installed here before, they get turned on automatically
    $newPluginNames = @()

    # Quitar plugins que instalamos antes y ya no están en el repositorio
    foreach ($old in Get-ChildItem $userplugins -Directory) {
        if ((Test-Path (Join-Path $old.FullName $marker)) -and -not ($pluginDirs.Name -contains $old.Name)) {
            Write-Host "  - $($old.Name) (ya no está en el repositorio)"
            Remove-Item $old.FullName -Recurse -Force
        }
    }
    foreach ($plugin in $pluginDirs) {
        $dest = Join-Path $userplugins $plugin.Name
        $isNew = -not (Test-Path (Join-Path $dest $marker))
        if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
        Copy-Item $plugin.FullName $dest -Recurse
        New-Item -ItemType File (Join-Path $dest $marker) | Out-Null
        # The first line starting with name: "..." is the one inside definePlugin
        $m = Select-String -Path (Join-Path $dest "index.ts*") -Pattern '^\s*name:\s*"([^"]+)"' | Select-Object -First 1
        if ($m) {
            $pluginNames += $m.Matches[0].Groups[1].Value
            if ($isNew) { $newPluginNames += $m.Matches[0].Groups[1].Value }
        }
        Write-Host "  + $($plugin.Name)$(if ($isNew) { ' (nuevo)' })"
    }
    if ($tempDir) { Remove-Item $tempDir -Recurse -Force }

    Step "Compilando (la primera vez tarda un par de minutos)"
    Push-Location $installDir
    try {
        Run "pnpm.cmd" @("install", "--frozen-lockfile")
        Run "pnpm.cmd" @("build")
    } finally {
        Pop-Location
    }

    $settingsFile = Join-Path $installDir "settings\settings.json"

    # mode "force" turns the plugins on; "keep" only turns on the ones that have no setting yet
    function Enable-Plugins($mode, [string[]]$names) {
        New-Item -ItemType Directory -Force (Split-Path $settingsFile) | Out-Null
        # Single quotes only: Windows PowerShell mangles double quotes in arguments to native programs
        $enableScript = @'
const fs = require('fs');
const [file, mode, ...names] = process.argv.slice(1);
const s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
s.plugins ??= {};
for (const name of names) {
    if (mode === 'force') s.plugins[name] = { ...s.plugins[name], enabled: true };
    else s.plugins[name] ??= { enabled: true };
}
fs.writeFileSync(file, JSON.stringify(s, null, 4));
'@
        Run "node" (@("-e", $enableScript, $settingsFile, $mode) + $names)
    }

    if ($testMode) {
        Write-Host "`nCompilado en $installDir (modo prueba, no se ha tocado Discord). Plugins: $($pluginNames -join ', '). Nuevos: $($newPluginNames -join ', ')" -ForegroundColor Green
        if ($env:VCP_TEST_ENABLE -eq "1" -and $newPluginNames.Count -gt 0) { Enable-Plugins "force" $newPluginNames }
        return
    }

    # --- Acceso directo para actualizar ---
    $desktop = [Environment]::GetFolderPath("Desktop")
    $shortcutPath = Join-Path $desktop "Actualizar Vencord.lnk"
    if (-not (Test-Path $shortcutPath)) {
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = "powershell.exe"
        $shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -Command `"irm https://raw.githubusercontent.com/$Repo/$Branch/instalar.ps1 | iex`""
        $shortcut.IconLocation = "shell32.dll,238"
        $shortcut.Save()
        Write-Host "`nCreado en el escritorio: 'Actualizar Vencord' (doble clic para actualizar)" -ForegroundColor Green
    }

    if ($alreadyInstalled) {
        Write-Host "`n¡Actualizado! Para ver los cambios hay que reiniciar Discord." -ForegroundColor Green
        if ($newPluginNames.Count -gt 0) {
            Write-Host "Plugins nuevos: $($newPluginNames -join ', '). Se activan solos al reiniciar Discord." -ForegroundColor Magenta
        }
        $answer = Read-Host "¿Reinicio Discord ahora? (s/n)"
        if ($answer -match "^[sSyY]") {
            $running = Get-Process Discord, DiscordCanary, DiscordPTB -ErrorAction SilentlyContinue
            $flavors = @($running.ProcessName | Sort-Object -Unique)
            if ($flavors.Count -eq 0) { $flavors = @("Discord") }
            if ($running) { $running | Stop-Process -Force }
            Start-Sleep -Seconds 2
            # With Discord closed it can't overwrite the settings we change
            if ($newPluginNames.Count -gt 0) {
                Step "Activando: $($newPluginNames -join ', ')"
                Enable-Plugins "force" $newPluginNames
            }
            foreach ($flavor in $flavors) {
                Start-Process (Join-Path $env:LOCALAPPDATA "$flavor\Update.exe") -ArgumentList "--processStart", "$flavor.exe"
            }
        } else {
            Write-Host "Vale. Cuando quieras, pulsa Ctrl+R dentro de Discord o reinícialo." -ForegroundColor Yellow
            if ($newPluginNames.Count -gt 0) {
                Write-Host "Los plugins nuevos tendrás que activarlos tú en Ajustes de usuario -> Plugins: $($newPluginNames -join ', ')" -ForegroundColor Yellow
            }
        }
        return
    }

    # --- Primera instalación ---
    Write-Host "`nAhora se va a CERRAR Discord para instalarlo." -ForegroundColor Yellow
    Read-Host "Pulsa Enter para continuar"
    Get-Process Discord, DiscordCanary, DiscordPTB -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Seconds 2

    # Este Vencord guarda los ajustes en su propia carpeta. La primera vez copiamos los del Vencord normal
    # para no perder los plugins que ya tenías activados.
    $oldVencord = Join-Path $env:APPDATA "Vencord"
    if (-not (Test-Path $settingsFile) -and (Test-Path (Join-Path $oldVencord "settings"))) {
        Step "Copiando tus ajustes, temas y plugins activados de Vencord"
        foreach ($dir in "settings", "themes") {
            $from = Join-Path $oldVencord $dir
            if (-not (Test-Path $from)) { continue }
            $to = Join-Path $installDir $dir
            New-Item -ItemType Directory -Force $to | Out-Null
            Copy-Item (Join-Path $from "*") $to -Recurse -Force
        }
    }

    # Keeps your choice for plugins you already had set up (from a previous Vencord)
    Step "Activando: $($pluginNames -join ', ')"
    Enable-Plugins "keep" $pluginNames

    Step "Instalando en Discord"
    Write-Host "Elige tu Discord con las flechas y pulsa Enter (normalmente el que pone 'Discord')." -ForegroundColor Yellow
    Push-Location $installDir
    try {
        Run "pnpm.cmd" @("inject")
    } finally {
        Pop-Location
    }

    Write-Host "`n¡Listo! En Discord: Ajustes de usuario -> Plugins para configurar los plugins nuevos." -ForegroundColor Green
    Write-Host "No borres la carpeta ${installDir}: Discord carga Vencord desde ahí." -ForegroundColor Yellow
}

try {
    Install-VencordPlugins
} catch {
    Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
}
if ($env:VCP_TEST -ne "1") { Read-Host "`nPulsa Enter para cerrar" }
