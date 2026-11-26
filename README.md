# VAPOR-LL(1) // Visualizador Sintáctico Predictivo
> **Lenguajes y Autómatas I** // Instituto Tecnológico de Pachuca  
> **Estética:** Retro-futurista Vaporwave / Outrun / Antigravity

---

## ⚡ Descripción del Proyecto
**VAPOR-LL(1)** es una aplicación web interactiva, moderna y profesional diseñada para el aprendizaje, experimentación y análisis visual de gramáticas libres de contexto mediante la técnica de **Análisis Sintáctico Predictivo No Recursivo LL(1)**.

Combina una arquitectura robusta de compiladores con una interfaz gráfica basada en la estética **Vaporwave / Outrun retro-futurista** (paleta de noche profunda, efectos de resplandor neón en cyan eléctrico `#00f5d4`, magenta neón `#ff2a85`, púrpura synth `#9b5de5` y dorado retro `#fee440`, cuadrícula 3D en perspectiva, fuentes *Orbitron* y *Fira Code*, y síntesis de audio retro interactiva).

---

## 🎯 Características Principales
1. **Entrada Flexible de Gramática:**
   - Soporte para operadores `->`, `→`, alternancias `|`, símbolo vacío `ε` (`epsilon`), y no terminales con primas como `E'`, `T'`.
   - Botones de inserción rápida para símbolos especiales.
2. **Selector de Ejemplos Precargados:**
   - **Ejemplo 1 (Expresiones Aritméticas):** Expresiones estándar con precedencia suma/multiplicación y paréntesis `( id + id ) * id`.
   - **Ejemplo 2 (Cadenas balanceadas aⁿbⁿ):** `S -> a S b | ε` con pruebas para `ab`, `aabb`, `aaabbb`, y errores de desbalance.
   - **Ejemplo 3 (Gramática con Conflicto LL(1)):** `S -> a S b | a S | c` para comprobar la detección algorítmica de conflictos FIRST/FIRST.
3. **Clasificación Automática de Símbolos:**
   - Insignias luminosas de $V_N$ (No Terminales), $V_T$ (Terminales), Símbolo Inicial $S$ y Marcador de Fin `$`.
4. **Conjuntos FIRST y FOLLOW:**
   - Cálculo algorítmico iterativo hasta punto fijo.
   - Tabla clara con producciones numeradas.
5. **Detección Automática de Conflictos LL(1):**
   - Identificación de colisiones en la matriz $M[A, a]$ (FIRST/FIRST, FIRST/FOLLOW, recursividad izquierda).
   - Banner de advertencia detallado con el motivo exacto de la falla.
6. **Matriz Predictiva M[A, a]:**
   - Tabla de análisis completa con resaltado dinámico de la celda en consulta durante la simulación.
7. **Simulador de Análisis Paso a Paso:**
   - Controles interactivos: **Paso Anterior**, **Paso Siguiente**, **Ejecutar Todo**, **Auto-Play** (con control de velocidad en milisegundos) y **Reiniciar**.
   - **Visualizador gráfico de la Pila Sintáctica** (inspección de elementos apilados y desapilados).
   - Tabla de trazabilidad con columnas: Paso #, Pila ($), Entrada Pendiente ($), Acción / Producción y Referencia a Celda.
   - **Veredicto Final Prominente:** Banners en cyan neón (**ACEPTADA**) o magenta neón (**RECHAZADA**) con diagnóstico preciso de la causa.

---

## 📁 Arquitectura Modular del Código
- `index.html`: Estructura semántica, paneles glassmorphism y elementos visuales.
- `styles.css`: Sistema de diseño Vaporwave, animaciones neón, perspectiva 3D y tipografías.
- `grammarEngine.js`: Motor analítico de gramáticas, cálculo de FIRST, FOLLOW y construcción de matriz $M[A, a]$.
- `ll1Parser.js`: Tokenizador inteligente y simulador de pila paso a paso con manejo de estados.
- `uiRenderer.js`: Renderizador dinámico de insignias, matrices, pila gráfica, trazas y veredictos.
- `app.js`: Orquestador principal de eventos, máquina de estados de simulación y efectos de audio synth.
- `iniciar.bat`: Script de inicio rápido de servidor local en Windows.

---

## 🚀 Cómo Ejecutar la Aplicación

### Opción 1 (Recomendada con servidor local):
Haz doble clic sobre el archivo **`iniciar.bat`** o ejecuta en tu terminal en la carpeta del proyecto:
```bash
python -m http.server 8000
```
Luego abre tu navegador en:
```
http://localhost:8000
```

---

## 🎓 Créditos Académicos
- **Institución:** Instituto Tecnológico de Pachuca
- **Alumnos:**
  - Fernando Vidal Delgado (`23200905`)
  - Jordan Vicente Vite Gomez (`23200908`)
- **Catedrático:** Mtro. Diego David Pérez Spíndola
- **Asignatura:** Lenguajes y Autómatas I

> `Instituto Tecnológico de Pachuca | Alumnos: Fernando Vidal Delgado (23200905) y Jordan Vicente Vite Gomez (23200908) | Catedrático: Mtro. Diego David Pérez Spíndola | Asignatura: Lenguajes y Autómatas I`
