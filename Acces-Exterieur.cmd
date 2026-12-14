@echo off
rem Ouvre Adark Prime Video depuis l'exterieur en HTTPS (droits administrateur demandes).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\windows\Activer-Acces-Exterieur.ps1" %*
