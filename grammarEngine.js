/**
 * VAPOR-LL(1) // Motor Gramatical
 * Cálculo de Símbolos, Producciones, FIRST, FOLLOW y Detección de Conflictos LL(1).
 */

export const EPSILON = 'ε';
export const END_MARKER = '$';

export class GrammarEngine {
  constructor(grammarText) {
    this.rawText = grammarText;
    this.productions = [];        // { id, lhs, rhs: [symbols], raw }
    this.nonTerminals = [];       // [string]
    this.terminals = [];          // [string]
    this.startSymbol = null;      // string
    this.firstSets = new Map();   // symbol -> Set<string>
    this.followSets = new Map();  // nonTerminal -> Set<string>
    this.parseTable = new Map();  // 'A#a' -> [productions]
    this.conflicts = [];          // [{ nonTerminal, terminal, productions, type, description }]
    this.isLL1 = true;
    this.parseErrors = [];

    this.process();
  }

  process() {
    this.parseGrammar();
    if (this.productions.length === 0) {
      this.isLL1 = false;
      return;
    }
    this.classifySymbols();
    this.computeFirstSets();
    this.computeFollowSets();
    this.buildParseTable();
  }

  /**
   * Parsea el texto de la gramática admitiendo:
   * ->, →, :, ::=
   * alternativas separadas por |
   * epsilon expresado como ε, epsilon, EPSILON, o vacío
   * identificadores con comillas o primas como E', T', etc.
   */
  parseGrammar() {
    const lines = this.rawText.split('\n');
    let prodCounter = 1;
    const rawProductions = [];

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      let line = lines[lineNum].trim();
      // Ignorar comentarios que comiencen con // o #
      if (!line || line.startsWith('//') || line.startsWith('#')) continue;

      // Buscar el separador de producción: ->, →, ::=, :
      let arrowMatch = line.match(/\s*(->|→|::=|:)\s*/);
      if (!arrowMatch) {
        this.parseErrors.push(`Línea ${lineNum + 1}: No se encontró operador de asignación (-> o →).`);
        continue;
      }

      const lhs = line.substring(0, arrowMatch.index).trim();
      const rhsPart = line.substring(arrowMatch.index + arrowMatch[0].length).trim();

      if (!lhs) {
        this.parseErrors.push(`Línea ${lineNum + 1}: El lado izquierdo (No Terminal) no puede estar vacío.`);
        continue;
      }

      // El primer LHS encontrado es el símbolo inicial
      if (!this.startSymbol) {
        this.startSymbol = lhs;
      }

      // Dividir alternativas por |
      const alternatives = rhsPart.split('|');
      for (const alt of alternatives) {
        const trimmedAlt = alt.trim();
        rawProductions.push({
          lhs,
          rawRhs: trimmedAlt,
          lineNum: lineNum + 1
        });
      }
    }

    // Identificar todos los LHS como No Terminales conocidos
    const knownNonTerminals = new Set();
    for (const p of rawProductions) {
      knownNonTerminals.add(p.lhs);
    }
    this.nonTerminals = Array.from(knownNonTerminals);

    // Tokenizar cada RHS
    for (const rawP of rawProductions) {
      const symbols = this.tokenizeRHS(rawP.rawRhs, knownNonTerminals);
      const prodObj = {
        id: prodCounter++,
        lhs: rawP.lhs,
        rhs: symbols,
        raw: `${rawP.lhs} -> ${symbols.join(' ')}`
      };
      this.productions.push(prodObj);
    }
  }

  /**
   * Tokeniza el lado derecho considerando espacios o cadenas compactas
   * Respeta palabras clave completas como 'int', 'float', 'char', 'id'
   */
  tokenizeRHS(rhsStr, knownNTs) {
    if (!rhsStr) {
      return [EPSILON];
    }
    const cleanStr = rhsStr.trim();
    if (!cleanStr || cleanStr === 'ε' || cleanStr.toLowerCase() === 'epsilon' || cleanStr.toLowerCase() === 'null') {
      return [EPSILON];
    }

    // Si tiene espacios definidos explícitamente, separar directamente por espacios en blanco
    if (/\s+/.test(cleanStr)) {
      const tokens = cleanStr.split(/\s+/).filter(t => t.length > 0);
      return tokens.map(t => (t === 'ε' || t.toLowerCase() === 'epsilon' || t.toLowerCase() === 'null') ? EPSILON : t);
    }

    // Si no tiene espacios internos:
    // 1. Si es un identificador alfanumérico (ej. 'int', 'float', 'char', 'id', 'num', 'val')
    //    y no contiene ningún No Terminal conocido dentro de él, es un terminal multi-carácter unívoco
    const isAlphanumericWord = /^[a-zA-Z0-9_']+$/.test(cleanStr);
    const containsKnownNT = Array.from(knownNTs).some(nt => cleanStr.includes(nt));
    if (isAlphanumericWord && !containsKnownNT) {
      return [cleanStr];
    }

    // 2. Si contiene No Terminales conocidos o símbolos compactos (ej. 'aSb', 'E+T', etc.)
    const tokens = [];
    let i = 0;
    const sortedNTs = Array.from(knownNTs).sort((a, b) => b.length - a.length);

    while (i < cleanStr.length) {
      // Chequear ε
      if (cleanStr.startsWith('ε', i)) {
        tokens.push(EPSILON);
        i += 1;
        continue;
      }
      if (cleanStr.substring(i, i + 7).toLowerCase() === 'epsilon') {
        tokens.push(EPSILON);
        i += 7;
        continue;
      }

      // Chequear si coincide con algún No Terminal conocido en esta posición
      let matchedNT = null;
      for (const nt of sortedNTs) {
        if (cleanStr.startsWith(nt, i)) {
          matchedNT = nt;
          break;
        }
      }
      if (matchedNT) {
        tokens.push(matchedNT);
        i += matchedNT.length;
        continue;
      }

      // Símbolo individual o delimitador
      tokens.push(cleanStr[i]);
      i += 1;
    }

    return tokens.length > 0 ? tokens : [EPSILON];
  }

  classifySymbols() {
    const termSet = new Set();
    const ntSet = new Set(this.nonTerminals);

    for (const prod of this.productions) {
      for (const rawSym of prod.rhs) {
        const sym = (rawSym || '').trim();
        if (sym && sym !== EPSILON && !ntSet.has(sym)) {
          termSet.add(sym);
        }
      }
    }

    // Ordenar terminales para consistencia de presentación
    this.terminals = Array.from(termSet).sort((a, b) => {
      return a.localeCompare(b);
    });
  }

  /**
   * Cálculo de FIRST para cada símbolo individual
   */
  computeFirstSets() {
    for (const nt of this.nonTerminals) {
      this.firstSets.set(nt, new Set());
    }
    for (const t of this.terminals) {
      this.firstSets.set(t, new Set([t]));
    }
    this.firstSets.set(EPSILON, new Set([EPSILON]));

    let changed = true;
    while (changed) {
      changed = false;

      for (const prod of this.productions) {
        const A = prod.lhs;
        const currentFirstA = this.firstSets.get(A);
        const prevSize = currentFirstA.size;

        if (prod.rhs.length === 1 && prod.rhs[0] === EPSILON) {
          currentFirstA.add(EPSILON);
        } else {
          let allDeriveEpsilon = true;
          for (const sym of prod.rhs) {
            const symFirst = this.firstSets.get(sym) || new Set([sym]);

            for (const item of symFirst) {
              if (item !== EPSILON) {
                currentFirstA.add(item);
              }
            }

            if (!symFirst.has(EPSILON)) {
              allDeriveEpsilon = false;
              break;
            }
          }

          if (allDeriveEpsilon) {
            currentFirstA.add(EPSILON);
          }
        }

        if (currentFirstA.size > prevSize) {
          changed = true;
        }
      }
    }
  }

  /**
   * Cálculo de FIRST para una secuencia de símbolos α = X1 X2 ... Xk
   */
  computeFirstOfSequence(sequence) {
    const result = new Set();
    if (!sequence || sequence.length === 0 || (sequence.length === 1 && sequence[0] === EPSILON)) {
      result.add(EPSILON);
      return result;
    }

    let allDeriveEpsilon = true;
    for (const sym of sequence) {
      const symFirst = this.firstSets.get(sym) || new Set([sym]);
      for (const item of symFirst) {
        if (item !== EPSILON) {
          result.add(item);
        }
      }
      if (!symFirst.has(EPSILON)) {
        allDeriveEpsilon = false;
        break;
      }
    }

    if (allDeriveEpsilon) {
      result.add(EPSILON);
    }
    return result;
  }

  /**
   * Cálculo de FOLLOW para cada No Terminal
   */
  computeFollowSets() {
    for (const nt of this.nonTerminals) {
      this.followSets.set(nt, new Set());
    }

    // Regla 1: Colocar $ en FOLLOW(Símbolo Inicial)
    if (this.startSymbol && this.followSets.has(this.startSymbol)) {
      this.followSets.get(this.startSymbol).add(END_MARKER);
    }

    let changed = true;
    const ntSet = new Set(this.nonTerminals);

    while (changed) {
      changed = false;

      for (const prod of this.productions) {
        const A = prod.lhs;
        const followA = this.followSets.get(A);
        const rhs = prod.rhs;

        for (let i = 0; i < rhs.length; i++) {
          const B = rhs[i];
          if (!ntSet.has(B)) continue; // Solo nos interesan los no terminales

          const followB = this.followSets.get(B);
          const prevSize = followB.size;

          // Secuencia posterior: beta = rhs[i+1 ... n]
          const beta = rhs.slice(i + 1);
          const firstBeta = this.computeFirstOfSequence(beta);

          // Regla 2: Todo símbolo en FIRST(beta) excepto ε se agrega a FOLLOW(B)
          for (const sym of firstBeta) {
            if (sym !== EPSILON) {
              followB.add(sym);
            }
          }

          // Regla 3: Si beta es vacío o deriva en ε, todo FOLLOW(A) entra en FOLLOW(B)
          if (firstBeta.has(EPSILON) || beta.length === 0) {
            for (const sym of followA) {
              followB.add(sym);
            }
          }

          if (followB.size > prevSize) {
            changed = true;
          }
        }
      }
    }
  }

  /**
   * Construcción de la Tabla de Análisis Predictivo M[A, a]
   */
  buildParseTable() {
    this.parseTable.clear();
    this.conflicts = [];
    this.isLL1 = true;

    // Inicializar entradas para cada par (A, a)
    const allTerminals = [...this.terminals, END_MARKER];
    for (const A of this.nonTerminals) {
      for (const a of allTerminals) {
        this.parseTable.set(`${A}#${a}`, []);
      }
    }

    // Llenar tabla según las reglas de construcción LL(1)
    for (const prod of this.productions) {
      const A = prod.lhs;
      const alpha = prod.rhs;
      const firstAlpha = this.computeFirstOfSequence(alpha);

      // Regla 1: Para cada terminal a en FIRST(alpha), agregar A -> alpha en M[A, a]
      for (const a of firstAlpha) {
        if (a !== EPSILON) {
          const key = `${A}#${a}`;
          const currentList = this.parseTable.get(key) || [];
          if (!currentList.some(p => p.id === prod.id)) {
            currentList.push(prod);
          }
          this.parseTable.set(key, currentList);
        }
      }

      // Regla 2: Si ε está en FIRST(alpha), para cada b en FOLLOW(A) (incluyendo $),
      // agregar A -> alpha en M[A, b]
      if (firstAlpha.has(EPSILON)) {
        const followA = this.followSets.get(A) || new Set();
        for (const b of followA) {
          const key = `${A}#${b}`;
          const currentList = this.parseTable.get(key) || [];
          if (!currentList.some(p => p.id === prod.id)) {
            currentList.push(prod);
          }
          this.parseTable.set(key, currentList);
        }
      }
    }

    // Detectar y clasificar conflictos
    for (const A of this.nonTerminals) {
      for (const a of allTerminals) {
        const key = `${A}#${a}`;
        const prods = this.parseTable.get(key) || [];
        if (prods.length > 1) {
          this.isLL1 = false;
          const conflictType = this.diagnoseConflict(A, a, prods);
          this.conflicts.push({
            nonTerminal: A,
            terminal: a,
            productions: prods,
            type: conflictType.name,
            description: conflictType.description
          });
        }
      }
    }
  }

  /**
   * Diagnostica el tipo específico de conflicto LL(1)
   */
  diagnoseConflict(A, a, prods) {
    const hasEpsilon = prods.some(p => p.rhs.length === 1 && p.rhs[0] === EPSILON);
    const hasLeftRecursion = prods.some(p => p.rhs[0] === A);

    if (hasLeftRecursion) {
      return {
        name: 'Recursividad por la Izquierda',
        description: `La producción directa '${A} -> ${A}...' causa ambigüedad en el análisis predictivo hacia adelante.`
      };
    }
    if (hasEpsilon) {
      return {
        name: 'Conflicto FIRST / FOLLOW',
        description: `Existe colisión entre una producción que deriva en vacío (ε) colocada por FOLLOW(${A}) y otra que contiene a '${a}' en FIRST.`
      };
    }
    return {
      name: 'Conflicto FIRST / FIRST',
      description: `Múltiples alternativas para '${A}' comparten el símbolo '${a}' en sus respectivos conjuntos FIRST (Falta de factorización a la izquierda).`
    };
  }

  getTableEntry(nonTerminal, terminal) {
    return this.parseTable.get(`${nonTerminal}#${terminal}`) || [];
  }
}
