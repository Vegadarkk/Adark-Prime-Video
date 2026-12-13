@echo off
rem Lance l'installation du serveur Adark Prime Video (droits administrateur demandés).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\windows\Installer-Serveur.ps1" %*
