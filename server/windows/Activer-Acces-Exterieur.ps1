#Requires -Version 5.1
<#
  ADARK PRIME VIDEO · Accès depuis l'extérieur (HTTPS)
  -----------------------------------------------------
  Rend l'application accessible à la famille hors de la maison, à une adresse du type
  https://adark.duckdns.org, avec un certificat HTTPS gratuit renouvelé automatiquement.

  1. Nom de domaine : DuckDNS (gratuit) ou votre propre domaine.
  2. Installe Caddy (relais HTTPS) depuis sa page officielle GitHub, empreinte SHA-512 vérifiée.
  3. Lance Caddy et la mise à jour DuckDNS au démarrage du PC.
  4. Ouvre les ports 80 et 443 du pare-feu Windows.
  5. Explique la redirection de ports à faire une seule fois sur la box, puis vérifie l'accès.

  Lancement : double-cliquer sur Acces-Exterieur.cmd à la racine du dépôt (après Installer-Adark.cmd).
  Pour tout désactiver : relancer avec -Desactiver.
#>
param([switch]$Desactiver)

$ErrorActionPreference = 'Stop'
trap {
  Write-Host "`n   ERREUR : $($_.Exception.Message)" -ForegroundColor Red
  Read-Host "`nAppuyez sur Entrée pour fermer"
  exit 1
}
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Write-Step($text) { Write-Host "`n>> $text" -ForegroundColor Yellow }
function Write-Ok($text) { Write-Host "   OK  $text" -ForegroundColor Green }
function Write-Info($text) { Write-Host "   $text" -ForegroundColor Gray }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  $argsList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  if ($Desactiver) { $argsList += '-Desactiver' }
  try { Start-Process powershell.exe -Verb RunAs -ArgumentList $argsList }
  catch {
    Write-Host "`n   Autorisation refusée : relancez et cliquez sur « Oui » dans la fenêtre Windows." -ForegroundColor Red
    Read-Host "`nAppuyez sur Entrée pour fermer"
  }
  exit
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$Home2 = Join-Path $env:ProgramData 'AdarkPrimeVideo'
$CaddyDir = Join-Path $Home2 'caddy'
$StateFile = Join-Path $Home2 'acces-exterieur.json'
$TaskCaddy = 'Adark Prime Video (HTTPS)'
$TaskDns = 'Adark Prime Video (DuckDNS)'
$AppPort = 8080

Write-Host ''
Write-Host '   =============================================' -ForegroundColor DarkYellow
Write-Host '            A D A R K   P R I M E   V I D E O' -ForegroundColor Yellow
Write-Host '            Accès depuis l''extérieur (HTTPS)' -ForegroundColor DarkYellow
Write-Host '   =============================================' -ForegroundColor DarkYellow

if ($Desactiver) {
  Write-Step 'Désactivation de l''accès extérieur'
  foreach ($t in @($TaskCaddy, $TaskDns)) {
    Stop-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $t -Confirm:$false -ErrorAction SilentlyContinue
  }
  Get-Process caddy -ErrorAction SilentlyContinue | Stop-Process -Force
  Get-NetFirewallRule -DisplayName 'Adark Prime Video (HTTPS*' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  Write-Ok 'Accès extérieur coupé. Pensez à retirer la redirection de ports sur la box.'
  Read-Host "`nAppuyez sur Entrée pour fermer"
  exit
}

# L'application doit tourner localement (Installer-Adark.cmd).
try { $null = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$AppPort/healthz" -TimeoutSec 3 }
catch { throw "L'application Adark ne répond pas sur le port $AppPort. Lancez d'abord Installer-Adark.cmd." }

New-Item -ItemType Directory -Force -Path $CaddyDir, (Join-Path $CaddyDir 'logs'), (Join-Path $CaddyDir 'data') | Out-Null
# Dossier réservé aux administrateurs et au système (il contient le jeton DuckDNS et les certificats).
& icacls $Home2 /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' | Out-Null

$state = @{}
if (Test-Path $StateFile) { (Get-Content $StateFile -Raw | ConvertFrom-Json).psobject.Properties | ForEach-Object { $state[$_.Name] = $_.Value } }

# --- 1. Nom de domaine ---
Write-Step 'Adresse du serveur sur Internet'
Write-Info '1. DuckDNS (gratuit) : une adresse du type mafamille.duckdns.org'
Write-Info '   Créez-la en 1 minute sur https://www.duckdns.org (connexion Google ou GitHub),'
Write-Info '   puis copiez le « token » affiché en haut de la page.'
Write-Info '2. Mon propre nom de domaine (déjà pointé vers l''adresse IP de la box).'
$defaultChoice = if ($state.mode -eq 'domaine') { '2' } else { '1' }
$choice = Read-Host "Votre choix [$defaultChoice]"
if (-not $choice) { $choice = $defaultChoice }

if ($choice -eq '2') {
  $domain = Read-Host "Nom de domaine complet (ex. video.mafamille.fr)$(if ($state.domaine) { " [$($state.domaine)]" })"
  if (-not $domain) { $domain = $state.domaine }
  $state.mode = 'domaine'
} else {
  $sub = Read-Host "Sous-domaine DuckDNS, sans .duckdns.org$(if ($state.duckdns) { " [$($state.duckdns)]" })"
  if (-not $sub) { $sub = $state.duckdns }
  $sub = ($sub -replace '\.duckdns\.org$', '').Trim().ToLower()
  if ($sub -notmatch '^[a-z0-9-]+$') { throw "Sous-domaine invalide : « $sub »." }
  $tokenFile = Join-Path $Home2 'duckdns-token.txt'
  $token = Read-Host 'Token DuckDNS (laisser vide pour garder l''actuel)'
  if (-not $token) { if (Test-Path $tokenFile) { $token = (Get-Content $tokenFile -Raw).Trim() } else { throw 'Le token DuckDNS est requis.' } }
  if ($token -notmatch '^[0-9a-fA-F-]{36}$') { throw 'Le token DuckDNS doit ressembler à 8-4-4-4-12 caractères hexadécimaux.' }
  Set-Content -Path $tokenFile -Value $token -NoNewline -Encoding ASCII
  $domain = "$sub.duckdns.org"
  $state.mode = 'duckdns'; $state.duckdns = $sub

  # Mise à jour de l'adresse IP toutes les 5 minutes (la box peut changer d'IP).
  $updater = Join-Path $Home2 'duckdns-maj.ps1'
  @"
`$t = (Get-Content '$tokenFile' -Raw).Trim()
`$r = Invoke-RestMethod -UseBasicParsing -Uri "https://www.duckdns.org/update?domains=$sub&token=`$t&ip=" -TimeoutSec 20
Set-Content -Path '$(Join-Path $Home2 'duckdns-dernier.txt')' -Value "`$(Get-Date -Format s) `$r"
"@ | Set-Content -Path $updater -Encoding UTF8
  $r = Invoke-RestMethod -UseBasicParsing -Uri "https://www.duckdns.org/update?domains=$sub&token=$token&ip=" -TimeoutSec 20
  if ("$r".Trim() -ne 'OK') { throw 'DuckDNS refuse la mise à jour : vérifiez le sous-domaine et le token.' }
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$updater`""
  $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $TaskDns -Action $action -Trigger @($trigger, (New-ScheduledTaskTrigger -AtStartup)) -Principal $principal -Settings $settings -Force | Out-Null
  Write-Ok "DuckDNS : $domain pointe vers votre box (mise à jour toutes les 5 min)."
}
if (-not $domain -or $domain -notmatch '^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') { throw "Nom de domaine invalide : « $domain »." }
$state.domaine = $domain.ToLower()

$email = Read-Host "E-mail pour Let's Encrypt (alertes de certificat, facultatif)$(if ($state.email) { " [$($state.email)]" })"
if (-not $email) { $email = $state.email }
$state.email = $email
($state | ConvertTo-Json) | Set-Content -Path $StateFile -Encoding UTF8

# --- 2. Caddy (relais HTTPS) ---
Write-Step 'Relais HTTPS (Caddy)'
$caddyExe = Join-Path $CaddyDir 'caddy.exe'
if (-not (Test-Path $caddyExe)) {
  Write-Info 'Téléchargement de Caddy depuis github.com/caddyserver/caddy...'
  $rel = Invoke-RestMethod -UseBasicParsing -Uri 'https://api.github.com/repos/caddyserver/caddy/releases/latest' -Headers @{ 'User-Agent' = 'adark-prime-video' }
  $zipAsset = $rel.assets | Where-Object { $_.name -match '_windows_amd64\.zip$' } | Select-Object -First 1
  $sumAsset = $rel.assets | Where-Object { $_.name -match '_checksums\.txt$' } | Select-Object -First 1
  if (-not $zipAsset -or -not $sumAsset) { throw 'Archive Caddy introuvable sur GitHub.' }
  $zip = Join-Path $env:TEMP $zipAsset.name
  Invoke-WebRequest -UseBasicParsing -Uri $zipAsset.browser_download_url -OutFile $zip
  $sums = (Invoke-WebRequest -UseBasicParsing -Uri $sumAsset.browser_download_url).Content
  if ($sums -is [byte[]]) { $sums = [System.Text.Encoding]::UTF8.GetString($sums) }
  $expected = ($sums -split "`n" | Where-Object { $_ -match [regex]::Escape($zipAsset.name) } | Select-Object -First 1) -split '\s+' | Select-Object -First 1
  $actual = (Get-FileHash -Algorithm SHA512 -Path $zip).Hash
  if (-not $expected -or $actual -ne $expected.ToUpper()) { Remove-Item $zip; throw 'Empreinte SHA-512 de Caddy incorrecte : téléchargement refusé.' }
  $tmp = Join-Path $env:TEMP 'adark-caddy'
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  Copy-Item (Join-Path $tmp 'caddy.exe') $caddyExe -Force
  Remove-Item $zip, $tmp -Recurse -Force
  Write-Ok "Caddy $($rel.tag_name) installé (empreinte vérifiée)."
} else { Write-Ok 'Caddy déjà installé.' }

$caddyfile = Join-Path $CaddyDir 'Caddyfile'
$tpl = Get-Content (Join-Path $RepoRoot 'deploy\caddy\Caddyfile.template') -Raw
$conf = $tpl.Replace('{DOMAINE}', $state.domaine).Replace('{UPSTREAM}', "127.0.0.1:$AppPort").Replace('{LOGS}', ((Join-Path $CaddyDir 'logs') -replace '\\', '/'))
if ($email) { $conf = $conf.Replace('{EMAIL}', $email) } else { $conf = $conf -replace '(?s)^.*?\{\s*email \{EMAIL\}\s*\}\s*', '' }
[System.IO.File]::WriteAllText($caddyfile, $conf, (New-Object System.Text.UTF8Encoding($false)))
& $caddyExe validate --config $caddyfile --adapter caddyfile 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { & $caddyExe validate --config $caddyfile --adapter caddyfile; throw 'Configuration Caddy invalide.' }

# Lancement au démarrage, données (certificats) dans le dossier protégé.
$runner = Join-Path $CaddyDir 'lancer-caddy.cmd'
@"
@echo off
set XDG_DATA_HOME=$(Join-Path $CaddyDir 'data')
set XDG_CONFIG_HOME=$(Join-Path $CaddyDir 'data')
"$caddyExe" run --config "$caddyfile" --adapter caddyfile
"@ | Set-Content -Path $runner -Encoding ASCII
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$runner`"" -WorkingDirectory $CaddyDir
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $TaskCaddy -Action $action -Trigger (New-ScheduledTaskTrigger -AtStartup) -Principal $principal -Settings $settings -Force | Out-Null
Stop-ScheduledTask -TaskName $TaskCaddy -ErrorAction SilentlyContinue
Get-Process caddy -ErrorAction SilentlyContinue | Stop-Process -Force
Start-ScheduledTask -TaskName $TaskCaddy
Write-Ok 'Caddy lancé et démarrage automatique activé.'

# --- 3. Pare-feu ---
Write-Step 'Pare-feu Windows'
foreach ($p in @(80, 443)) {
  $name = "Adark Prime Video (HTTPS $p)"
  if (-not (Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Protocol TCP -LocalPort $p -Action Allow -Profile Any | Out-Null
  }
}
Write-Ok 'Ports 80 et 443 ouverts (Caddy uniquement y répond).'

# --- 4. Box Internet ---
$ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.PrefixOrigin -in @('Dhcp', 'Manual') -and $_.IPAddress -notmatch '^169\.' } |
    Select-Object -First 1).IPAddress
Write-Step 'À faire une seule fois sur la box Internet'
Write-Host "   Dans l'interface de la box (Freebox : mafreebox.freebox.fr, Livebox : 192.168.1.1," -ForegroundColor White
Write-Host '   SFR : 192.168.1.1, Bbox : mabbox.bytel.fr), rubrique « Redirection de ports » / « NAT » :' -ForegroundColor White
Write-Host "     • port 443 (TCP)  ->  $ip port 443" -ForegroundColor Cyan
Write-Host "     • port 80  (TCP)  ->  $ip port 80   (nécessaire au certificat HTTPS)" -ForegroundColor Cyan
Write-Host "   Ajoutez aussi un « bail DHCP statique » pour que ce PC garde l'adresse $ip." -ForegroundColor White
Read-Host "`nAppuyez sur Entrée une fois la redirection faite pour tester"

# --- 5. Vérification ---
Write-Step 'Vérification'
$public = try { (Invoke-RestMethod -UseBasicParsing -Uri 'https://api.ipify.org' -TimeoutSec 10).ToString().Trim() } catch { '' }
$resolved = try { (Resolve-DnsName -Name $state.domaine -Type A -ErrorAction Stop | Where-Object { $_.Type -eq 'A' } | Select-Object -First 1).IPAddress } catch { '' }
if ($public -and $resolved -and $public -ne $resolved) {
  Write-Host "   ⚠ $($state.domaine) pointe vers $resolved mais la box sort avec l'adresse $public (attendre quelques minutes ou corriger le DNS)." -ForegroundColor DarkYellow
} elseif ($resolved) { Write-Ok "$($state.domaine) pointe bien vers la box ($resolved)." }
$ok = $false
for ($i = 0; $i -lt 12 -and -not $ok; $i++) {
  try { $ok = (Invoke-WebRequest -UseBasicParsing -Uri "https://$($state.domaine)/healthz" -TimeoutSec 10).StatusCode -eq 200 } catch { Start-Sleep -Seconds 10 }
}
Write-Host ''
Write-Host '   =============================================' -ForegroundColor DarkYellow
if ($ok) {
  Write-Host '   Accès extérieur actif !' -ForegroundColor Green
  Write-Host "   Adresse à donner à la famille : https://$($state.domaine)"
  Write-Host "   Applis TV / mobiles Jellyfin   : https://$($state.domaine)/jf"
} else {
  Write-Host '   Le test depuis Internet n''a pas abouti.' -ForegroundColor DarkYellow
  Write-Host '   Causes fréquentes : redirection de ports absente, box en IP partagée (CGNAT),'
  Write-Host '   ou certificat en cours d''obtention (réessayez dans 5 minutes).'
  Write-Host "   Journal de Caddy : $(Join-Path $CaddyDir 'logs')"
  Write-Host '   Guide : docs\acces-exterieur.md'
}
Write-Host '   =============================================' -ForegroundColor DarkYellow
Read-Host "`nAppuyez sur Entrée pour fermer"
