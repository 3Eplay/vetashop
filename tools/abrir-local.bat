@echo off
rem Abre VetaShop en http://127.0.0.1:8099 con el servidor local (server.py).
rem Hace falta Python 3 instalado. Para cerrar, cerra esta ventana.
cd /d "%~dp0.."
start "" "http://127.0.0.1:8099/"
where py >nul 2>nul && (py -3 server.py) || (python server.py)
pause
