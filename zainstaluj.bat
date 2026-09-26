@echo off
title Instalator BotSpammer
echo [1/3] Automatyczne pobieranie wszystkich plikow z GitHuba...
powershell -Command "$r = Invoke-RestMethod https://github.com; foreach($f in $r){ if($f.type -eq 'file'){ Invoke-WebRequest -Uri $f.download_url -OutFile $f.name } }"

echo [2/3] Instalowanie zaleznosci Python (requests, botmine)...
pip install .

echo [3/3] Instalowanie zaleznosci Node.js (mineflayer, canvas)...
call npm install

echo ===================================================
echo Sukces! Wszystkie pliki pobrane i zainstalowane automatycznie.
echo ===================================================
pause
