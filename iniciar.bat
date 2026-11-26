@echo off
title VAPOR-LL(1) // Visualizador Sintactico Predictivo
cls
echo =========================================================================
echo    VAPOR-LL(1) // VISUALIZADOR SINTACTICO PREDICTIVO
echo    Lenguajes y Automatas I - Instituto Tecnologico de Pachuca
echo =========================================================================
echo.
echo Iniciando servidor HTTP local en http://localhost:8000 ...
echo Abriendo aplicacion en tu navegador predeterminado...
echo.
start "" http://localhost:8000
python -m http.server 8000
pause
