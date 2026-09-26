@echo off
echo Pobieranie plikow bota...
curl -L -s https://githubusercontent.com -o bot5-4.js
curl -L -s https://githubusercontent.com -o package.json
curl -L -s https://githubusercontent.com -o pyproject.toml
curl -L -s https://githubusercontent.com -o config.json

echo Instalowanie bibliotek Python...
pip install .

echo Instalowanie bibliotek Node.js...
npm install

echo Gotowe! Wszystko zostalo zainstalowane bezpośrednio.
del zainstaluj.bat
