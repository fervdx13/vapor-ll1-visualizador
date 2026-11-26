/**
 * VAPOR-LL(1) // Simulador de Análisis Sintáctico Predictivo
 * Control paso a paso, trazabilidad completa, inspección de pila y veredicto.
 */

import { EPSILON, END_MARKER } from './grammarEngine.js';

export class LL1ParserSimulator {
  constructor(grammarEngine) {
    this.engine = grammarEngine;
  }

  /**
   * Tokeniza la cadena de entrada del usuario en base a los terminales de la gramática.
   * Aplica Maximal Munch (coincidencia más larga) con símbolos limpios de VT.
   * Soporta entradas continuas ("aaabbb"), con espacios ("id + id * id", "float id ;") y delimitadores ("(id+id)*id").
   */
  tokenizeInput(inputStr) {
    const raw = (inputStr || '').trim();
    if (!raw) {
      return { tokens: [], error: 'La cadena de entrada no puede estar vacía.' };
    }

    // Limpiar terminales de VT: sin comillas periféricas ni espacios, omitiendo épsilon
    const cleanTerminals = Array.from(new Set(
      (this.engine.terminals || [])
        .map(t => (typeof t === 'string' ? t.trim().replace(/^['"]|['"]$/g, '') : String(t)))
        .filter(t => t.length > 0 && t !== EPSILON)
    ));

    if (cleanTerminals.length === 0) {
      return { tokens: [], error: 'El conjunto de terminales (VT) de la gramática está vacío.' };
    }

    // Ordenar terminales por longitud decreciente para aplicar Maximal Munch riguroso
    const sortedTerminals = cleanTerminals.sort((a, b) => b.length - a.length);
    const tokens = [];
    let i = 0;

    while (i < raw.length) {
      // Omitir cualquier espacio en blanco
      if (/\s/.test(raw[i])) {
        i++;
        continue;
      }

      // Buscar el terminal de mayor longitud que coincida exactamente a partir de la posición i
      let matchedTerminal = null;
      for (const t of sortedTerminals) {
        if (raw.startsWith(t, i)) {
          matchedTerminal = t;
          break; // Como están ordenados por longitud descendente, la primera coincidencia es la más larga
        }
      }

      if (matchedTerminal !== null) {
        tokens.push(matchedTerminal);
        i += matchedTerminal.length;
      } else {
        return {
          tokens: [],
          error: `Símbolo o token no reconocido en la posición ${i + 1}: '${raw[i]}'. No pertenece al conjunto VT.`
        };
      }
    }

    if (tokens.length === 0) {
      return { tokens: [], error: 'No se encontraron tokens válidos en la entrada.' };
    }

    return { tokens, error: null };
  }

  /**
   * Genera la traza paso a paso completa del análisis sintáctico LL(1).
   * Devuelve un objeto con la lista de pasos y el veredicto final.
   */
  simulate(inputTokens) {
    if (!this.engine.startSymbol) {
      return {
        success: false,
        steps: [],
        verdict: {
          status: 'REJECTED',
          title: 'ERROR EN GRAMÁTICA',
          message: 'No existe un símbolo inicial definido en la gramática.'
        }
      };
    }

    const steps = [];
    const stack = [END_MARKER, this.engine.startSymbol];
    const inputBuffer = [...inputTokens, END_MARKER];
    let ip = 0; // Puntero de lectura en inputBuffer
    const maxSteps = 500; // Guarda de seguridad contra bucles infinitos
    let stepCount = 1;

    let isFinished = false;
    let verdict = null;

    while (!isFinished && stepCount <= maxSteps) {
      const top = stack[stack.length - 1];
      const currentToken = inputBuffer[ip];
      const remainingInput = inputBuffer.slice(ip);

      // Snapshot del estado actual previo a la acción
      const currentStep = {
        stepNumber: stepCount,
        stackSnapshot: [...stack],
        stackDisplay: stack.join(' '),
        inputSnapshot: remainingInput,
        inputDisplay: remainingInput.join(' '),
        topOfStack: top,
        currentToken: currentToken,
        action: '',
        actionType: 'NORMAL',
        cellConsulted: null,
        productionApplied: null,
        status: 'RUNNING'
      };

      // CASO 1: Éxito total: Pila = $ y Entrada = $
      if (top === END_MARKER && currentToken === END_MARKER) {
        currentStep.action = '¡ACEPTACIÓN! Pila vacía ($) y fin de entrada alcanzado exitosamente.';
        currentStep.actionType = 'ACCEPTED';
        currentStep.status = 'ACCEPTED';
        steps.push(currentStep);
        isFinished = true;
        verdict = {
          status: 'ACCEPTED',
          title: 'CADENA ACEPTADA [SINTAXIS CORRECTA]',
          message: `La cadena fue generada exitosamente por la gramática en ${stepCount} derivaciones.`,
          totalSteps: stepCount
        };
        break;
      }

      // CASO 2: Coincidencia de terminales en el tope de la pila
      if (top === currentToken) {
        currentStep.action = `Emparejar terminal '${currentToken}' (Match en tope de pila).`;
        currentStep.actionType = 'MATCH';
        steps.push(currentStep);
        stack.pop();
        ip++;
        stepCount++;
        continue;
      }

      // CASO 3: Discrepancia de terminales (Tope es terminal pero no coincide con token actual)
      if (this.engine.terminals.includes(top)) {
        currentStep.action = `ERROR: Discrepancia de terminal. Se esperaba '${top}', pero se encontró '${currentToken}'.`;
        currentStep.actionType = 'REJECTED';
        currentStep.status = 'REJECTED';
        steps.push(currentStep);
        isFinished = true;
        verdict = {
          status: 'REJECTED',
          title: 'CADENA RECHAZADA [DISCREPANCIA SINTÁCTICA]',
          message: `Fallo de coincidencia en el paso ${stepCount}: El analizador esperaba el terminal '${top}', pero la entrada contiene '${currentToken}'.`,
          totalSteps: stepCount
        };
        break;
      }

      // CASO 4: Pila vacía antes de tiempo (Tope es $ pero aún quedan tokens en la entrada)
      if (top === END_MARKER && currentToken !== END_MARKER) {
        currentStep.action = `ERROR: La pila se vació ($) prematuramente mientras aún quedaba entrada por consumir ('${currentToken}').`;
        currentStep.actionType = 'REJECTED';
        currentStep.status = 'REJECTED';
        steps.push(currentStep);
        isFinished = true;
        verdict = {
          status: 'REJECTED',
          title: 'CADENA RECHAZADA [ENTRADA RESIDUAL]',
          message: `La derivación concluyó antes de agotar la entrada. Símbolos sobrantes a partir de '${currentToken}'.`,
          totalSteps: stepCount
        };
        break;
      }

      // CASO 5: El tope es un No Terminal (A) -> Consultar matriz M[A, currentToken]
      if (this.engine.nonTerminals.includes(top)) {
        currentStep.cellConsulted = { row: top, col: currentToken };
        const prods = this.engine.getTableEntry(top, currentToken);

        if (!prods || prods.length === 0) {
          currentStep.action = `ERROR: Celda M[${top}, ${currentToken}] vacía. No existe producción válida para este par.`;
          currentStep.actionType = 'REJECTED';
          currentStep.status = 'REJECTED';
          steps.push(currentStep);
          isFinished = true;
          verdict = {
            status: 'REJECTED',
            title: 'CADENA RECHAZADA [CELDA VACÍA / ERROR]',
            message: `Transición no permitida: No hay producción en M[${top}, ${currentToken}] para continuar derivando.`,
            totalSteps: stepCount
          };
          break;
        }

        if (prods.length > 1) {
          const prodsStr = prods.map(p => p.raw).join(' | ');
          currentStep.action = `ERROR: Conflicto en celda M[${top}, ${currentToken}]: Múltiples producciones (${prodsStr}).`;
          currentStep.actionType = 'REJECTED';
          currentStep.status = 'REJECTED';
          steps.push(currentStep);
          isFinished = true;
          verdict = {
            status: 'REJECTED',
            title: 'ANÁLISIS DETENIDO [CONFLICTO NO LL(1)]',
            message: `Conflicto de indeterminismo en M[${top}, ${currentToken}]. La gramática no es LL(1) válida.`,
            totalSteps: stepCount
          };
          break;
        }

        // Exactamente una producción: Aplicar derivación
        const selectedProd = prods[0];
        currentStep.productionApplied = selectedProd.raw;
        currentStep.action = `Aplicar producción [${selectedProd.id}]: ${selectedProd.raw}`;
        currentStep.actionType = 'EXPAND';
        steps.push(currentStep);

        // Retirar No Terminal del tope de la pila
        stack.pop();

        // Si la producción no es épsilon, empujar símbolos del lado derecho en orden inverso
        if (!(selectedProd.rhs.length === 1 && selectedProd.rhs[0] === EPSILON)) {
          for (let i = selectedProd.rhs.length - 1; i >= 0; i--) {
            stack.push(selectedProd.rhs[i]);
          }
        }

        stepCount++;
        continue;
      }

      // Símbolo inesperado
      currentStep.action = `ERROR: Símbolo desconocido en el tope de pila: '${top}'.`;
      currentStep.actionType = 'REJECTED';
      steps.push(currentStep);
      isFinished = true;
      verdict = {
        status: 'REJECTED',
        title: 'CADENA RECHAZADA [ERROR INTERNO]',
        message: `Símbolo no identificado en la pila: '${top}'.`,
        totalSteps: stepCount
      };
      break;
    }

    if (stepCount > maxSteps && !isFinished) {
      verdict = {
        status: 'REJECTED',
        title: 'LÍMITE DE PASOS EXCEDIDO',
        message: 'La simulación excedió los 500 pasos permitidos. Es muy probable que la gramática contenga recursividad infinita o ciclos.',
        totalSteps: maxSteps
      };
    }

    return {
      success: verdict?.status === 'ACCEPTED',
      steps,
      verdict
    };
  }
}
