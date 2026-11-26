/**
 * VAPOR-LL(1) // Aplicación Principal
 * Orquestación de eventos, simulador interactivo, audio synth retro y ejemplos precargados.
 */

import { GrammarEngine, EPSILON } from './grammarEngine.js';
import { LL1ParserSimulator } from './ll1Parser.js';
import { UIRenderer } from './uiRenderer.js';

// Base de datos de ejemplos precargados requeridos
export const PRELOADED_EXAMPLES = {
  ex1: {
    name: 'Ejemplo 1: Expresiones Aritméticas (Clásico LL(1))',
    grammar: `E -> T E'
E' -> + T E' | ε
T -> F T'
T' -> * F T' | ε
F -> ( E ) | id`,
    testStrings: [
      { label: 'id + id', value: 'id + id', note: 'Suma básica' },
      { label: 'id * id', value: 'id * id', note: 'Multiplicación' },
      { label: 'id + id * id', value: 'id + id * id', note: 'Precedencia mixta' },
      { label: '( id + id ) * id', value: '( id + id ) * id', note: 'Paréntesis anidados' },
      { label: 'id + * id [Error]', value: 'id + * id', note: 'Cadena inválida para prueba de rechazo' }
    ]
  },
  ex2: {
    name: 'Ejemplo 2: Cadenas Balanceadas aⁿbⁿ (a y b)',
    grammar: `S -> a S b | ε`,
    testStrings: [
      { label: 'ab', value: 'ab', note: 'n = 1' },
      { label: 'aabb', value: 'aabb', note: 'n = 2' },
      { label: 'aaabbb', value: 'aaabbb', note: 'n = 3' },
      { label: 'aab [Error]', value: 'aab', note: 'Desbalanceada (más a que b)' },
      { label: 'abb [Error]', value: 'abb', note: 'Desbalanceada (más b que a)' }
    ]
  },
  ex3: {
    name: 'Ejemplo 3: Gramática con Conflicto LL(1) (Detección de Error)',
    grammar: `S -> a S b | a S | c`,
    testStrings: [
      { label: 'ac', value: 'ac', note: 'Prueba en gramática no LL(1)' },
      { label: 'aab', value: 'aab', note: 'Prueba de derivación indeterminada' },
      { label: 'c', value: 'c', note: 'Caso base' }
    ]
  }
};

class VaporAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playStepTone() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, this.ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.08); // A5
      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch (_) {}
  }

  playSuccessChord() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => { // C Major 7 chord
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.06);
        gain.gain.setValueAtTime(0.07, this.ctx.currentTime + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + i * 0.06);
        osc.stop(this.ctx.currentTime + 0.6);
      });
    } catch (_) {}
  }

  playErrorBuzz() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(85, this.ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.25);
    } catch (_) {}
  }
}

class VaporApp {
  constructor() {
    this.engine = null;
    this.simulator = null;
    this.renderer = new UIRenderer();
    this.audio = new VaporAudio();

    // Estado de la simulación
    this.simulationSteps = [];
    this.currentStepIndex = -1;
    this.simVerdict = null;
    this.autoPlayInterval = null;
    this.autoPlaySpeed = 650; // ms

    this.initElements();
    this.bindEvents();
    this.loadExample('ex1'); // Cargar Ejemplo 1 por defecto
  }

  initElements() {
    this.grammarInput = document.getElementById('grammar-input');
    this.exampleSelect = document.getElementById('example-select');
    this.inputStringField = document.getElementById('input-string');
    this.testChipsContainer = document.getElementById('test-chips-container');
    this.rebuildBtn = document.getElementById('rebuild-grammar-btn');

    // Botones de control de simulación
    this.btnNext = document.getElementById('btn-next-step');
    this.btnPrev = document.getElementById('btn-prev-step');
    this.btnRunAll = document.getElementById('btn-run-all');
    this.btnAutoPlay = document.getElementById('btn-autoplay');
    this.btnReset = document.getElementById('btn-reset-sim');
    this.speedSlider = document.getElementById('speed-slider');
    this.speedValueLabel = document.getElementById('speed-value');
    this.soundToggleBtn = document.getElementById('toggle-sound');
  }

  bindEvents() {
    // Selector de ejemplos
    this.exampleSelect.addEventListener('change', (e) => {
      this.loadExample(e.target.value);
    });

    // Botón de regenerar gramática y matriz
    this.rebuildBtn.addEventListener('click', () => {
      this.processCurrentGrammar();
      this.startFreshSimulation();
    });

    // Inserción rápida de símbolos
    document.querySelectorAll('.btn-insert-symbol').forEach(btn => {
      btn.addEventListener('click', () => {
        const symbol = btn.getAttribute('data-sym');
        this.insertSymbolAtCursor(symbol);
      });
    });

    // Cambio en cadena de entrada
    this.inputStringField.addEventListener('input', () => {
      this.startFreshSimulation();
    });

    this.inputStringField.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.runFullSimulation();
      }
    });

    // Botones de simulación
    this.btnNext.addEventListener('click', () => this.stepForward());
    this.btnPrev.addEventListener('click', () => this.stepBackward());
    this.btnRunAll.addEventListener('click', () => this.runFullSimulation());
    this.btnAutoPlay.addEventListener('click', () => this.toggleAutoPlay());
    this.btnReset.addEventListener('click', () => this.startFreshSimulation());

    // Control de velocidad
    this.speedSlider.addEventListener('input', (e) => {
      this.autoPlaySpeed = parseInt(e.target.value, 10);
      this.speedValueLabel.textContent = `${this.autoPlaySpeed}ms`;
      if (this.autoPlayInterval) {
        this.stopAutoPlay();
        this.startAutoPlay();
      }
    });

    // Sonido synth toggle
    if (this.soundToggleBtn) {
      this.soundToggleBtn.addEventListener('click', () => {
        this.audio.enabled = !this.audio.enabled;
        this.soundToggleBtn.classList.toggle('active', this.audio.enabled);
        this.soundToggleBtn.innerHTML = this.audio.enabled
          ? `<span class="sound-icon">🔊</span> AUDIO: ON`
          : `<span class="sound-icon">🔇</span> AUDIO: MUTE`;
      });
    }
  }

  insertSymbolAtCursor(symbol) {
    const el = this.grammarInput;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = el.value;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);

    el.value = before + symbol + after;
    el.selectionStart = el.selectionEnd = start + symbol.length;
    el.focus();
  }

  loadExample(exampleKey) {
    const ex = PRELOADED_EXAMPLES[exampleKey];
    if (!ex) return;

    this.grammarInput.value = ex.grammar;
    this.exampleSelect.value = exampleKey;

    // Renderizar chips de cadenas de prueba
    this.renderTestChips(ex.testStrings);

    // Seleccionar la primera cadena de prueba
    if (ex.testStrings.length > 0) {
      this.inputStringField.value = ex.testStrings[0].value;
    }

    // Procesar gramática y generar la matriz LL(1)
    this.processCurrentGrammar();
    this.startFreshSimulation();
  }

  renderTestChips(testStrings) {
    this.testChipsContainer.innerHTML = '';
    testStrings.forEach((item, index) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `test-chip ${index === 0 ? 'active' : ''}`;
      chip.innerHTML = `<code>${item.label}</code>`;
      chip.title = item.note || item.value;

      chip.addEventListener('click', () => {
        document.querySelectorAll('.test-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.inputStringField.value = item.value;
        this.startFreshSimulation();
      });

      this.testChipsContainer.appendChild(chip);
    });
  }

  processCurrentGrammar() {
    this.stopAutoPlay();
    const grammarText = this.grammarInput.value;
    this.engine = new GrammarEngine(grammarText);
    this.simulator = new LL1ParserSimulator(this.engine);

    // Renderizar en interfaz
    this.renderer.renderSymbols(this.engine);
    this.renderer.renderProductions(this.engine);
    this.renderer.renderFirstFollowTable(this.engine);
    this.renderer.renderConflictAlerts(this.engine);
    this.renderer.renderParseTable(this.engine);
  }

  startFreshSimulation() {
    this.stopAutoPlay();
    this.currentStepIndex = -1;
    this.simulationSteps = [];
    this.simVerdict = null;

    // Tokenizar la entrada
    const inputVal = this.inputStringField.value.trim();
    if (!inputVal) {
      this.updateControlsState();
      this.renderer.renderTraceTable([], -1);
      this.renderer.renderVisualStack([this.engine?.startSymbol || 'S', '$'].reverse());
      this.renderer.renderFinalVerdict(null);
      this.renderer.highlightMatrixCell(null, null);
      return;
    }

    const tokenized = this.simulator.tokenizeInput(inputVal);
    if (tokenized.error) {
      this.renderer.renderTraceTable([], -1);
      this.renderer.renderVisualStack([]);
      this.renderer.highlightMatrixCell(null, null);
      this.renderer.renderFinalVerdict({
        status: 'REJECTED',
        title: 'ERROR LÉXICO EN ENTRADA',
        message: tokenized.error,
        totalSteps: 0
      });
      this.audio.playErrorBuzz();
      return;
    }

    // Calcular simulación completa internamente
    const simResult = this.simulator.simulate(tokenized.tokens);
    this.simulationSteps = simResult.steps;
    this.simVerdict = simResult.verdict;

    // Empezar en el paso 0
    if (this.simulationSteps.length > 0) {
      this.currentStepIndex = 0;
      this.displayStep(0);
    } else {
      this.renderer.renderTraceTable([], -1);
      this.renderer.renderVisualStack([]);
      this.renderer.renderFinalVerdict(this.simVerdict);
    }

    this.updateControlsState();
  }

  displayStep(idx) {
    if (idx < 0 || idx >= this.simulationSteps.length) return;

    const step = this.simulationSteps[idx];

    // Actualizar visualizador de pila
    this.renderer.renderVisualStack(step.stackSnapshot);

    // Resaltar en la Matriz LL(1) la celda que se está consultando
    if (step.cellConsulted) {
      this.renderer.highlightMatrixCell(step.cellConsulted.row, step.cellConsulted.col);
    } else {
      this.renderer.highlightMatrixCell(null, null);
    }

    // Actualizar tabla de traza con soporte para clic directo en filas
    this.renderer.renderTraceTable(this.simulationSteps, idx, (targetIdx) => {
      this.currentStepIndex = targetIdx;
      this.displayStep(targetIdx);
    });

    // Verificar si es el último paso
    const isLast = idx === this.simulationSteps.length - 1;
    if (isLast) {
      this.stopAutoPlay();
      this.renderer.renderFinalVerdict(this.simVerdict);
      if (this.simVerdict?.status === 'ACCEPTED') {
        this.audio.playSuccessChord();
      } else {
        this.audio.playErrorBuzz();
      }
    } else {
      this.renderer.renderFinalVerdict(null);
      this.audio.playStepTone();
    }

    this.updateControlsState();
  }

  stepForward() {
    if (this.simulationSteps.length === 0) return;
    if (this.currentStepIndex < this.simulationSteps.length - 1) {
      this.currentStepIndex++;
      this.displayStep(this.currentStepIndex);
    }
  }

  stepBackward() {
    if (this.simulationSteps.length === 0) return;
    if (this.currentStepIndex > 0) {
      this.currentStepIndex--;
      this.displayStep(this.currentStepIndex);
    }
  }

  runFullSimulation() {
    this.stopAutoPlay();
    if (this.simulationSteps.length === 0) {
      this.startFreshSimulation();
    }
    if (this.simulationSteps.length > 0) {
      this.currentStepIndex = this.simulationSteps.length - 1;
      this.displayStep(this.currentStepIndex);
    }
  }

  toggleAutoPlay() {
    if (this.autoPlayInterval) {
      this.stopAutoPlay();
    } else {
      this.startAutoPlay();
    }
  }

  startAutoPlay() {
    if (this.simulationSteps.length === 0) return;

    // Si ya estamos al final, reiniciar al paso 0 para comenzar
    if (this.currentStepIndex >= this.simulationSteps.length - 1) {
      this.currentStepIndex = 0;
      this.displayStep(0);
    }

    this.btnAutoPlay.classList.add('playing');
    this.btnAutoPlay.innerHTML = `<span class="icon">⏸</span> PAUSAR`;

    this.autoPlayInterval = setInterval(() => {
      if (this.currentStepIndex < this.simulationSteps.length - 1) {
        this.currentStepIndex++;
        this.displayStep(this.currentStepIndex);
      } else {
        this.stopAutoPlay();
      }
    }, this.autoPlaySpeed);
  }

  stopAutoPlay() {
    if (this.autoPlayInterval) {
      clearInterval(this.autoPlayInterval);
      this.autoPlayInterval = null;
    }
    if (this.btnAutoPlay) {
      this.btnAutoPlay.classList.remove('playing');
      this.btnAutoPlay.innerHTML = `<span class="icon">▶</span> AUTO-PLAY`;
    }
  }

  updateControlsState() {
    const hasSteps = this.simulationSteps.length > 0;
    const isAtStart = this.currentStepIndex <= 0;
    const isAtEnd = this.currentStepIndex >= this.simulationSteps.length - 1;

    this.btnPrev.disabled = !hasSteps || isAtStart;
    this.btnNext.disabled = !hasSteps || isAtEnd;
    this.btnRunAll.disabled = !hasSteps || isAtEnd;
    this.btnAutoPlay.disabled = !hasSteps || isAtEnd;

    // Actualizar contador de paso en header de control
    const stepCounterEl = document.getElementById('step-counter-display');
    if (stepCounterEl) {
      if (hasSteps) {
        stepCounterEl.textContent = `Paso ${this.currentStepIndex + 1} de ${this.simulationSteps.length}`;
      } else {
        stepCounterEl.textContent = `0 Pasos`;
      }
    }
  }
}

// Inicializar al cargar el DOM
window.addEventListener('DOMContentLoaded', () => {
  new VaporApp();
});
