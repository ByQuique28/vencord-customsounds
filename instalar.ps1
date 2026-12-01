# Instala (o actualiza) Vencord con el plugin CustomSounds.
# Uso normal: doble clic en instalar.bat

param(
    # Carpeta donde se descarga y compila Vencord. Discord cargará Vencord desde aquí, no la borres.
    [string]$InstallDir = (Join-Path $env:USERPROFILE "Vencord"),
    # Solo para pruebas: compila pero no toca Discord ni los ajustes
    [switch]$NoInject
)

$ErrorActionPreference = "Stop"
$PluginSource = Join-Path $PSScriptRoot "customSounds"

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Fail($text) {
    Write-Host "`nERROR: $text" -ForegroundColor Red
    if (-not $NoInject) { Read-Host "Pulsa Enter para cerrar" }
    exit 1
}
function Run($exe, [string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) { Fail "Falló: $exe $($arguments -join ' ')" }
}

Write-Host "Instalador de CustomSounds para Vencord" -ForegroundColor Magenta

if (-not (Test-Path (Join-Path $PluginSource "index.tsx"))) {
    Fail "No encuentro la carpeta customSounds junto a este instalador. Descomprime el ZIP entero antes de ejecutarlo."
}

# --- Requisitos ---
Step "Comprobando Git y Node.js"
$missing = @()
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { $missing += "Git.Git" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $missing += "OpenJS.NodeJS.LTS" }

if ($missing.Count -gt 0) {
    Write-Host "Falta por instalar: $($missing -join ', ')" -ForegroundColor Yellow
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        Fail "Instala Git (https://git-scm.com) y Node.js (https://nodejs.org) y vuelve a ejecutar el instalador."
    }
    $answer = Read-Host "¿Los instalo ahora con winget? (s/n)"
    if ($answer -notmatch "^[sSyY]") { Fail "Instala Git y Node.js y vuelve a ejecutar el instalador." }
    foreach ($id in $missing) { winget install --id $id -e --accept-source-agreements --accept-package-agreements }
    Write-Host "`nListo. CIERRA esta ventana y vuelve a hacer doble clic en instalar.bat para continuar." -ForegroundColor Green
    Read-Host "Pulsa Enter para cerrar"
    exit 0
}

if (-not (Get-Command pnpm.cmd -ErrorAction SilentlyContinue)) {
    Step "Instalando pnpm"
    Run "npm.cmd" @("install", "-g", "pnpm")
}

# --- Vencord ---
if (Test-Path (Join-Path $InstallDir ".git")) {
    Step "Actualizando Vencord en $InstallDir"
    Run "git" @("-C", $InstallDir, "pull", "--ff-only")
} else {
    if ((Test-Path $InstallDir) -and (Get-ChildItem $InstallDir -Force | Select-Object -First 1)) {
        Fail "La carpeta $InstallDir ya existe y no es Vencord. Bórrala o muévela y vuelve a probar."
    }
    Step "Descargando Vencord en $InstallDir"
    Run "git" @("clone", "--depth", "1", "https://github.com/Vendicated/Vencord.git", $InstallDir)
}

Step "Copiando el plugin CustomSounds"
$pluginDest = Join-Path $InstallDir "src\userplugins\customSounds"
if (Test-Path $pluginDest) { Remove-Item $pluginDest -Recurse -Force }
New-Item -ItemType Directory -Force $pluginDest | Out-Null
Copy-Item (Join-Path $PluginSource "*") $pluginDest -Recurse -Force

Step "Compilando (la primera vez tarda un par de minutos)"
Push-Location $InstallDir
try {
    Run "pnpm.cmd" @("install", "--frozen-lockfile")
    Run "pnpm.cmd" @("build")
} finally {
    Pop-Location
}

if ($NoInject) {
    Write-Host "`nCompilado en $InstallDir (modo prueba, no se ha tocado Discord)." -ForegroundColor Green
    exit 0
}

# --- Ajustes ---
Write-Host "`nAhora se va a CERRAR Discord para instalarlo." -ForegroundColor Yellow
Read-Host "Pulsa Enter para continuar"
Get-Process Discord, DiscordCanary, DiscordPTB -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

# Este Vencord guarda los ajustes en su propia carpeta. La primera vez copiamos los del Vencord normal
# para no perder los plugins que ya tenías activados.
$oldVencord = Join-Path $env:APPDATA "Vencord"
$newSettings = Join-Path $InstallDir "settings\settings.json"
if (-not (Test-Path $newSettings) -and (Test-Path (Join-Path $oldVencord "settings"))) {
    Step "Copiando tus ajustes, temas y plugins activados de Vencord"
    foreach ($dir in "settings", "themes") {
        $from = Join-Path $oldVencord $dir
        if (-not (Test-Path $from)) { continue }
        $to = Join-Path $InstallDir $dir
        New-Item -ItemType Directory -Force $to | Out-Null
        Copy-Item (Join-Path $from "*") $to -Recurse -Force
    }
}

Step "Activando CustomSounds"
New-Item -ItemType Directory -Force (Split-Path $newSettings) | Out-Null
# Single quotes only: Windows PowerShell mangles double quotes in arguments to native programs
$enableScript = @'
const fs = require('fs');
const file = process.argv[1];
const s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
s.plugins ??= {};
s.plugins.CustomSounds = { ...s.plugins.CustomSounds, enabled: true };
fs.writeFileSync(file, JSON.stringify(s, null, 4));
'@
Run "node" @("-e", $enableScript, $newSettings)

Step "Instalando en Discord"
Write-Host "Elige tu Discord con las flechas y pulsa Enter (normalmente el que pone 'Discord')." -ForegroundColor Yellow
Push-Location $InstallDir
try {
    Run "pnpm.cmd" @("inject")
} finally {
    Pop-Location
}

Write-Host "`n¡Listo! Abre Discord -> Ajustes de usuario -> Plugins -> CustomSounds (engranaje) para poner tus sonidos." -ForegroundColor Green
Write-Host "No borres la carpeta ${InstallDir}: Discord carga Vencord desde ahí." -ForegroundColor Yellow
Write-Host "Para actualizar, vuelve a hacer doble clic en instalar.bat." -ForegroundColor Yellow
Read-Host "Pulsa Enter para cerrar"
