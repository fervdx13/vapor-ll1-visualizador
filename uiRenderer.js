/**
 * VAPOR-LL(1) // Renderizador de Interfaz y Efectos Visuales
 * Renderizado de insignias, tablas FIRST/FOLLOW, Matriz M[A,a], Pila visual y traza.
 */

import { EPSILON, END_MARKER } from './grammarEngine.js';

export class UIRenderer {
  constructor() {
    this.tableCellElements = new Map(); // 'A#a' -> HTMLElement
  }

  /**
   * Renderiza las insignias de clasificación de símbolos (VN, VT, S, $)
   */
  renderSymbols(engine) {
    const vnContainer = document.getElementById('vn-badges');
    const vtContainer = document.getElementById('vt-badges');
    const startSymbolContainer = document.getElementById('start-symbol-badge');

    if (!vnContainer || !vtContainer || !startSymbolContainer) return;

    // No Terminales VN
    if (engine.nonTerminals.length > 0) {
      vnContainer.innerHTML = engine.nonTerminals
        .map(nt => `<span class="badge badge-vn" title="No Terminal">${nt}</span>`)
        .join('');
    } else {
      vnContainer.innerHTML = `<span class="badge-empty">Ninguno detectado</span>`;
    }

    // Terminales VT
    if (engine.terminals.length > 0) {
      vtContainer.innerHTML = engine.terminals
        .map(t => `<span class="badge badge-vt" title="Terminal">${t}</span>`)
        .join('');
    } else {
      vtContainer.innerHTML = `<span class="badge-empty">Ninguno detectado</span>`;
    }

    // Símbolo Inicial y Marcador de Fin
    if (engine.startSymbol) {
      startSymbolContainer.innerHTML = `
        <span class="badge badge-start" title="Símbolo Inicial (Axioma)">S₀ = ${engine.startSymbol}</span>
        <span class="badge badge-end" title="Marcador Fin de Cadena">${END_MARKER}</span>
      `;
    } else {
      startSymbolContainer.innerHTML = `<span class="badge-empty">---</span>`;
    }
  }

  /**
   * Renderiza la lista de producciones numeradas
   */
  renderProductions(engine) {
    const container = document.getElementById('productions-list');
    if (!container) return;

    if (engine.productions.length === 0) {
      container.innerHTML = `<p class="empty-state">No hay producciones válidas cargadas.</p>`;
      return;
    }

    container.innerHTML = engine.productions
      .map(p => `
        <div class="prod-item">
          <span class="prod-id">#${p.id}</span>
          <span class="prod-lhs">${p.lhs}</span>
          <span class="prod-arrow">→</span>
          <span class="prod-rhs">${p.rhs.join(' ')}</span>
        </div>
      `)
      .join('');
  }

  /**
   * Renderiza la tabla de conjuntos FIRST y FOLLOW
   */
  renderFirstFollowTable(engine) {
    const tbody = document.getElementById('first-follow-tbody');
    if (!tbody) return;

    if (engine.nonTerminals.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">Sin datos disponibles.</td></tr>`;
      return;
    }

    tbody.innerHTML = engine.nonTerminals
      .map(nt => {
        const firstSet = Array.from(engine.firstSets.get(nt) || []);
        const followSet = Array.from(engine.followSets.get(nt) || []);

        const firstBadges = firstSet.length > 0
          ? firstSet.map(s => `<span class="set-badge ${s === EPSILON ? 'set-eps' : 'set-term'}">${s}</span>`).join(' ')
          : `<span class="set-empty">∅</span>`;

        const followBadges = followSet.length > 0
          ? followSet.map(s => `<span class="set-badge ${s === END_MARKER ? 'set-dollar' : 'set-term'}">${s}</span>`).join(' ')
          : `<span class="set-empty">∅</span>`;

        // Reglas asociadas a este No Terminal
        const relatedProds = engine.productions
          .filter(p => p.lhs === nt)
          .map(p => `[${p.id}] ${p.rhs.join(' ')}`)
          .join(' | ');

        return `
          <tr>
            <td class="nt-cell"><span class="badge badge-vn">${nt}</span></td>
            <td class="prods-cell"><code>${relatedProds}</code></td>
            <td class="set-cell">${firstBadges}</td>
            <td class="set-cell">${followBadges}</td>
          </tr>
        `;
      })
      .join('');
  }

  /**
   * Renderiza la sección de alertas de conflictos LL(1)
   */
  renderConflictAlerts(engine) {
    const alertBox = document.getElementById('conflict-alert-box');
    if (!alertBox) return;

    if (engine.isLL1) {
      alertBox.className = 'status-banner banner-success';
      alertBox.innerHTML = `
        <div class="banner-icon">✓</div>
        <div class="banner-body">
          <h4 class="banner-title">GRAMÁTICA LL(1) VÁLIDA // SIN CONFLICTOS</h4>
          <p class="banner-desc">Cada celda M[A, a] posee a lo sumo una producción unívoca. El análisis sintáctico determinista descendente es completamente viable.</p>
        </div>
      `;
      alertBox.classList.remove('hidden');
    } else {
      alertBox.className = 'status-banner banner-conflict';
      const conflictsListHtml = engine.conflicts.map(c => `
        <li class="conflict-item">
          <div class="conflict-header">
            <span class="conflict-loc">Celda M[ <strong>${c.nonTerminal}</strong>, <strong>'${c.terminal}'</strong> ]</span>
            <span class="conflict-tag">${c.type}</span>
          </div>
          <div class="conflict-prods">
            Colisión entre: ${c.productions.map(p => `<span class="prod-conflict-badge">[${p.id}] ${p.raw}</span>`).join(' ⚡ ')}
          </div>
          <div class="conflict-desc">${c.description}</div>
        </li>
      `).join('');

      alertBox.innerHTML = `
        <div class="banner-icon">⚠</div>
        <div class="banner-body">
          <h4 class="banner-title">CONFLICTO DETECTADO: GRAMÁTICA NO ES LL(1)</h4>
          <p class="banner-desc">Se encontraron <strong>${engine.conflicts.length} celda(s)</strong> con múltiples opciones de derivación, causando indeterminismo:</p>
          <ul class="conflicts-list">
            ${conflictsListHtml}
          </ul>
        </div>
      `;
      alertBox.classList.remove('hidden');
    }
  }

  /**
   * Renderiza la Matriz Predictiva M[A, a] con interactividad y detección de conflictos
   */
  renderParseTable(engine) {
    const tableContainer = document.getElementById('matrix-table-container');
    if (!tableContainer) return;

    this.tableCellElements.clear();

    if (engine.nonTerminals.length === 0) {
      tableContainer.innerHTML = `<p class="empty-state">No hay tabla que mostrar.</p>`;
      return;
    }

    const columns = [...engine.terminals, END_MARKER];

    let headerHtml = `<thead><tr><th class="matrix-corner">VN \\ VT</th>`;
    for (const col of columns) {
      headerHtml += `<th class="matrix-col-header ${col === END_MARKER ? 'col-dollar' : ''}">${col}</th>`;
    }
    headerHtml += `</tr></thead>`;

    let bodyHtml = `<tbody>`;
    for (const nt of engine.nonTerminals) {
      bodyHtml += `<tr><td class="matrix-row-header">${nt}</td>`;
      for (const col of columns) {
        const key = `${nt}#${col}`;
        const prods = engine.getTableEntry(nt, col);
        const cellId = `cell-${nt}-${col === END_MARKER ? 'DOLLAR' : encodeURIComponent(col)}`;

        let cellContent = '';
        let cellClass = 'matrix-cell';

        if (prods.length === 0) {
          cellContent = `<span class="cell-empty">—</span>`;
          cellClass += ' cell-blank';
        } else if (prods.length === 1) {
          const p = prods[0];
          cellContent = `<div class="cell-prod" title="${p.raw}"><span class="prod-num">#${p.id}</span> ${p.lhs} → ${p.rhs.join(' ')}</div>`;
          cellClass += ' cell-valid';
        } else {
          // Conflicto
          cellContent = prods.map(p => `
            <div class="cell-conflict-prod"><span class="prod-num">#${p.id}</span> ${p.lhs} → ${p.rhs.join(' ')}</div>
          `).join('');
          cellClass += ' cell-conflict-warning';
        }

        bodyHtml += `<td id="${cellId}" data-key="${key}" class="${cellClass}">${cellContent}</td>`;
      }
      bodyHtml += `</tr>`;
    }
    bodyHtml += `</tbody>`;

    tableContainer.innerHTML = `<div class="table-responsive"><table class="vapor-matrix">${headerHtml}${bodyHtml}</table></div>`;

    // Cachear referencias DOM directas a cada celda de la matriz M[A, a]
    tableContainer.querySelectorAll('td[data-key]').forEach(td => {
      this.tableCellElements.set(td.getAttribute('data-key'), td);
    });
  }

  /**
   * Resalta dinámicamente la celda activa que el parser está consultando
   */
  highlightMatrixCell(nonTerminal, terminal) {
    // Quitar resaltados previos
    for (const el of this.tableCellElements.values()) {
      el.classList.remove('cell-active-pulse');
    }

    if (!nonTerminal || !terminal) return;

    const key = `${nonTerminal}#${terminal}`;
    const targetCell = this.tableCellElements.get(key);
    if (targetCell) {
      targetCell.classList.add('cell-active-pulse');
      targetCell.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }

  /**
   * Renderiza el estado visual gráfico de la Pila Sintáctica
   */
  renderVisualStack(stackSnapshot) {
    const container = document.getElementById('visual-stack-elements');
    const countBadge = document.getElementById('stack-count-badge');
    if (!container) return;

    if (!stackSnapshot || stackSnapshot.length === 0) {
      container.innerHTML = `<span class="empty-stack">[ PILA VACÍA ]</span>`;
      if (countBadge) countBadge.textContent = '0 elem';
      return;
    }

    if (countBadge) countBadge.textContent = `${stackSnapshot.length} elem`;

    // stackSnapshot tiene el fondo al principio (índice 0 = '$') y el tope al final (stackSnapshot.length - 1)
    const elementsHtml = stackSnapshot.map((sym, index) => {
      const isTop = index === stackSnapshot.length - 1;
      const isBottom = index === 0;

      let symTypeClass = 'stack-sym-normal';
      if (sym === END_MARKER) symTypeClass = 'stack-sym-dollar';
      else if (sym.match(/^[A-Z]/)) symTypeClass = 'stack-sym-nt';
      else symTypeClass = 'stack-sym-t';

      return `
        <div class="stack-token-box ${isTop ? 'stack-top-active' : ''} ${symTypeClass}" title="${isTop ? 'Tope de Pila' : (isBottom ? 'Fondo de Pila' : '')}">
          <span class="stack-sym-text">${sym}</span>
          ${isTop ? '<span class="stack-top-badge">TOPE ▾</span>' : ''}
          ${isBottom ? '<span class="stack-bottom-badge">FONDO</span>' : ''}
        </div>
      `;
    }).reverse().join(''); // Invertir para mostrar el tope arriba de manera natural

    container.innerHTML = elementsHtml;
  }

  /**
   * Renderiza la tabla completa de trazabilidad paso a paso, diferenciando pasos pasados,
   * el paso actual activo y los pasos futuros aún pendientes.
   */
  renderTraceTable(steps, currentStepIdx = 0, onRowClick = null) {
    const tbody = document.getElementById('trace-table-tbody');
    if (!tbody) return;

    if (!steps || steps.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">Introduce una cadena válida para inicializar el trazado paso a paso.</td></tr>`;
      return;
    }

    tbody.innerHTML = steps.map((s, idx) => {
      const isCurrent = idx === currentStepIdx;
      const isPast = idx < currentStepIdx;
      const isFuture = idx > currentStepIdx;

      let rowClass = 'trace-row-item';
      if (isCurrent) rowClass += ' trace-row-active';
      else if (isPast) rowClass += ' trace-row-past';
      else if (isFuture) rowClass += ' trace-row-future';

      let actionBadgeClass = 'badge-action-default';
      if (s.actionType === 'MATCH') actionBadgeClass = 'badge-action-match';
      else if (s.actionType === 'EXPAND') actionBadgeClass = 'badge-action-expand';
      else if (s.actionType === 'ACCEPTED') actionBadgeClass = 'badge-action-accept';
      else if (s.actionType === 'REJECTED') actionBadgeClass = 'badge-action-reject';

      let statusPill = '';
      if (isCurrent) {
        statusPill = '<span class="trace-status-pill pill-active">ACTUAL ▶</span>';
      } else if (isPast) {
        statusPill = '<span class="trace-status-pill pill-done">✓</span>';
      } else {
        statusPill = '<span class="trace-status-pill pill-wait">⏳</span>';
      }

      return `
        <tr id="trace-step-row-${idx}" class="${rowClass}" data-step-idx="${idx}" title="Clic para saltar al paso ${s.stepNumber}">
          <td class="step-num-col">
            <span class="step-badge ${isCurrent ? 'step-badge-pulse' : ''}">${s.stepNumber}</span>
            ${statusPill}
          </td>
          <td class="stack-trace-col">
            <code>${s.stackDisplay}</code>
          </td>
          <td class="input-trace-col">
            <code>${s.inputDisplay}</code>
          </td>
          <td class="action-trace-col">
            <span class="action-badge ${actionBadgeClass}">${s.action}</span>
          </td>
          <td class="matrix-ref-col">
            ${s.cellConsulted ? `<span class="matrix-cell-ref">M[${s.cellConsulted.row}, '${s.cellConsulted.col}']</span>` : '<span class="text-dim">—</span>'}
          </td>
        </tr>
      `;
    }).join('');

    // Permitir clic en cualquier fila para inspeccionar directamente ese paso
    if (typeof onRowClick === 'function') {
      tbody.querySelectorAll('.trace-row-item').forEach(tr => {
        tr.addEventListener('click', () => {
          const clickedIdx = parseInt(tr.getAttribute('data-step-idx'), 10);
          if (!isNaN(clickedIdx)) {
            onRowClick(clickedIdx);
          }
        });
      });
    }

    // Desplazar suavemente a la fila activa
    const activeRow = document.getElementById(`trace-step-row-${currentStepIdx}`);
    if (activeRow) {
      activeRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /**
   * Muestra el veredicto final con estilo visual prominente
   */
  renderFinalVerdict(verdict) {
    const banner = document.getElementById('final-verdict-banner');
    if (!banner) return;

    if (!verdict) {
      banner.className = 'verdict-banner hidden';
      banner.innerHTML = '';
      return;
    }

    banner.classList.remove('hidden');

    if (verdict.status === 'ACCEPTED') {
      banner.className = 'verdict-banner verdict-accepted';
      banner.innerHTML = `
        <div class="verdict-glow-orb"></div>
        <div class="verdict-content">
          <div class="verdict-icon">⚡ ✓ ⚡</div>
          <div class="verdict-texts">
            <h3 class="verdict-title">${verdict.title}</h3>
            <p class="verdict-message">${verdict.message}</p>
            <div class="verdict-tags">
              <span class="verdict-tag tag-cyan">PASOS TOTALES: ${verdict.totalSteps}</span>
              <span class="verdict-tag tag-cyan">STATUS: 200 OK</span>
              <span class="verdict-tag tag-cyan">PILA: $ (VACÍA)</span>
              <span class="verdict-tag tag-cyan">ENTRADA: $ (CONSUMIDA)</span>
            </div>
          </div>
        </div>
      `;
    } else {
      banner.className = 'verdict-banner verdict-rejected';
      banner.innerHTML = `
        <div class="verdict-glow-orb glow-magenta"></div>
        <div class="verdict-content">
          <div class="verdict-icon">⚠ ✗ ⚠</div>
          <div class="verdict-texts">
            <h3 class="verdict-title">${verdict.title}</h3>
            <p class="verdict-message">${verdict.message}</p>
            <div class="verdict-tags">
              <span class="verdict-tag tag-magenta">DETENIDO EN PASO: ${verdict.totalSteps}</span>
              <span class="verdict-tag tag-magenta">STATUS: PARSE_ERROR</span>
              <span class="verdict-tag tag-magenta">ESTADO: RECHAZADA</span>
            </div>
          </div>
        </div>
      `;
    }

    banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
