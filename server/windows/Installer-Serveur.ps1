#Requires -Version 5.1
<#
  ADARK PRIME VIDEO · Installation du serveur sur Windows
  --------------------------------------------------------
  1. Installe Jellyfin (le moteur du serveur vidéo) s'il n'est pas déjà là.
  2. Installe Node.js (nécessaire à l'outil de configuration) si besoin.
  3. Crée la configuration (dossiers vidéo, comptes de la famille) au premier lancement.
  4. Configure tout : français, bibliothèques, comptes privés, contrôle parental, thème Adark.
  5. Ouvre le pare-feu sur le réseau domestique.
  6. Installe l'application Adark Prime Video (interface premium) et la lance au démarrage du PC.

  Lancement : double-cliquer sur Installer-Adark.cmd à la racine du dépôt.
  Relancer le script plus tard ne casse rien : il met simplement la configuration à jour.
#>
param(
  [string]$ConfigPath,
  [switch]$Reconfigurer
)

$ErrorActionPreference = 'Stop'
trap {
  Write-Host "`n   ERREUR : $($_.Exception.Message)" -ForegroundColor Red
  Read-Host "`nAppuyez sur Entrée pour fermer"
  exit 1
}
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
if (-not $ConfigPath) { $ConfigPath = Join-Path $RepoRoot 'server\config\adark.config.json' }
$ServerUrl = 'http://localhost:8096'
$AppPort = 8080
$AppUrl = "http://localhost:$AppPort"

function Write-Step($text) { Write-Host "`n>> $text" -ForegroundColor Yellow }
function Write-Ok($text) { Write-Host "   OK  $text" -ForegroundColor Green }
function Write-Info($text) { Write-Host "   $text" -ForegroundColor Gray }

# --- Droits administrateur (nécessaires pour installer et ouvrir le pare-feu) ---
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host 'Relance avec les droits administrateur...' -ForegroundColor Yellow
  $argsList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  if ($ConfigPath) { $argsList += @('-ConfigPath', "`"$ConfigPath`"") }
  if ($Reconfigurer) { $argsList += '-Reconfigurer' }
  try { Start-Process powershell.exe -Verb RunAs -ArgumentList $argsList }
  catch {
    Write-Host "`n   Autorisation refusée : relancez et cliquez sur « Oui » dans la fenêtre Windows." -ForegroundColor Red
    Read-Host "`nAppuyez sur Entrée pour fermer"
  }
  exit
}

Write-Host ''
Write-Host '   =============================================' -ForegroundColor DarkYellow
Write-Host '            A D A R K   P R I M E   V I D E O' -ForegroundColor Yellow
Write-Host '          Installation du serveur familial' -ForegroundColor DarkYellow
Write-Host '   =============================================' -ForegroundColor DarkYellow

function Test-Jellyfin {
  try { (Invoke-WebRequest -UseBasicParsing -Uri "$ServerUrl/health" -TimeoutSec 3).StatusCode -eq 200 } catch { $false }
}

function Update-SessionPath {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Test-Winget { [bool](Get-Command winget -ErrorAction SilentlyContinue) }

# --- 1. Jellyfin ---
Write-Step 'Moteur vidéo (Jellyfin)'
$service = Get-Service -Name 'JellyfinServer' -ErrorAction SilentlyContinue
if (Test-Jellyfin) {
  Write-Ok 'Jellyfin est déjà installé et répond.'
} else {
  if (-not $service) {
    $installed = $false
    if (Test-Winget) {
      Write-Info 'Installation via winget...'
      winget install --id Jellyfin.Server --exact --silent --accept-source-agreements --accept-package-agreements | Out-Host
      $installed = ($LASTEXITCODE -eq 0)
    }
    if (-not $installed) {
      Write-Info 'Téléchargement de la dernière version stable depuis repo.jellyfin.org...'
      $listUrl = 'https://repo.jellyfin.org/files/server/windows/latest-stable/amd64/'
      $page = Invoke-WebRequest -UseBasicParsing -Uri $listUrl
      $exe = ($page.Links | Where-Object { $_.href -match '\.exe$' } | Select-Object -First 1).href
      if (-not $exe) { throw "Installateur Jellyfin introuvable sur $listUrl" }
      if ($exe -notmatch '^https?://') { $exe = $listUrl + ($exe -replace '^.*/', '') }
      $installer = Join-Path $env:TEMP 'jellyfin-installer.exe'
      Invoke-WebRequest -UseBasicParsing -Uri $exe -OutFile $installer
      Write-Info 'Installation silencieuse...'
      Start-Process -FilePath $installer -ArgumentList '/S' -Wait
    }
    $service = Get-Service -Name 'JellyfinServer' -ErrorAction SilentlyContinue
  }
  if ($service -and $service.Status -ne 'Running') {
    Set-Service -Name 'JellyfinServer' -StartupType Automatic
    Start-Service -Name 'JellyfinServer'
  }
  Write-Info 'Démarrage du serveur...'
  $deadline = (Get-Date).AddMinutes(3)
  while (-not (Test-Jellyfin)) {
    if ((Get-Date) -gt $deadline) {
      throw "Jellyfin ne répond pas sur $ServerUrl. Lancez « Jellyfin Server » depuis le menu Démarrer puis relancez ce script."
    }
    Start-Sleep -Seconds 3
  }
  Write-Ok 'Jellyfin installé et démarré.'
}

# --- 2. Node.js ---
Write-Step 'Outil de configuration (Node.js)'
$node = Get-Command node -ErrorAction SilentlyContinue
$nodeOk = $false
if ($node) { $nodeOk = ([int]((& node --version).TrimStart('v').Split('.')[0]) -ge 20) }
if (-not $nodeOk) {
  if (-not (Test-Winget)) { throw 'Node.js 20 ou plus est requis : installez-le depuis https://nodejs.org puis relancez ce script.' }
  winget install --id OpenJS.NodeJS.LTS --exact --silent --accept-source-agreements --accept-package-agreements | Out-Host
  Update-SessionPath
}
Write-Ok ("Node.js " + (& node --version))

# --- 3. Configuration (premier lancement) ---
function Select-Folder($description) {
  Add-Type -AssemblyName System.Windows.Forms
  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
  $dlg.Description = $description
  $dlg.ShowNewFolderButton = $false
  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { return $dlg.SelectedPath }
  return $null
}

function Read-Folders($label) {
  $folders = @()
  while ($true) {
    $prompt = if ($folders.Count -eq 0) { "Ajouter un dossier de $label ? (O/N)" } else { "Ajouter un autre dossier de $label ? (O/N)" }
    $answer = Read-Host "   $prompt"
    if ($answer -notmatch '^[oOyY]') { break }
    $path = Select-Folder "Choisissez un dossier contenant vos $label"
    if ($path) { $folders += $path; Write-Ok $path }
  }
  return ,$folders
}

if ($Reconfigurer -or -not (Test-Path $ConfigPath)) {
  Write-Step 'Création de la configuration'
  Write-Info 'Indiquez où se trouvent vos vidéos (disques durs, dossiers...). Une fenêtre de sélection va s''ouvrir.'
  $libraries = @()
  foreach ($lib in @(
      @{ nom = 'Films'; type = 'films'; label = 'films' },
      @{ nom = 'Séries'; type = 'series'; label = 'séries' },
      @{ nom = 'Animés'; type = 'animes'; label = 'animés et mangas' })) {
    $folders = Read-Folders $lib.label
    if ($folders.Count -gt 0) { $libraries += [ordered]@{ nom = $lib.nom; type = $lib.type; dossiers = $folders } }
  }

  Write-Info ''
  Write-Info 'Comptes de la famille. Profils : adulte, ado (12 ans et plus), enfant.'
  $family = @()
  while ($true) {
    $name = Read-Host '   Prénom du membre (Entrée pour terminer)'
    if ([string]::IsNullOrWhiteSpace($name)) { break }
    $profil = Read-Host "   Profil de $name (adulte / ado / enfant) [adulte]"
    if ($profil -notin @('adulte', 'ado', 'enfant')) { $profil = 'adulte' }
    $family += [ordered]@{ nom = $name.Trim(); profil = $profil }
  }

  $adminName = Read-Host '   Nom du compte administrateur (le vôtre, pour gérer le serveur) [admin]'
  if ([string]::IsNullOrWhiteSpace($adminName)) { $adminName = 'admin' }

  $config = [ordered]@{
    serveur = [ordered]@{ url = $ServerUrl; nom = 'Adark Prime Video' }
    admin = [ordered]@{ nom = $adminName.Trim() }
    bibliotheques = $libraries
    famille = $family
  }
  $json = $config | ConvertTo-Json -Depth 6
  [System.IO.File]::WriteAllText($ConfigPath, $json, (New-Object System.Text.UTF8Encoding($false)))
  Write-Ok "Configuration enregistrée : $ConfigPath"
}

# --- 4. Configuration du serveur ---
Write-Step 'Configuration du serveur'
& node (Join-Path $RepoRoot 'tools\setup\adark-setup.mjs') --config $ConfigPath
if ($LASTEXITCODE -ne 0) { throw 'La configuration a échoué (voir le message ci-dessus).' }

# --- 5. Pare-feu (réseau domestique uniquement) ---
Write-Step 'Pare-feu'
if (-not (Get-NetFirewallRule -DisplayName 'Adark Prime Video' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'Adark Prime Video' -Direction Inbound -Protocol TCP -LocalPort 8096 -Action Allow -Profile Private | Out-Null
}
Write-Ok 'Port 8096 ouvert sur le réseau privé (pas sur Internet).'

# --- 6. Application Adark Prime Video ---
Write-Step 'Application Adark Prime Video'
$web = Join-Path $RepoRoot 'web'
Push-Location $web
try {
  Write-Info 'Installation des composants (1 à 2 minutes la première fois)...'
  & npm ci --no-audit --no-fund --loglevel=error | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "Échec de l'installation des composants de l'application (npm ci)." }
  & npm run build --silent | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "Échec de la compilation de l'application (npm run build)." }
} finally { Pop-Location }
Write-Ok 'Application compilée.'

# Démarrage automatique avec Windows (tâche planifiée sous le compte Système, sans session ouverte).
$nodeExe = (Get-Command node).Source
$serve = Join-Path $web 'server\serve.mjs'
$taskName = 'Adark Prime Video'
$action = New-ScheduledTaskAction -Execute $nodeExe -Argument "`"$serve`"" -WorkingDirectory $web
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
Start-ScheduledTask -TaskName $taskName
$deadline = (Get-Date).AddSeconds(40)
do {
  Start-Sleep -Seconds 2
  try { $ok = (Invoke-WebRequest -UseBasicParsing -Uri "$AppUrl/healthz" -TimeoutSec 3).StatusCode -eq 200 } catch { $ok = $false }
} until ($ok -or (Get-Date) -gt $deadline)
if (-not $ok) { throw "L'application ne répond pas sur $AppUrl. Ouvrez le Planificateur de tâches > « $taskName » pour voir l'erreur." }
Write-Ok "Application lancée et démarrage automatique activé ($AppUrl)."

if (-not (Get-NetFirewallRule -DisplayName 'Adark Prime Video (application)' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'Adark Prime Video (application)' -Direction Inbound -Protocol TCP -LocalPort $AppPort -Action Allow -Profile Private | Out-Null
}
Write-Ok "Port $AppPort ouvert sur le réseau privé."

# --- Résumé ---
$ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.PrefixOrigin -in @('Dhcp', 'Manual') -and $_.IPAddress -notmatch '^169\.' } |
    Select-Object -First 1).IPAddress
$secrets = Join-Path $RepoRoot 'secrets\identifiants.txt'
Write-Host ''
Write-Host '   =============================================' -ForegroundColor DarkYellow
Write-Host '   Adark Prime Video est prêt !' -ForegroundColor Green
Write-Host "   Sur ce PC           : $AppUrl"
if ($ip) { Write-Host "   Sur le Wi-Fi maison : http://${ip}:$AppPort" }
if ($ip) { Write-Host "   Applis TV Jellyfin  : http://${ip}:8096" }
Write-Host "   Identifiants        : $secrets"
Write-Host '   Accès depuis l''extérieur : double-cliquez sur Acces-Exterieur.cmd'
Write-Host '   =============================================' -ForegroundColor DarkYellow
Start-Process $AppUrl
if (Test-Path $secrets) { Start-Process notepad.exe $secrets }
Read-Host "`nAppuyez sur Entrée pour fermer"
