// ==============================================================================================================================
// === TERROSA — MÓDULO DE CAPITANES Y APROBACIÓN S-13 ===
// ==============================================================================================================================

(function () {
  "use strict";

  const PIN_ENCARGADO_DEFAULT = "8318";
  const URL_API_GOOGLE_SHEETS = "https://script.google.com/macros/s/AKfycbysLvd2KoADFWNsFflNolxQjrHVFn7rW9oDdewPyt7MfPoPbZ3w6qEALYoypQVJTerCmg/exec";

  // Usuarios con permiso de ingresar al Modo Capitán
  const USUARIOS_ACCESO_CAPITAN = [
    "Koke",
    "Merari Rosales"
  ];

  // Base de datos oficial de Capitanes + capitanes agregados localmente
  const KEY_CAPITANES_EXTRA = "terrosa_capitanes_extra";
  const LISTA_CAPITANES_BASE = [
    "Jorge Vázquez",
    "Merari Rosales",
    "Alex García",
    "Alfredo Dávila",
    "César Pineda",
    "Daniel López",
    "Diego Cerecedo",
    "Edgar Rodríguez",
    "Elijah Rodríguez",
    "Félix Acuña",
    "Fernando García",
    "Heber Ramos",
    "Jaciel Barrios",
    "Jair Barraza",
    "Jesús Alba",
    "Josué Ramos",
    "Luis Gardea",
    "Moisés García",
    "Oscar Hernández",
    "René Molina",
    "Ricardo Salinas",
    "Rinat Reséndiz"
  ];

  function obtenerCapitanesExtra() {
    try {
      const raw = localStorage.getItem(KEY_CAPITANES_EXTRA);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function obtenerListaCapitanesCompleta() {
    const extras = obtenerCapitanesExtra();
    const mapa = new Map();
    [...LISTA_CAPITANES_BASE, ...extras].forEach(n => {
      const limpio = String(n || "").trim();
      if (!limpio) return;
      const k = normalizarTextoBusqueda(limpio);
      if (!mapa.has(k)) mapa.set(k, limpio);
    });
    return Array.from(mapa.values());
  }

  window.agregarCapitanLista = function (nombre) {
    const limpio = String(nombre || "").trim();
    if (!limpio) return null;
    const todos = obtenerListaCapitanesCompleta();
    const existe = todos.find(c => normalizarTextoBusqueda(c) === normalizarTextoBusqueda(limpio));
    if (existe) return existe;
    const extras = obtenerCapitanesExtra();
    extras.push(limpio);
    try { localStorage.setItem(KEY_CAPITANES_EXTRA, JSON.stringify(extras)); } catch (e) {}
    return limpio;
  };

  window.eliminarCapitanExtra = function (nombre) {
    const k = normalizarTextoBusqueda(nombre);
    const extras = obtenerCapitanesExtra().filter(c => normalizarTextoBusqueda(c) !== k);
    try { localStorage.setItem(KEY_CAPITANES_EXTRA, JSON.stringify(extras)); } catch (e) {}
  };

  // --- Utilidades de búsqueda, normalización y validación estricta de capitanes oficiales ---
  function normalizarTextoBusqueda(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function buscarCapitanesSugeridos(query) {
    const lista = obtenerListaCapitanesCompleta();
    const qn = normalizarTextoBusqueda(query);
    if (!qn) return lista;

    const prefixMatches = [];
    const wordPrefixMatches = [];
    const containsMatches = [];

    for (let i = 0; i < lista.length; i++) {
      const c = lista[i];
      const cn = normalizarTextoBusqueda(c);
      const words = cn.split(/\s+/);
      if (cn.startsWith(qn)) {
        prefixMatches.push(c);
      } else if (words.some(w => w.startsWith(qn))) {
        wordPrefixMatches.push(c);
      } else if (cn.includes(qn)) {
        containsMatches.push(c);
      }
    }
    return [...prefixMatches, ...wordPrefixMatches, ...containsMatches];
  }

  function resolverCapitanOficial(texto) {
    const lista = obtenerListaCapitanesCompleta();
    const q = normalizarTextoBusqueda(texto);
    if (!q) return null;
    // 1. Coincidencia exacta sin importar mayúsculas ni acentos
    const exact = lista.find(c => normalizarTextoBusqueda(c) === q);
    if (exact) return exact;

    // 2. Coincidencia por primer nombre o inicio de palabra único
    const prefijos = lista.filter(c => {
      const cn = normalizarTextoBusqueda(c);
      const words = cn.split(/\s+/);
      return words[0] === q || cn.startsWith(q + " ");
    });
    if (prefijos.length === 1) return prefijos[0];

    return null;
  }

  function vincularAutocompleteCapitan(inputEl, dropdownEl, badgeEstadoEl, onSelect) {
    if (!inputEl || !dropdownEl) return;

    function renderSugerencias(query) {
      const lista = buscarCapitanesSugeridos(query);
      const textoEscrito = String(query || "").trim();
      const yaExisteExacto = textoEscrito && obtenerListaCapitanesCompleta().some(c => normalizarTextoBusqueda(c) === normalizarTextoBusqueda(textoEscrito));
      let htmlItems = "";
      if (lista.length === 0 && !textoEscrito) {
        htmlItems = `
          <div style="padding:10px 14px; font-size:12.5px; color:#94a3b8; text-align:center;">
            Sin coincidencias
          </div>
        `;
      } else {
        htmlItems = lista.map(c => `
          <div class="sugerencia-capitan-item" data-nombre="${escaparTextoSeguro(c)}" style="
            padding:10px 14px; cursor:pointer; font-size:13.5px; font-weight:700; color:#1e293b;
            display:flex; align-items:center; justify-content:space-between;
            border-bottom:1px solid #f1f5f9; transition:background 0.15s ease;
          ">
            <span>${escaparTextoSeguro(c)}</span>
          </div>
        `).join("");
        if (textoEscrito && !yaExisteExacto) {
          htmlItems += `
            <div class="sugerencia-capitan-agregar" data-agregar="${escaparTextoSeguro(textoEscrito)}" style="
              padding:10px 14px; cursor:pointer; font-size:13px; font-weight:800; color:#2563eb;
              display:flex; align-items:center; gap:6px; border-top:1px solid #e2e8f0;
            ">
              <span>+ Agregar "${escaparTextoSeguro(textoEscrito)}"</span>
            </div>
          `;
        }
      }
      dropdownEl.innerHTML = htmlItems;
      const btnAgg = dropdownEl.querySelector(".sugerencia-capitan-agregar");
      if (btnAgg) {
        btnAgg.onmousedown = (ev) => {
          ev.preventDefault();
          const agregado = window.agregarCapitanLista(btnAgg.getAttribute("data-agregar"));
          if (agregado) {
            inputEl.value = agregado;
            dropdownEl.style.display = "none";
            actualizarEstadoVisual();
            if (typeof window.mostrarToastDiscreto === "function") {
              window.mostrarToastDiscreto(`Capitán "${agregado}" agregado`);
            }
            if (typeof onSelect === "function") onSelect(agregado);
          }
        };
      }
      dropdownEl.style.display = "block";
      try {
        const rect = inputEl.getBoundingClientRect();
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const espacioAbajo = vh - rect.bottom;
        if (espacioAbajo < 165 && rect.top > 170) {
          dropdownEl.style.top = "auto";
          dropdownEl.style.bottom = "calc(100% + 4px)";
          dropdownEl.style.maxHeight = "150px";
        } else {
          dropdownEl.style.top = "calc(100% + 4px)";
          dropdownEl.style.bottom = "auto";
          dropdownEl.style.maxHeight = "165px";
        }
      } catch (err) {}
    }

    inputEl.addEventListener("focus", () => {
      renderSugerencias(inputEl.value);
    });

    inputEl.addEventListener("input", () => {
      renderSugerencias(inputEl.value);
      actualizarEstadoVisual();
    });

    dropdownEl.addEventListener("pointerdown", (e) => {
      const item = e.target.closest(".sugerencia-capitan-item");
      if (item) {
        e.preventDefault();
        const seleccionado = item.dataset.nombre;
        inputEl.value = seleccionado;
        dropdownEl.style.display = "none";
        actualizarEstadoVisual();
        if (typeof onSelect === "function") onSelect(seleccionado);
        window.reproducirSonidoClick("tap");
      }
    });

    function actualizarEstadoVisual() {
      const oficial = resolverCapitanOficial(inputEl.value);
      if (!inputEl.value.trim()) {
        inputEl.style.borderColor = "#cbd5e1";
        inputEl.style.boxShadow = "none";
        if (badgeEstadoEl) badgeEstadoEl.innerHTML = "";
      } else if (oficial) {
        inputEl.style.borderColor = "#16a34a";
        inputEl.style.boxShadow = "0 0 0 2px rgba(22, 163, 74, 0.18)";
        if (badgeEstadoEl) badgeEstadoEl.innerHTML = '<span style="color:#16a34a; display:inline-flex; align-items:center;" title="Capitán oficial verificado"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>';
      } else {
        inputEl.style.borderColor = "#f59e0b";
        inputEl.style.boxShadow = "0 0 0 2px rgba(245, 158, 11, 0.18)";
        if (badgeEstadoEl) badgeEstadoEl.innerHTML = '<span style="color:#f59e0b; display:inline-flex; align-items:center;" title="No coincide con la lista oficial"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>';
      }
    }

    const _cerrarSugerenciasHandler = (e) => {
      if (!document.body.contains(inputEl)) {
        document.removeEventListener("click", _cerrarSugerenciasHandler);
        return;
      }
      if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
        dropdownEl.style.display = "none";
        const match = resolverCapitanOficial(inputEl.value);
        if (match) {
          inputEl.value = match;
        }
        actualizarEstadoVisual();
      }
    };
    document.addEventListener("click", _cerrarSugerenciasHandler);

    actualizarEstadoVisual();
  }

  // Sistema de audio táctil háptico moderno (Web Audio API nativo y ligero)
  let _audioCtx = null;
  function getAudioContext() {
    try {
      if (!_audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) _audioCtx = new AudioCtx();
      }
      if (_audioCtx && _audioCtx.state === "suspended") {
        _audioCtx.resume().catch(() => { });
      }
      return _audioCtx;
    } catch (e) {
      return null;
    }
  }

  window.reproducirSonidoClick = function (tipo = "tap") {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (tipo === "success") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (tipo === "delete") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (tipo === "toggle") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(550, now);
        osc.frequency.exponentialRampToValueAtTime(850, now + 0.035);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.045);
      } else { // tap común
        osc.type = "sine";
        osc.frequency.setValueAtTime(700, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.03);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
        osc.start(now);
        osc.stop(now + 0.038);
      }
    } catch (e) { }
  };

  // Helper unificado y robusto para parsear fechas de cualquier origen (ISO YYYY-MM-DD, DD/MM/YYYY, etc.)
  function parsearFechaReporte(fechaStr) {
    if (!fechaStr) return { anio: "", mes: "", dia: "", fechaISO: "", fechaDisplay: "" };
    const str = String(fechaStr).trim();

    // Caso 1: YYYY-MM-DD o YYYY/MM/DD
    const mISO = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mISO) {
      const anio = mISO[1];
      const mes = mISO[2].padStart(2, "0");
      const dia = mISO[3].padStart(2, "0");
      return {
        anio,
        mes,
        dia,
        fechaISO: `${anio}-${mes}-${dia}`,
        fechaDisplay: `${dia}/${mes}/${anio}`
      };
    }

    // Caso 2: DD/MM/YYYY o DD-MM-YYYY
    const mDMY = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mDMY) {
      const dia = mDMY[1].padStart(2, "0");
      const mes = mDMY[2].padStart(2, "0");
      const anio = mDMY[3];
      return {
        anio,
        mes,
        dia,
        fechaISO: `${anio}-${mes}-${dia}`,
        fechaDisplay: `${dia}/${mes}/${anio}`
      };
    }

    // Caso 3: Objeto Date nativo
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const anio = String(d.getFullYear());
      const mes = String(d.getMonth() + 1).padStart(2, "0");
      const dia = String(d.getDate()).padStart(2, "0");
      return {
        anio,
        mes,
        dia,
        fechaISO: `${anio}-${mes}-${dia}`,
        fechaDisplay: `${dia}/${mes}/${anio}`
      };
    }

    return { anio: "", mes: "", dia: "", fechaISO: str, fechaDisplay: str };
  }

  function formatearFechaCorta(fechaStr) {
    const p = parsearFechaReporte(fechaStr);
    return p.fechaDisplay || fechaStr;
  }

  // Obtener fecha actual en zona horaria local (evita desfase UTC después de las 6:00 PM)
  function obtenerFechaLocalISO() {
    const d = new Date();
    const anio = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
  }

  function escaparTextoSeguro(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // 1. Obtener estado actual y versión activa (Anterior vs Nueva)
  window.getModoActual = function () {
    return localStorage.getItem("terrosa_modo") || "publicador";
  };

  window.getCapitanNombre = function () {
    return localStorage.getItem("terrosa_capitan_nombre") || "";
  };

  window.getVersionTerritorioActiva = function () {
    return "anterior";
  };

  function perteneceAVersionActiva(rep) {
    return true;
  }

  // Extrae solo el número de territorio (ej: "territorio42" -> "42") para guardar limpio en Excel
  function obtenerNumeroTerritorioLimpio(tId, tNum) {
    const numStr = String(tNum !== undefined && tNum !== null ? tNum : "").trim();
    if (/^\d+$/.test(numStr)) return String(parseInt(numStr, 10));
    const m = String(tId || "").match(/(\d+)/);
    if (m) return String(parseInt(m[1], 10));
    return numStr || String(tId || "").trim();
  }

  // Devuelve el ID de grupo del mapa Leaflet (ej: "42" -> "territorio42")
  function obtenerTerritorioIdLimpio(rep) {
    const idRaw = String((rep && (rep.territorioId || rep.territorioNumero)) || "")
      .replace(/^(nueva_|anterior_)/, "")
      .trim();
    if (/^\d+$/.test(idRaw)) {
      return "territorio" + parseInt(idRaw, 10);
    }
    if (idRaw.toLowerCase().includes("negocios")) {
      return "territorionegocios";
    }
    return idRaw;
  }

  // Convierte ID de polígono del mapa ("Cuadra1_Territorio42") a código corto de Excel ("T42C1")
  function aCodigoCortoCuadra(cId, numTerr) {
    const raw = String(cId || "").trim();
    if (!raw) return "";
    const mCorto = raw.match(/^T(\d+)C(\d+)$/i);
    if (mCorto) return `T${mCorto[1]}C${mCorto[2]}`;
    const mLargo = raw.match(/^Cuadra(\d+)_Territorio(\d+)$/i);
    if (mLargo) return `T${mLargo[2]}C${mLargo[1]}`;
    const nT = obtenerNumeroTerritorioLimpio("", numTerr);
    if (/^\d+$/.test(raw) && nT) return `T${nT}C${raw}`;
    return raw;
  }

  // Devuelve tanto el código corto ("T42C1") como el ID del polígono del mapa ("Cuadra1_Territorio42")
  function obtenerVariantesIdCuadra(cId, numTerr) {
    const raw = String(cId || "").trim();
    const res = [raw];
    const mCorto = raw.match(/^T(\d+)C(\d+)$/i);
    if (mCorto) {
      res.push(`Cuadra${mCorto[2]}_Territorio${mCorto[1]}`);
      res.push(`T${mCorto[1]}C${mCorto[2]}`);
      return res;
    }
    const mLargo = raw.match(/^Cuadra(\d+)_Territorio(\d+)$/i);
    if (mLargo) {
      res.push(`T${mLargo[2]}C${mLargo[1]}`);
      res.push(`Cuadra${mLargo[1]}_Territorio${mLargo[2]}`);
      return res;
    }
    const nT = obtenerNumeroTerritorioLimpio("", numTerr);
    if (/^\d+$/.test(raw) && nT) {
      res.push(`T${nT}C${raw}`);
      res.push(`Cuadra${raw}_Territorio${nT}`);
    }
    return res;
  }

  // Extrae solo el número de cuadra para mostrar en tarjetas ("T42C1" -> "1")
  function formatearEtiquetaCuadraCorta(cId) {
    const raw = String(cId || "").trim();
    const mCorto = raw.match(/^T\d+C(\d+)$/i);
    if (mCorto) return mCorto[1];
    const mLargo = raw.match(/^Cuadra(\d+)_Territorio\d+$/i);
    if (mLargo) return mLargo[1];
    return raw.replace(/^[a-zA-Z0-9]+_c/, "");
  }

  // Deduplicación inteligente: si dos reportes tienen el mismo territorio, misma fecha, mismo capitán y mismas cuadras, se conserva solo uno (priorizando el ID oficial de la nube YYYYMMDD_T...)
  function deduplicarListaReportes(lista) {
    if (!Array.isArray(lista)) return [];
    const mapaUnicos = new Map();

    lista.forEach(r => {
      if (!r || typeof r !== "object") return;
      const tNum = String(obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero));
      const fIso = String(r.fecha || "").slice(0, 10);
      const capLimpio = String(r.capitan || "").trim().toLowerCase();
      const cuadrasKey = Array.isArray(r.cuadras)
        ? r.cuadras.map(c => aCodigoCortoCuadra(c, tNum)).sort().join(",")
        : "";

      const hashKey = `${tNum}_${fIso}_${capLimpio}_${cuadrasKey}`;

      if (!mapaUnicos.has(hashKey)) {
        mapaUnicos.set(hashKey, r);
      } else {
        const existente = mapaUnicos.get(hashKey);
        // Si el reporte actual tiene formato de ID oficial de Google Sheets (YYYYMMDD_T...), sustituye al ID viejo local
        const esOficialActual = /^\d{8}_T\d+_\d+$/.test(String(r.id || ""));
        const esOficialExistente = /^\d{8}_T\d+_\d+$/.test(String(existente.id || ""));
        if (esOficialActual && !esOficialExistente) {
          mapaUnicos.set(hashKey, r);
        }
      }
    });

    return Array.from(mapaUnicos.values());
  }

  // Sanitización inteligente de cuadras acumuladas:
  // Corrige automáticamente cuando un reporte posterior heredó por error de la interfaz las cuadras de un reporte previo del mismo territorio y mes.
  // Ejemplo: si Luis Gardea hizo cuadras 1 y 2, y en la tarde Alfredo hizo solo la 4 pero se guardaron 1, 2 y 4,
  // esta función resta las cuadras previas ya trabajadas por Luis y deja a Alfredo únicamente con la cuadra 4 que él trabajó.
  function sanitizarReportesAcumulados(lista) {
    if (!Array.isArray(lista) || lista.length <= 1) return lista || [];

    // Agrupar por Territorio y Periodo (Año + Mes)
    const grupos = new Map();
    lista.forEach(r => {
      if (!r || !r.fecha) return;
      const tNum = String(obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero));
      const p = parsearFechaReporte(r.fecha);
      const grupoKey = `${tNum}_${p.anio}_${p.mes}`;
      if (!grupos.has(grupoKey)) grupos.set(grupoKey, []);
      grupos.get(grupoKey).push(r);
    });

    grupos.forEach((repsGrupo) => {
      if (repsGrupo.length <= 1) return;

      // Ordenar cronológicamente del más antiguo al más reciente
      repsGrupo.sort((a, b) => {
        const fa = (parsearFechaReporte(a.fecha).fechaISO || a.fecha || "");
        const fb = (parsearFechaReporte(b.fecha).fechaISO || b.fecha || "");
        if (fa !== fb) return fa.localeCompare(fb);
        const tA = a.timestamp || 0;
        const tB = b.timestamp || 0;
        return tA - tB;
      });

      const cuadrasAcumuladasSet = new Set();
      const tNum = String(obtenerNumeroTerritorioLimpio(repsGrupo[0].territorioId, repsGrupo[0].territorioNumero));

      repsGrupo.forEach((rep) => {
        if (!Array.isArray(rep.cuadras) || rep.cuadras.length === 0) return;

        const cuadrasNormalizadas = rep.cuadras.map(c => aCodigoCortoCuadra(c, tNum));
        const yaReclamadas = cuadrasNormalizadas.filter(c => cuadrasAcumuladasSet.has(c));
        const nuevasUnicas = cuadrasNormalizadas.filter(c => !cuadrasAcumuladasSet.has(c));

        // Si este reporte contiene cuadras ya reportadas por otro hermano antes y además tiene cuadras nuevas,
        // restaurar este reporte solo a sus cuadras nuevas que realmente corresponden a este capitán
        if (yaReclamadas.length > 0 && nuevasUnicas.length > 0) {
          rep.cuadras = nuevasUnicas;
          rep.cuadrasTotal = nuevasUnicas.length;
          rep.cuadrasLabels = nuevasUnicas.map(c => formatearEtiquetaCuadraCorta(c));
        }

        // Registrar las cuadras trabajadas en el acumulador del periodo
        (rep.cuadras || []).forEach(c => cuadrasAcumuladasSet.add(aCodigoCortoCuadra(c, tNum)));
      });
    });

    return lista;
  }

  // Purgar por completo todas las llaves viejas y deduplicar reportes guardados
  function purgarBasuraLocalStorage() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && (k.endsWith("_estado") || k.endsWith("_capitanes"))) {
          localStorage.removeItem(k);
        }
      }

      // Limpiar automáticamente reportes duplicados y corregir acumulaciones indebidas de cuadras
      const rawReportes = localStorage.getItem("terrosa_reportes_pendientes");
      if (rawReportes) {
        let lista = JSON.parse(rawReportes);
        if (Array.isArray(lista) && lista.length > 0) {
          const countAntes = lista.length;
          lista = deduplicarListaReportes(lista);
          lista = sanitizarReportesAcumulados(lista);
          localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(lista));
        }
      }

      // Parámetro de emergencia para desbloquear o limpiar bloqueos residuales
      if (window.location.search.includes("desbloquear") || window.location.hash.includes("desbloquear")) {
        localStorage.removeItem("terrosa_acceso_bloqueado");
        localStorage.removeItem("terrosa_dispositivo_id");
      }
      localStorage.removeItem("terrosa_acceso_bloqueado");
    } catch (e) { }
  }

  // 2. Inicializador del módulo
  let moduloCapitanYaInicializado = false;
  window.inicializarModuloCapitan = function () {
    if (moduloCapitanYaInicializado) return;
    moduloCapitanYaInicializado = true;
    purgarBasuraLocalStorage();
    actualizarInterfazSegunModo();
    vincularEventosModo();
    vincularBotonRegistrar();
    vincularBotonHistorial();
    vincularBuzonEncargado();
    inicializarFiltroFechaBarra();
    // Sincronizar en segundo plano con la base de datos en Google Sheets
    if (typeof window.sincronizarConNube === "function") {
      window.sincronizarConNube();
    }
    // Verificar estado de autorización de este dispositivo en la nube
    if (typeof window.verificarAccesoEnNube === "function") {
      window.verificarAccesoEnNube();
    }
    // Si es un usuario nuevo en este dispositivo, solicitar amablemente su nombre
    setTimeout(() => {
      if (typeof window.abrirModalBienvenidaNombre === "function") {
        window.abrirModalBienvenidaNombre();
      }
    }, 700);
  };

  // 3. Actualizar interfaz según el modo (Publicador vs Capitán)
  window.actualizarInterfazSegunModo = function actualizarInterfazSegunModo() {
    const modo = window.getModoActual();
    const nombreCapitan = window.getCapitanNombre();
    const esCapitan = (modo === "capitan");

    // Marcar clase en body para adaptar la barra inferior y superior
    document.body.classList.toggle("modo-capitan", esCapitan);

    // Ajustar cabecera superior
    const tituloPrincipal = document.getElementById("tituloHeaderPrincipal");
    const subtituloHeader = document.getElementById("subtituloHeader");
    const btnIngresar = document.getElementById("btnIngresarHeader");
    const badgeCapitan = document.getElementById("badgeCapitanHeader");
    const txtNombreBadge = document.getElementById("txtNombreCapitanHeader");

    if (tituloPrincipal) {
      tituloPrincipal.innerHTML = '<span class="header-title-row1">Mapa</span><span class="header-title-row2">Congregación Rosario</span>';
    }

    if (esCapitan) {
      if (subtituloHeader) {
        subtituloHeader.style.display = "inline-flex";
        subtituloHeader.textContent = "Modo Capitán";
        subtituloHeader.className = "top-header-subtitle modo-capitan";
      }
      if (btnIngresar) btnIngresar.style.display = "none";
      if (badgeCapitan) {
        badgeCapitan.style.display = "inline-flex";
        const capPrimer = (nombreCapitan || "Capitán").split(/\s+/)[0];
        if (txtNombreBadge) txtNombreBadge.textContent = capPrimer;
      }
    } else {
      if (subtituloHeader) {
        subtituloHeader.style.display = "inline-flex";
        subtituloHeader.textContent = "Modo Publicador";
        subtituloHeader.className = "top-header-subtitle modo-publicador";
      }
      if (btnIngresar) {
        btnIngresar.style.display = "inline-flex";
        const pubNombre = (localStorage.getItem("terrosa_nombre_publicador") || "").trim();
        if (pubNombre) {
          // Usar solo el primer nombre para evitar tapar el título central
          const primerNombre = pubNombre.split(/\s+/)[0];
          btnIngresar.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> <span style="max-width:56px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escaparTextoSeguro(primerNombre)}</span> <span style="font-size:9px; opacity:0.6;">▾</span>`;
          btnIngresar.title = `Perfil: ${pubNombre} (Toca para editar o entrar como Capitán)`;
        } else {
          btnIngresar.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> <span>Perfil</span> <span style="font-size:9px; opacity:0.6;">▾</span>`;
          btnIngresar.title = "Toca para identificarte o ingresar como Capitán";
        }
      }
      if (badgeCapitan) badgeCapitan.style.display = "none";
    }

    // Elementos exclusivos de Capitán (ej: botón Reportar, botón Historial, Filtros de Fecha)
    const capitanOnlyElements = document.querySelectorAll(".capitan-only");
    capitanOnlyElements.forEach(el => {
      if (el.id === "filtroFechaBarra") {
        el.style.display = esCapitan ? "flex" : "none";
      } else if (el.id === "btnMenuTarjetaS12") {
        el.style.display = esCapitan ? "flex" : "none";
      } else {
        el.style.display = esCapitan ? "inline-flex" : "none";
      }
    });

    // Elementos exclusivos de Publicador (ej: botón Notas personal)
    const publicadorOnlyElements = document.querySelectorAll(".publicador-only");
    publicadorOnlyElements.forEach(el => {
      el.style.display = esCapitan ? "none" : "inline-flex";
    });

    const seccionEncargado = document.getElementById("seccionEncargado");
    if (seccionEncargado) {
      seccionEncargado.style.display = esCapitan ? "block" : "none";
      actualizarContadorPendientes();
    }

    // Sincronizar colores en gris de cuadras reportadas/aprobadas
    if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    }

    // Ocultar tarjeta informativa si salimos de Modo Capitán
    if (!esCapitan && typeof window.ocultarTarjetaInfoCapitan === "function") {
      window.ocultarTarjetaInfoCapitan();
    }
  }

  // 4. Conmutar entre Publicador y Capitán
  function vincularEventosModo() {
    // Botón cerrar y compartir de la tarjeta informativa de Capitán
    const btnCerrarInfo = document.getElementById("btnCerrarInfoCapitan");
    if (btnCerrarInfo) {
      btnCerrarInfo.onclick = () => {
        if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("tap");
        window.ocultarTarjetaInfoCapitan();
      };
    }

    const btnCompartirInfo = document.getElementById("btnCompartirTerritorioCapitan");
    if (btnCompartirInfo) {
      btnCompartirInfo.onclick = (e) => {
        e.stopPropagation();
        if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("tap");
        const tarjeta = document.getElementById("tarjetaInfoCapitan");
        const tId = (tarjeta && tarjeta.dataset.territorioId) || (window.territorioActivo ? window.territorioActivo._id : null);
        const cLbl = (tarjeta && tarjeta.dataset.cuadraLabel) || null;
        if (typeof window.compartirTerritorioLink === "function") {
          window.compartirTerritorioLink(tId, cLbl);
        }
      };
    }

    const btnTarjetaS12 = document.getElementById("btnTarjetaS12Capitan");
    if (btnTarjetaS12) {
      btnTarjetaS12.onclick = (e) => {
        e.stopPropagation();
        if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("tap");
        const tarjeta = document.getElementById("tarjetaInfoCapitan");
        const tId = (tarjeta && tarjeta.dataset.territorioId) || (window.territorioActivo ? window.territorioActivo._id : "1");
        if (typeof window.abrirModalTarjetaS12 === "function") {
          window.abrirModalTarjetaS12(tId);
        }
      };
    }

    // Botón Perfil / Ingreso en la cabecera (asignación única idempotente)
    const btnIngresar = document.getElementById("btnIngresarHeader");
    if (btnIngresar) {
      btnIngresar.onclick = (e) => {
        e.stopPropagation();
        window.reproducirSonidoClick("tap");
        abrirMenuPerfilPublicador();
      };
    }

    // Tocar el badge con el nombre en la cabecera permite cambiar el perfil o cerrar sesión
    const badgeHeader = document.getElementById("badgeCapitanHeader");
    if (badgeHeader) {
      badgeHeader.onclick = (e) => {
        e.stopPropagation();
        window.reproducirSonidoClick("tap");
        abrirMenuPerfilCapitan();
      };
    }
  }

  // 5. Modal para Iniciar Sesión de Capitán con PIN (Exclusivo Koke y Merari Rosales)
  window.abrirModalLoginCapitan = function () {
    // Eliminar cualquier modal previo para evitar duplicados en pantalla
    document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());

    const actual = window.getCapitanNombre();
    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay login-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; color:#0f172a; font-size:18.5px; font-weight:800;">Acceso de Capitán</h3>
          <button id="btnCerrarLoginModal" class="btn-icon-square">✕</button>
        </div>
        <p style="font-size:13px; color:#64748b; margin-top:0; margin-bottom:14px;">
          Selecciona tu usuario autorizado e ingresa el código PIN:
        </p>

        <div style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label style="font-size:11.5px; font-weight:700; color:#475569; text-transform:uppercase;">Usuario Autorizado</label>
            <select id="selectNombreLogin" style="
              width:100%; padding:11px 14px; border:1.5px solid #cbd5e1; border-radius:14px; font-size:15px; font-weight:700; box-sizing:border-box; margin-top:4px; outline:none; font-family:inherit; background:#ffffff; color:#0f172a;
            ">
              <option value="" disabled ${!actual ? "selected" : ""}>Selecciona aquí...</option>
              ${USUARIOS_ACCESO_CAPITAN.map(u => `<option value="${u}" ${actual === u ? "selected" : ""}>${u}</option>`).join("")}
            </select>
          </div>

          <div>
            <label style="font-size:11.5px; font-weight:700; color:#475569; text-transform:uppercase;">Código PIN</label>
            <input type="password" id="inputPinLogin" placeholder="••••" maxlength="8" inputmode="numeric" style="
              width:100%; padding:11px 14px; border:1.5px solid #cbd5e1; border-radius:14px; font-size:20px; letter-spacing:6px; text-align:center; box-sizing:border-box; margin-top:4px; outline:none; font-family:inherit;
            " />
            <div id="loginErrorMsg" style="color:#ef4444; font-size:12.5px; font-weight:700; margin-top:6px; min-height:16px; text-align:center;"></div>
          </div>
        </div>

        <div style="display:flex; gap:10px; margin-top:16px;">
          <button id="btnCancelarLogin" type="button" style="
            flex:1; padding:12px; background:#f1f5f9; border:none; border-radius:14px; font-weight:700; color:#475569; cursor:pointer; font-size:14px;
          ">Cancelar</button>
          <button id="btnConfirmarLogin" type="button" style="
            flex:1; padding:12px; background:linear-gradient(135deg, #1a73e8, #1557b0); border:none; border-radius:14px; font-weight:800; color:#ffffff; cursor:pointer; font-size:14px; box-shadow:0 3px 10px rgba(26,115,232,0.3);
          ">Ingresar</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      modal.remove();
      document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());
    };

    modal.onclick = (e) => {
      if (e.target === modal) {
        window.reproducirSonidoClick("tap");
        cerrar();
      }
    };

    modal.querySelector("#btnCerrarLoginModal").onclick = () => {
      window.reproducirSonidoClick("tap");
      cerrar();
    };
    modal.querySelector("#btnCancelarLogin").onclick = () => {
      window.reproducirSonidoClick("tap");
      cerrar();
    };

    const inputPin = modal.querySelector("#inputPinLogin");
    const selectNombre = modal.querySelector("#selectNombreLogin");
    const errorMsg = modal.querySelector("#loginErrorMsg");
    setTimeout(() => inputPin.focus(), 120);

    const intentarLogin = () => {
      const nombre = (selectNombre.value || "").trim();
      const pin = (inputPin.value || "").trim();

      if (!nombre) {
        if (errorMsg) errorMsg.textContent = "Selecciona un usuario autorizado.";
        return;
      }
      if (!USUARIOS_ACCESO_CAPITAN.includes(nombre)) {
        if (errorMsg) errorMsg.textContent = "Acceso restringido únicamente a Koke y Merari Rosales.";
        return;
      }
      if (!pin) {
        if (errorMsg) errorMsg.textContent = "Ingresa tu código PIN.";
        inputPin.focus();
        return;
      }
      if (pin !== PIN_ENCARGADO_DEFAULT) {
        window.reproducirSonidoClick("delete");
        if (errorMsg) errorMsg.textContent = "Código equivocado";
        inputPin.value = "";
        inputPin.focus();
        return;
      }

      if (errorMsg) errorMsg.textContent = "";

      try {
        const logins = JSON.parse(localStorage.getItem("terrosa_conexiones_log") || "[]");
        logins.push({
          capitan: nombre,
          fechaHora: new Date().toLocaleString()
        });
        localStorage.setItem("terrosa_conexiones_log", JSON.stringify(logins.slice(-50)));
      } catch (e) { }

      localStorage.setItem("terrosa_capitan_nombre", nombre);
      localStorage.setItem("terrosa_modo", "capitan");
      window.reproducirSonidoClick("success");
      cerrar();
      actualizarInterfazSegunModo();
      mostrarToastDiscreto("Modo Capitán activado");
    };

    const btnConfirmar = modal.querySelector("#btnConfirmarLogin");
    btnConfirmar.onclick = (e) => {
      e.preventDefault();
      intentarLogin();
    };
    btnConfirmar.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
    });

    inputPin.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.keyCode === 13) {
        e.preventDefault();
        intentarLogin();
      }
    });
  };
  function abrirModalLoginCapitan() {
    window.abrirModalLoginCapitan();
  }

  // 5.1. Menú al tocar el Badge del Capitán (Cambio rápido de usuario autorizado y salida a Modo Publicador)
  window.abrirMenuPerfilCapitan = function abrirMenuPerfilCapitan() {
    // Eliminar cualquier modal previo para evitar duplicados en pantalla
    document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());

    const nombre = window.getCapitanNombre() || USUARIOS_ACCESO_CAPITAN[0];

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:340px; padding:22px 20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Perfil Activo</h3>
          <button id="btnCerrarMenuPerfilX" class="btn-icon-square">✕</button>
        </div>

        <div style="margin-bottom:16px;">
          <label style="font-size:11.5px; font-weight:700; color:#64748b; text-transform:uppercase; display:block; margin-bottom:4px;">Administrador en sesión</label>
          <div style="display:flex; gap:8px;">
            <select id="inputPerfilNombreDirecto" style="
              flex:1; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14.5px; font-weight:700; color:#0f172a; outline:none; font-family:inherit; background:#f8fafc;
            ">
              ${USUARIOS_ACCESO_CAPITAN.map(u => `<option value="${u}" ${nombre === u ? "selected" : ""}>${u}</option>`).join("")}
            </select>
            <button id="btnGuardarNombreDirecto" style="
              padding:10px 14px; background:#1a73e8; color:white; border:none; border-radius:12px; font-weight:700; font-size:13px; cursor:pointer;
            ">Guardar</button>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <button id="btnCerrarSesionModo" style="
            padding:12px 14px; background:#fef2f2; border:1px solid #fee2e2; border-radius:14px; font-weight:700; color:#dc2626; cursor:pointer; font-size:13.5px; text-align:left;
          ">Salir a Modo Publicador</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      modal.remove();
      document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());
    };

    modal.querySelector("#btnCerrarMenuPerfilX").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    const inputNombre = modal.querySelector("#inputPerfilNombreDirecto");
    const guardarNombre = () => {
      const nuevo = inputNombre.value.trim();
      if (nuevo) {
        localStorage.setItem("terrosa_capitan_nombre", nuevo);
        actualizarInterfazSegunModo();
        window.reproducirSonidoClick("success");
        mostrarToastDiscreto("Usuario actualizado");
        cerrar();
      }
    };

    modal.querySelector("#btnGuardarNombreDirecto").onclick = guardarNombre;

    modal.querySelector("#btnCerrarSesionModo").onclick = (e) => {
      e.stopPropagation();
      cerrar();
      localStorage.setItem("terrosa_modo", "publicador");
      actualizarInterfazSegunModo();
      window.reproducirSonidoClick("delete");
      mostrarToastDiscreto("Modo Publicador activado");
    };
  }

  // 5.2. Menú de Perfil de Publicador (Editar nombre o Ingresar como Capitán con PIN)
  window.abrirMenuPerfilPublicador = function abrirMenuPerfilPublicador() {
    window.reproducirSonidoClick("tap");
    document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());

    const actualPub = (localStorage.getItem("terrosa_nombre_publicador") || "").trim();

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:340px; padding:22px 20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Perfil de Publicador</h3>
          <button id="btnCerrarMenuPubX" class="btn-icon-square">✕</button>
        </div>

        <p style="font-size:13px; color:#64748b; margin-top:0; margin-bottom:14px;">
          Identifícate en este dispositivo para personalizar tu experiencia:
        </p>

        <!-- Sección de Nombre -->
        <div style="margin-bottom:16px;">
          <label style="font-size:11.5px; font-weight:700; color:#64748b; text-transform:uppercase; display:block; margin-bottom:4px;">Tu Nombre y Apellido</label>
          <input type="text" id="inputNombrePublicador" value="${escaparTextoSeguro(actualPub)}" placeholder="Escribe aquí..." autocomplete="name" style="
            width:100%; padding:11px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14.5px; font-weight:700; color:#0f172a; outline:none; font-family:inherit; background:#ffffff; box-sizing:border-box;
          " />
          <button id="btnGuardarNombrePublicador" style="
            width:100%; margin-top:10px; padding:11px; background:#1a73e8; color:white; border:none; border-radius:12px; font-weight:700; font-size:13.5px; cursor:pointer; box-shadow:0 2px 6px rgba(26,115,232,0.25);
          ">Guardar Nombre</button>
        </div>

        <div style="border-top:1px solid #e2e8f0; margin:16px 0;"></div>

        <!-- Acceso a Capitán -->
        <div style="margin-bottom:14px;">
          <label style="font-size:11.5px; font-weight:700; color:#64748b; text-transform:uppercase; display:block; margin-bottom:6px;">¿Eres Capitán o Encargado?</label>
          <button id="btnIrLoginCapitanDesdePub" style="
            width:100%; padding:11px 14px; background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:12px; font-weight:800; color:#1e293b; cursor:pointer; font-size:13.5px; display:flex; align-items:center; justify-content:center; gap:8px;
          ">
            <span>Ingresar con PIN</span>
          </button>
        </div>

        <div style="border-top:1px solid #f1f5f9; padding-top:10px; text-align:center;">
          <button id="btnReiniciarDatosLocales" type="button" style="
            background:transparent; border:none; color:#94a3b8; font-size:11.5px; font-weight:700; cursor:pointer; padding:6px 10px; border-radius:8px; transition:all 0.15s ease;
          ">Borrar notas y datos locales</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      modal.remove();
      document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());
    };

    modal.querySelector("#btnCerrarMenuPubX").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    const inputNom = modal.querySelector("#inputNombrePublicador");

    modal.querySelector("#btnGuardarNombrePublicador").onclick = () => {
      const nuevo = inputNom.value.trim();
      if (!nuevo) {
        mostrarToastDiscreto("Escribe tu nombre");
        return;
      }
      const nombreAnterior = localStorage.getItem("terrosa_nombre_publicador") || "";
      localStorage.setItem("terrosa_nombre_publicador", nuevo);
      actualizarInterfazSegunModo();
      if (typeof window.modificarUsuarioEnNube === "function") {
        window.modificarUsuarioEnNube(nombreAnterior, nuevo);
      } else if (typeof window.verificarAccesoEnNube === "function") {
        window.verificarAccesoEnNube(nuevo);
      }
      window.reproducirSonidoClick("success");
      mostrarToastDiscreto("Perfil actualizado");
      cerrar();
    };

    inputNom.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        modal.querySelector("#btnGuardarNombrePublicador").click();
      }
    });

    const btnReiniciar = modal.querySelector("#btnReiniciarDatosLocales");
    if (btnReiniciar) {
      btnReiniciar.onclick = () => {
        const accionBorrar = () => {
          const dispId = localStorage.getItem("terrosa_dispositivo_id");
          const nombrePub = localStorage.getItem("terrosa_nombre_publicador") || localStorage.getItem("terrosa_capitan_nombre") || "";

          // Notificar a Google Sheets para eliminar el usuario de la hoja
          if (typeof window.eliminarUsuarioEnNube === "function") {
            window.eliminarUsuarioEnNube(dispId, nombrePub);
          }

          localStorage.clear();
          mostrarToastDiscreto("Datos locales reiniciados correctamente");
          setTimeout(() => window.location.reload(), 1000);
        };

        if (typeof window.mostrarConfirmacionModal === "function") {
          window.mostrarConfirmacionModal({
            titulo: "Reiniciar datos locales",
            mensaje: "¿Estás seguro de que deseas borrar tus notas y reiniciar los datos locales de la app en este dispositivo? Tu registro seguirá protegido.",
            icono: "",
            textoConfirmar: "Sí, reiniciar",
            textoCancelar: "Cancelar",
            peligro: true,
            onConfirm: accionBorrar
          });
        } else {
          accionBorrar();
        }
      };
    }

    modal.querySelector("#btnIrLoginCapitanDesdePub").onclick = () => {
      cerrar();
      abrirModalLoginCapitan();
    };
  };

  // 5.3. Modal de Bienvenida para solicitar el nombre en la primera apertura (Sin sugerencias)
  window.abrirModalBienvenidaNombre = function abrirModalBienvenidaNombre() {
    if (localStorage.getItem("terrosa_nombre_publicador") || window.getModoActual() === "capitan") return;
    if (document.querySelector(".terrosa-modal-overlay")) return;

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.style.zIndex = "1000000";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:340px; padding:24px 20px; text-align:center;">
        <h3 style="margin:0 0 6px 0; font-size:19px; font-weight:800; color:#0f172a;">Bienvenido a TerRosa</h3>
        <p style="font-size:13px; color:#64748b; margin:0 0 16px 0;">
          Para guardar tus revisitas y notas en tu cuenta, escribe tu nombre completo:
        </p>

        <div style="text-align:left; margin-bottom:14px;">
          <input type="text" id="inputBienvenidaNombre" placeholder="Nombre completo" autocomplete="name" style="
            width:100%; padding:12px 14px; border:1.5px solid #cbd5e1; border-radius:14px; font-size:15px; font-weight:700; color:#0f172a; outline:none; font-family:inherit; background:#ffffff; box-sizing:border-box;
          " />
        </div>

        <button id="btnComenzarBienvenida" style="
          width:100%; padding:12px; background:linear-gradient(135deg, #1a73e8, #1557b0); color:white; border:none; border-radius:14px; font-weight:800; font-size:14.5px; cursor:pointer; box-shadow:0 3px 10px rgba(26,115,232,0.3);
        ">Comenzar</button>
      </div>
    `;

    document.body.appendChild(modal);

    const inputB = modal.querySelector("#inputBienvenidaNombre");

    const guardar = () => {
      const val = (inputB.value || "").trim();
      if (!val || val.split(/\s+/).length < 2) {
        mostrarToastDiscreto("Ingresa tu nombre completo");
        return;
      }
      localStorage.setItem("terrosa_nombre_publicador", val);
      actualizarInterfazSegunModo();
      if (typeof window.actualizarLabelUsuarioMenu === "function") {
        window.actualizarLabelUsuarioMenu();
      }
      if (typeof window.sincronizarTodoConNube === "function") {
        window.sincronizarTodoConNube(true);
      }
      if (typeof window.verificarAccesoEnNube === "function") {
        window.verificarAccesoEnNube(val);
      }
      window.reproducirSonidoClick("success");
      modal.remove();
      mostrarToastDiscreto(`Bienvenido, ${val}`);
    };

    modal.querySelector("#btnComenzarBienvenida").onclick = guardar;
    inputB.addEventListener("keydown", (e) => {
      if (e.key === "Enter") guardar();
    });
  };

  // 5.4. Control de Acceso y Registro de Dispositivos en Google Sheets
  function obtenerIdDispositivoLocal() {
    let devId = localStorage.getItem("terrosa_dispositivo_id");
    if (!devId) {
      devId = "disp_" + Math.random().toString(36).substring(2, 9) + "_" + Date.now().toString(36);
      localStorage.setItem("terrosa_dispositivo_id", devId);
    }
    return devId;
  }

  function mostrarPantallaBloqueo(mensaje) {
    document.querySelectorAll(".terrosa-modal-overlay").forEach(m => m.remove());
    let lockOverlay = document.getElementById("pantallaBloqueoAcceso");
    if (!lockOverlay) {
      lockOverlay = document.createElement("div");
      lockOverlay.id = "pantallaBloqueoAcceso";
      lockOverlay.style.cssText = "position:fixed; top:0; left:0; width:100vw; height:100vh; height:100dvh; background:#0f172a; color:#ffffff; z-index:99999999; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px; text-align:center; box-sizing:border-box;";
      document.body.appendChild(lockOverlay);
    }
    lockOverlay.innerHTML = `
      <div style="width:52px; height:52px; border-radius:50%; background:#1e293b; color:#94a3b8; display:flex; align-items:center; justify-content:center; margin:0 auto 14px;"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
      <h2 style="margin:0 0 10px 0; font-size:22px; font-weight:800; color:#ffffff;">Acceso Restringido</h2>
      <p id="txtMensajeBloqueo" style="font-size:14.5px; color:#94a3b8; max-width:320px; line-height:1.5; margin:0 0 20px 0;">
        ${mensaje || "Esta aplicación requiere autorización del encargado de territorios de la Congregación Rosario."}
      </p>
      <button id="btnReintentarAcceso" style="
        background:#1a73e8; color:white; border:none; padding:10px 22px; border-radius:50px; font-size:14px; font-weight:800; cursor:pointer; box-shadow:0 4px 12px rgba(26,115,232,0.4); margin-bottom:20px; display:inline-flex; align-items:center; gap:8px;
      ">
        <span>Comprobar estado</span>
      </button>
      <div style="font-size:12px; color:#64748b; background:#1e293b; padding:8px 14px; border-radius:10px;">
        ID Dispositivo: <b>${obtenerIdDispositivoLocal()}</b>
      </div>
    `;

    const btnRetry = lockOverlay.querySelector("#btnReintentarAcceso");
    if (btnRetry) {
      btnRetry.onclick = () => {
        btnRetry.innerHTML = `<span>Comprobando...</span>`;
        btnRetry.disabled = true;
        window.verificarAccesoEnNube(null, (permitido) => {
          if (!permitido) {
            btnRetry.disabled = false;
            btnRetry.innerHTML = `<span>Sigue restringido</span>`;
            setTimeout(() => {
              btnRetry.innerHTML = `<span>Comprobar estado</span>`;
            }, 2000);
          }
        });
      };
    }
  }

  function quitarPantallaBloqueo() {
    localStorage.removeItem("terrosa_acceso_bloqueado");
    const lockOverlay = document.getElementById("pantallaBloqueoAcceso");
    if (lockOverlay) {
      lockOverlay.remove();
    }
  }

  window.verificarAccesoEnNube = function verificarAccesoEnNube(nombreOpcional, callback) {
    const devId = obtenerIdDispositivoLocal();
    const nombre = (nombreOpcional || localStorage.getItem("terrosa_nombre_publicador") || localStorage.getItem("terrosa_capitan_nombre") || "").trim();

    // Si aún no tiene nombre guardado en este dispositivo, no enviar registro fantasma
    if (!nombre) {
      if (typeof callback === "function") callback(true);
      return;
    }

    // Ping POST para registrar / actualizar último acceso
    try {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          accion: "verificar_acceso",
          dispositivoId: devId,
          nombre: nombre,
          fechaHora: new Date().toISOString()
        })
      }).catch(() => { });
    } catch (e) { }

    // Consulta GET en vivo sin caché para verificar si el estado es Activo o Bloqueado
    fetch(`${URL_API_GOOGLE_SHEETS}?accion=verificar_acceso&dispositivoId=${encodeURIComponent(devId)}&t=${Date.now()}`)
      .then(r => r.json())
      .then(res => {
        if (res && res.permitido === false) {
          mostrarPantallaBloqueo(res.mensaje);
          if (typeof callback === "function") callback(false);
        } else {
          // ¡Estado Activo / Permitido! Desbloqueamos la pantalla
          quitarPantallaBloqueo();
          if (typeof callback === "function") callback(true);
        }
      })
      .catch(err => {
        // En caso de fallo de red, no bloquear la pantalla
        quitarPantallaBloqueo();
        if (typeof callback === "function") callback(true);
      });
  };

  // Notificar eliminación de usuario en la hoja de cálculo al borrar datos locales
  window.eliminarUsuarioEnNube = function (devId, nombre) {
    const id = devId || obtenerIdDispositivoLocal();
    const nom = (nombre || localStorage.getItem("terrosa_nombre_publicador") || localStorage.getItem("terrosa_capitan_nombre") || "").trim();
    if (!id && !nom) return;

    try {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          accion: "eliminar_usuario",
          action: "eliminar_usuario",
          dispositivoId: id,
          nombre: nom
        })
      }).catch(() => {});
    } catch (e) {}
  };

  // Notificar modificación de nombre a Google Sheets para actualizar la fila existente
  window.modificarUsuarioEnNube = function (nombreAnterior, nombreNuevo) {
    const devId = obtenerIdDispositivoLocal();
    const nomNuevo = (nombreNuevo || "").trim();
    const nomAnt = (nombreAnterior || "").trim();
    if (!nomNuevo) return;

    try {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          accion: "modificar_usuario",
          action: "modificar_usuario",
          dispositivoId: devId,
          nombreAnterior: nomAnt,
          nombreNuevo: nomNuevo,
          nombre: nomNuevo,
          fechaHora: new Date().toISOString()
        })
      }).catch(() => {});
    } catch (e) {}
  };

  // 6. Botón Registrar Territorio e Historial en Barra Inferior
  function vincularBotonRegistrar() {
    const btnRegistrar = document.getElementById("btnRegistrarTerritorio");
    if (btnRegistrar) {
      btnRegistrar.onclick = () => {
        abrirModalRegistroTerritorio();
      };
    }
  }

  function vincularBotonHistorial() {
    const btnHistorial = document.getElementById("btnHistorialCapitan");
    if (btnHistorial) {
      btnHistorial.onclick = () => {
        window.abrirModalHistorialRegistros();
      };
    }
  }

  // 6.1. Modal de Historial ("Territorios trabajados") — Pantalla Fija con Buscador, Año, Mes, Territorio y Visita S.C.
  function esReporteVisitaSC(rep) {
    if (!rep) return false;
    const v = rep.visitaSC;
    if (v === true || v === 1) return true;
    const s = String(v || "").trim().toUpperCase();
    return s === "TRUE" || s === "SÍ" || s === "SI" || s === "1";
  }

  function obtenerAnioServicioDeFecha(fechaStr) {
    const p = parsearFechaReporte(fechaStr);
    if (!p.fechaISO || !p.anio || !p.mes) return obtenerAnioServicioPorDefecto();
    if (p.fechaISO <= "2026-08-31") return "2025";
    const y = parseInt(p.anio, 10);
    const m = parseInt(p.mes, 10);
    return String(m >= 9 ? y : (y - 1));
  }

  function obtenerPeriodosVisitaSC(reportes) {
    const mapa = new Map();
    (reportes || []).forEach(r => {
      if (!esReporteVisitaSC(r) || !r.fecha) return;
      const p = parsearFechaReporte(r.fecha);
      if (!p.anio || !p.mes) return;
      const key = `${p.anio}-${p.mes}`;
      if (!mapa.has(key)) {
        const mObj = NOMBRES_MESES.find(m => m.num === p.mes);
        const mesAbrev = mObj ? mObj.abrev : p.mes;
        mapa.set(key, {
          key,
          anio: p.anio,
          mes: p.mes,
          anioSrv: obtenerAnioServicioDeFecha(p.fechaISO),
          label: `Visita ${mesAbrev} ${p.anio}`,
          count: 0
        });
      }
      mapa.get(key).count++;
    });
    return Array.from(mapa.values()).sort((a, b) => b.key.localeCompare(a.key));
  }

  function calcularPorcentajeTrabajadoHistorial(reportesFiltrados, terrFiltro) {
    const tFiltroNorm = String(terrFiltro || "").trim().toLowerCase();
    const hechasPorTerr = new Map();

    (reportesFiltrados || []).forEach(r => {
      const idLow = String(r.territorioId || "").toLowerCase();
      const numLow = String(r.territorioNumero || "").toLowerCase();
      const numR = (idLow.includes("negocio") || numLow.includes("negocio"))
        ? "negocios"
        : String(obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero)).trim().toLowerCase();
      if (!numR) return;
      if (!hechasPorTerr.has(numR)) hechasPorTerr.set(numR, new Set());
      const setR = hechasPorTerr.get(numR);
      if (Array.isArray(r.cuadras)) {
        r.cuadras.forEach(cId => {
          obtenerVariantesIdCuadra(cId, numR).forEach(v => setR.add(v));
        });
      }
    });

    let totalCuadras = 0;
    let cuadrasTrabajadas = 0;

    if (window.TERRITORIOS_DATA && Array.isArray(window.TERRITORIOS_DATA) && window.TERRITORIOS_DATA.length > 0) {
      window.TERRITORIOS_DATA.forEach(t => {
        const d = t.datos || {};
        const rawId = String(d.id || "").toLowerCase();
        const rawNum = String(d.numeroTerritorio !== undefined ? d.numeroTerritorio : "").toLowerCase();
        const numT = (rawId.includes("negocio") || rawNum.includes("negocio"))
          ? "negocios"
          : String(obtenerNumeroTerritorioLimpio(d.id, d.numeroTerritorio !== undefined ? d.numeroTerritorio : d.id)).trim().toLowerCase();
        if (!numT) return;
        if (tFiltroNorm && numT !== tFiltroNorm) return;

        const poligonos = Array.isArray(d.poligonos) ? d.poligonos : [];
        const predicables = poligonos.filter(pol => typeof window.esCuadraPredicable === "function" ? window.esCuadraPredicable(pol) : true);
        totalCuadras += predicables.length;

        const setHechas = hechasPorTerr.get(numT);
        if (setHechas && setHechas.size > 0) {
          predicables.forEach(pol => {
            const polId = pol.id || "";
            const vars = obtenerVariantesIdCuadra(polId, numT);
            if (pol.label) obtenerVariantesIdCuadra(pol.label, numT).forEach(v => vars.push(v));
            if (vars.some(v => setHechas.has(v))) {
              cuadrasTrabajadas++;
            }
          });
        }
      });
    } else {
      Object.keys(CUADRAS_MAP).forEach(k => {
        const numT = String(k).toLowerCase();
        if (tFiltroNorm && numT !== tFiltroNorm) return;
        const tot = CUADRAS_MAP[k] || 0;
        totalCuadras += tot;
        const setHechas = hechasPorTerr.get(numT);
        if (setHechas) {
          const unicasCortas = new Set(Array.from(setHechas).map(c => aCodigoCortoCuadra(c, numT)));
          cuadrasTrabajadas += Math.min(tot, unicasCortas.size);
        }
      });
    }

    const porcentaje = totalCuadras > 0 ? Math.min(100, Math.round((cuadrasTrabajadas / totalCuadras) * 100)) : 0;
    return { totalCuadras, cuadrasTrabajadas, porcentaje };
  }

  window.abrirModalHistorialRegistros = function () {
    window.reproducirSonidoClick("tap");
    const todosReportes = sanitizarReportesAcumulados(deduplicarListaReportes(JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]")))
      .filter(r => perteneceAVersionActiva(r));

    // Heredar filtro activo del mapa principal (incluido territorio enfocado si hay uno)
    let filtroAnioSel = anioFiltroActivo || "2026";
    let mesesHistorialSel = new Set(mesesFiltroActivos);
    let terrFiltroSel = "";
    if (window.territorioActivo && window.territorioActivo._id) {
      const idAct = String(window.territorioActivo._id).toLowerCase();
      terrFiltroSel = idAct.includes("negocio")
        ? "negocios"
        : String(obtenerNumeroTerritorioLimpio(window.territorioActivo._id, window.territorioActivo._id));
    }
    let visitaFiltroKey = "";
    let visitaFiltroLabel = "";
    let prevAnioAntesVisita = null;
    let prevMesesAntesVisita = null;

    function obtenerTextoBotonMesesHistorial() {
      if (mesesHistorialSel.size === 0 || mesesHistorialSel.size === 12) {
        return "Todos";
      } else if (mesesHistorialSel.size === 1) {
        const num = Array.from(mesesHistorialSel)[0];
        const mObj = NOMBRES_MESES.find(m => m.num === num);
        return mObj ? mObj.abrev : num;
      } else if (mesesHistorialSel.size === 2) {
        const arr = Array.from(mesesHistorialSel).map(num => {
          const mObj = NOMBRES_MESES.find(m => m.num === num);
          return mObj ? mObj.abrev : num;
        });
        return arr.join(", ");
      } else {
        return `${mesesHistorialSel.size} meses`;
      }
    }

    function obtenerTextoAnioHistorial() {
      return filtroAnioSel === "todos" ? "Todos" : String(filtroAnioSel);
    }

    function obtenerTextoTerritorioHistorial() {
      if (!terrFiltroSel) return "Todos";
      return terrFiltroSel === "negocios" ? "Negocios" : `T-${terrFiltroSel}`;
    }

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card terrosa-modal-large" style="height:min(88vh, 660px); min-height:480px; display:flex; flex-direction:column; padding:20px 18px; box-sizing:border-box;">
        <!-- Cabecera Minimalista -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-shrink:0; gap:8px;">
          <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; min-width:0;">Territorios trabajados</h3>
          <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
            <button id="btnHistorialVerS12" class="btn-icon-square" title="Ver e Imprimir Tarjeta S-12 (PDF)" style="width:auto; min-width:44px; padding:0 9px; font-size:12px; font-weight:800; background:#f0fdf4; color:#166534; border:1.5px solid #bbf7d0; white-space:nowrap;">S&#8209;12</button>
            <button id="btnSyncHistorialModal" class="btn-icon-square" title="Sincronizar con la nube"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
            <button id="btnCerrarHistorial" class="btn-icon-square" title="Cerrar">✕</button>
          </div>
        </div>

        <!-- Filtros organizados en 2 bloques (Año + Mes / Territorio + Visita) -->
        <div class="historial-filtros-grid">
          <button type="button" id="btnHistorialAnioFiltro" class="filtro-historial-control" title="Filtrar por año de servicio">
            <span class="filtro-hist-texto">
              <span class="filtro-hist-lbl">Año:</span>
              <span class="filtro-hist-val" id="txtHistorialAnioLabel">${obtenerTextoAnioHistorial()}</span>
            </span>
            <span class="filtro-hist-caret">▾</span>
          </button>

          <button type="button" id="btnHistorialMesesFiltro" class="filtro-historial-control" title="Filtrar por mes">
            <span class="filtro-hist-texto">
              <span class="filtro-hist-lbl">Mes:</span>
              <span class="filtro-hist-val" id="txtHistorialMesLabel">${obtenerTextoBotonMesesHistorial()}</span>
            </span>
            <span class="filtro-hist-caret">▾</span>
          </button>

          <button type="button" id="btnHistorialTerritorioFiltro" class="filtro-historial-control" title="Filtrar por territorio">
            <span class="filtro-hist-texto">
              <span class="filtro-hist-lbl">Territorio:</span>
              <span class="filtro-hist-val" id="txtHistorialTerrLabel">${obtenerTextoTerritorioHistorial()}</span>
            </span>
            <span class="filtro-hist-caret">▾</span>
          </button>

          <button type="button" id="btnHistorialVisitaFiltro" class="filtro-historial-control" title="Filtrar por visita del S.C.">
            <span class="filtro-hist-texto">
              <span class="filtro-hist-val" id="txtHistorialVisitaLabel">Visita</span>
            </span>
            <span class="filtro-hist-caret" id="caretHistorialVisita">▾</span>
            <span role="button" id="btnQuitarVisitaHistorial" class="btn-quitar-visita-pill" title="Quitar filtro de visita" style="display:none;">✕</span>
          </button>
        </div>

        <!-- Contador dinámico de resultados y botón limpiar filtros -->
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:11.5px; color:#64748b; font-weight:700; padding:0 2px; flex-shrink:0; gap:8px;">
          <span id="lblContadorHistorial" style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Cargando registros...</span>
          <button type="button" id="btnLimpiarFiltrosHistorial" class="btn-limpiar-filtros-hist" title="Quitar filtros activos" style="display:none;">✕ Quitar filtros</button>
        </div>

        <!-- Lista de Tarjetas Estéticas con Contenedor Fijo y Scroll Interno -->
        <div id="listaItemsHistorial" style="overflow-y:auto; flex:1; min-height:0; display:flex; flex-direction:column; gap:8px; padding-right:2px;"></div>

        <!-- Indicador inferior de porcentaje trabajado por cuadras y Ver en mapa -->
        <div class="historial-progreso-footer" id="historialProgresoFooter">
          <div class="historial-progreso-top">
            <span class="historial-progreso-pct" id="txtHistorialPorcentaje">0% trabajado</span>
            <span class="historial-progreso-detalle" id="txtHistorialDetalleCuadras">0 / 0 cuadras</span>
          </div>
          <div class="historial-progreso-barra">
            <div class="historial-progreso-relleno" id="barHistorialPorcentaje"></div>
          </div>
          <button type="button" id="btnHistorialVerEnMapa" class="btn-historial-ver-mapa" title="Ver en el mapa lo trabajado en este periodo">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
            <span>Ver en mapa</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.querySelector("#btnCerrarHistorial").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    const btnAnioFiltro = modal.querySelector("#btnHistorialAnioFiltro");
    const txtAnioLabel = modal.querySelector("#txtHistorialAnioLabel");
    const btnMesesFiltro = modal.querySelector("#btnHistorialMesesFiltro");
    const txtMesLabel = modal.querySelector("#txtHistorialMesLabel");
    const btnTerrFiltro = modal.querySelector("#btnHistorialTerritorioFiltro");
    const txtTerrLabel = modal.querySelector("#txtHistorialTerrLabel");
    const btnVisitaFiltro = modal.querySelector("#btnHistorialVisitaFiltro");
    const txtVisitaLabel = modal.querySelector("#txtHistorialVisitaLabel");
    const caretVisita = modal.querySelector("#caretHistorialVisita");
    const btnQuitarVisita = modal.querySelector("#btnQuitarVisitaHistorial");

    const btnLimpiarFiltros = modal.querySelector("#btnLimpiarFiltrosHistorial");
    const btnVerEnMapa = modal.querySelector("#btnHistorialVerEnMapa");
    const lblContador = modal.querySelector("#lblContadorHistorial");
    const cont = modal.querySelector("#listaItemsHistorial");
    const txtPorcentaje = modal.querySelector("#txtHistorialPorcentaje");
    const txtDetalleCuadras = modal.querySelector("#txtHistorialDetalleCuadras");
    const barPorcentaje = modal.querySelector("#barHistorialPorcentaje");

    let ultimosReportesFiltrados = [];

    function hayFiltroHistorialActivo() {
      const anioDef = obtenerAnioServicioPorDefecto();
      const mesActivo = mesesHistorialSel.size > 0 && mesesHistorialSel.size < 12;
      return Boolean(visitaFiltroKey || terrFiltroSel || mesActivo || filtroAnioSel !== anioDef);
    }

    function actualizarEtiquetasFiltrosHistorial() {
      if (txtAnioLabel) txtAnioLabel.textContent = obtenerTextoAnioHistorial();
      if (txtMesLabel) txtMesLabel.textContent = obtenerTextoBotonMesesHistorial();
      if (txtTerrLabel) txtTerrLabel.textContent = obtenerTextoTerritorioHistorial();

      if (btnVisitaFiltro && txtVisitaLabel) {
        if (visitaFiltroKey) {
          txtVisitaLabel.textContent = visitaFiltroLabel || "Visita";
          btnVisitaFiltro.classList.add("filtro-activo-visita");
          if (caretVisita) caretVisita.style.display = "none";
          if (btnQuitarVisita) btnQuitarVisita.style.display = "inline-flex";
        } else {
          txtVisitaLabel.textContent = "Visita";
          btnVisitaFiltro.classList.remove("filtro-activo-visita");
          if (caretVisita) caretVisita.style.display = "inline";
          if (btnQuitarVisita) btnQuitarVisita.style.display = "none";
        }
      }

      if (btnLimpiarFiltros) {
        btnLimpiarFiltros.style.display = hayFiltroHistorialActivo() ? "inline-flex" : "none";
      }
    }

    const btnSync = modal.querySelector("#btnSyncHistorialModal");
    if (btnSync) {
      btnSync.onclick = () => {
        window.reproducirSonidoClick("tap");
        btnSync.classList.add("sync-spinning");
        window.sincronizarConNube(true).then(() => {
          btnSync.classList.remove("sync-spinning");
          renderizarListaFiltrada();
        });
      };
    }

    const btnHistS12 = modal.querySelector("#btnHistorialVerS12");
    if (btnHistS12) {
      btnHistS12.onclick = () => {
        window.reproducirSonidoClick("tap");
        if (typeof window.abrirModalTarjetaS12 === "function") {
          window.abrirModalTarjetaS12(terrFiltroSel || (window.territorioActivo ? window.territorioActivo._id : "1"));
        }
      };
    }

    function renderizarListaFiltrada() {
      const reportes = sanitizarReportesAcumulados(deduplicarListaReportes(JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]")))
        .filter(r => perteneceAVersionActiva(r));

      const terrFiltro = (terrFiltroSel || "").trim().toLowerCase();
      const filtrarMes = (mesesHistorialSel.size > 0 && mesesHistorialSel.size < 12);

      const filtrados = reportes.filter(r => {
        const p = parsearFechaReporte(r.fecha);
        if (!p.anio) return true;

        // Filtro de Año de Servicio
        if (filtroAnioSel !== "todos" && !perteneceAAnioServicio(r.fecha, filtroAnioSel)) return false;

        // Filtro de Meses
        if (filtrarMes && !mesesHistorialSel.has(p.mes)) return false;

        // Filtro por territorio
        const tNumRaw = String(r.territorioNumero || r.territorioId || "").replace(/^territorio/i, "").trim().toLowerCase();
        if (terrFiltro && tNumRaw !== terrFiltro) return false;

        // Filtro de Visita del S.C.
        if (visitaFiltroKey) {
          if (!esReporteVisitaSC(r)) return false;
          if (`${p.anio}-${p.mes}` !== visitaFiltroKey) return false;
        }

        return true;
      });

      ultimosReportesFiltrados = filtrados;
      actualizarEtiquetasFiltrosHistorial();

      const listaOrdenada = [...filtrados].sort((a, b) => {
        const fa = (parsearFechaReporte(a.fecha).fechaISO) || a.fecha || "";
        const fb = (parsearFechaReporte(b.fecha).fechaISO) || b.fecha || "";
        return fb.localeCompare(fa);
      });
      cont.innerHTML = "";

      if (lblContador) {
        const terrUnicos = new Set(listaOrdenada.map(r => String(r.territorioNumero || r.territorioId || "").trim()).filter(Boolean)).size;
        lblContador.textContent = `Mostrando ${listaOrdenada.length} de ${reportes.length}${listaOrdenada.length > 0 ? ` (${terrUnicos} terr.)` : ""}`;
      }

      // Actualizar indicador inferior de porcentaje trabajado por cuadras
      const statsPct = calcularPorcentajeTrabajadoHistorial(filtrados, terrFiltro);
      if (txtPorcentaje) {
        txtPorcentaje.textContent = `${statsPct.porcentaje}% trabajado`;
      }
      if (txtDetalleCuadras) {
        txtDetalleCuadras.textContent = `${statsPct.cuadrasTrabajadas} / ${statsPct.totalCuadras} cuadras`;
      }
      if (barPorcentaje) {
        barPorcentaje.style.width = `${statsPct.porcentaje}%`;
        if (statsPct.porcentaje >= 80) {
          barPorcentaje.style.background = "#16a34a";
        } else if (statsPct.porcentaje >= 40) {
          barPorcentaje.style.background = "#2563eb";
        } else if (statsPct.porcentaje > 0) {
          barPorcentaje.style.background = "#d97706";
        } else {
          barPorcentaje.style.background = "#94a3b8";
        }
      }

      if (listaOrdenada.length === 0) {
        cont.innerHTML = '<div style="text-align:center; color:#94a3b8; padding:50px 16px; font-size:15px; font-weight:700;">Sin resultados</div>';
        return;
      }

      listaOrdenada.forEach(rep => {
        const card = document.createElement("div");
        card.className = "card-historial-minimal";

        const statusDot = '<span title="Registrado en S-13" style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#22c55e; margin-left:5px;"></span>';
        const badgeVisita = esReporteVisitaSC(rep)
          ? '<span style="background:#fef3c7; color:#b45309; font-size:10px; font-weight:800; padding:1.5px 6px; border-radius:8px; border:1px solid #fde68a;">Visita S.C.</span>'
          : '';

        const labelsCuadras = (rep.cuadrasLabels && rep.cuadrasLabels.length > 0)
          ? rep.cuadrasLabels.join(", ")
          : (Array.isArray(rep.cuadras) ? rep.cuadras.map(c => formatearEtiquetaCuadraCorta(c)).join(", ") : "");

        card.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
            <div style="background:#eff6ff; color:#1d4ed8; font-weight:800; font-size:13px; border-radius:10px; padding:4px 7px; min-width:32px; text-align:center; flex-shrink:0;">
              T-${rep.territorioNumero}
            </div>
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-weight:800; color:#1e293b; font-size:13.5px; line-height:1.25; word-break:break-word;">${escaparTextoSeguro(rep.capitan || 'Capitán')}</span>
                ${statusDot}
                ${badgeVisita}
              </div>
              <div style="font-size:11.5px; color:#64748b; margin-top:2px; line-height:1.25;">
                ${formatearFechaCorta(rep.fecha)} • Cuadras: ${labelsCuadras || rep.cuadrasTotal || rep.totalCuadras || ""}
              </div>
              ${rep.comentario ? `<div style="font-size:11px; color:#475569; background:#f8fafc; padding:3px 7px; border-radius:6px; margin-top:3px; max-width:fit-content; border:1px solid #e2e8f0; word-break:normal; overflow-wrap:break-word;">${escaparTextoSeguro(rep.comentario)}</div>` : ''}
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
            <button class="btn-action-square btn-s12-item" title="Ver e imprimir tarjeta S-12 (PDF)" data-terr="${rep.territorioNumero || rep.territorioId}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></button>
            <button class="btn-action-square btn-editar" title="Editar" data-id="${rep.id}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
            <button class="btn-action-square btn-eliminar" title="Eliminar" data-id="${rep.id}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
          </div>
        `;
        cont.appendChild(card);
      });

      cont.querySelectorAll(".btn-s12-item").forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          window.reproducirSonidoClick("tap");
          const tNum = btn.dataset.terr;
          if (typeof window.abrirModalTarjetaS12 === "function") {
            window.abrirModalTarjetaS12(tNum);
          }
        };
      });

      cont.querySelectorAll(".btn-editar").forEach(btn => {
        btn.onclick = () => {
          window.reproducirSonidoClick("tap");
          const id = btn.dataset.id;
          abrirModalEditarRegistro(id, () => {
            renderizarListaFiltrada();
          });
        };
      });

      cont.querySelectorAll(".btn-eliminar").forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.id;
          const ejecutarEliminar = () => {
            if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("delete");
            descartarReporte(id);
            renderizarListaFiltrada();
            mostrarToastDiscreto("Registro eliminado del historial");
          };

          if (typeof window.mostrarConfirmacionModal === "function") {
            window.mostrarConfirmacionModal({
              titulo: "Eliminar registro",
              mensaje: "¿Deseas eliminar este registro del historial?",
              icono: "trash",
              textoConfirmar: "Eliminar",
              textoCancelar: "Cancelar",
              peligro: true,
              onConfirm: ejecutarEliminar
            });
          } else {
            ejecutarEliminar();
          }
        };
      });
    }

    if (btnLimpiarFiltros) {
      btnLimpiarFiltros.onclick = () => {
        window.reproducirSonidoClick("tap");
        filtroAnioSel = obtenerAnioServicioPorDefecto();
        mesesHistorialSel.clear();
        terrFiltroSel = "";
        visitaFiltroKey = "";
        visitaFiltroLabel = "";
        prevAnioAntesVisita = null;
        prevMesesAntesVisita = null;
        actualizarEtiquetasFiltrosHistorial();
        renderizarListaFiltrada();
      };
    }

    if (btnVerEnMapa) {
      btnVerEnMapa.onclick = () => {
        window.reproducirSonidoClick("tap");
        const filtrosMapa = {
          anio: filtroAnioSel,
          meses: Array.from(mesesHistorialSel),
          terr: terrFiltroSel,
          visitaKey: visitaFiltroKey,
          visitaLabel: visitaFiltroLabel,
          reportes: ultimosReportesFiltrados
        };
        if (document.body.contains(modal)) document.body.removeChild(modal);
        if (typeof window.aplicarFiltroHistorialEnMapa === "function") {
          window.aplicarFiltroHistorialEnMapa(filtrosMapa);
        }
      };
    }

    // Selector personalizado de Año de Servicio en Historial
    function abrirSelectorAnioHistorial() {
      window.reproducirSonidoClick("tap");
      const subModal = document.createElement("div");
      subModal.className = "terrosa-modal-overlay";
      subModal.style.zIndex = "1000005";

      const anioDef = obtenerAnioServicioPorDefecto();
      const opciones = [
        ...obtenerListaAniosServicio().map(y => {
          const yStr = String(y);
          if (y === 2025) {
            return { id: "2025", titulo: "Año de Servicio 2025", sub: "Hasta 31 de Agosto de 2026" };
          }
          return {
            id: yStr,
            titulo: `Año de Servicio ${yStr}`,
            sub: `Septiembre ${y} a Agosto ${y + 1}${yStr === anioDef ? " (Actual)" : ""}`
          };
        }),
        { id: "todos", titulo: "Todos los años", sub: "Mostrar registros de todos los años" }
      ];

      subModal.innerHTML = `
        <div class="terrosa-modal-card" style="max-width:320px; padding:20px 18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Filtrar por Año</h3>
            <button id="btnCerrarSubModalAnio" class="btn-icon-square">✕</button>
          </div>
          <p style="margin:0 0 12px 0; font-size:12.5px; color:#64748b;">Elige el año de servicio:</p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${opciones.map(op => {
              const esActivo = (filtroAnioSel === op.id);
              return `
                <div class="opcion-anio-hist-item" data-id="${op.id}" style="
                  display:flex; align-items:center; justify-content:space-between; padding:11px 13px; border-radius:14px; cursor:pointer; background:${esActivo ? 'rgba(37,99,235,0.08)' : '#f8fafc'}; border:1.5px solid ${esActivo ? '#2563eb' : '#e2e8f0'}; transition:all 0.15s ease;
                ">
                  <div>
                    <div style="font-size:14px; font-weight:800; color:${esActivo ? '#1d4ed8' : '#1e293b'};">${op.titulo}</div>
                    <div style="font-size:11.5px; color:#64748b; margin-top:2px;">${op.sub}</div>
                  </div>
                  ${esActivo ? '<span style="font-size:16px; color:#2563eb; font-weight:900;">✓</span>' : ''}
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;

      document.body.appendChild(subModal);
      const cerrarSub = () => {
        window.reproducirSonidoClick("tap");
        if (document.body.contains(subModal)) document.body.removeChild(subModal);
      };
      subModal.querySelector("#btnCerrarSubModalAnio").onclick = cerrarSub;
      subModal.onclick = (e) => { if (e.target === subModal) cerrarSub(); };

      subModal.querySelectorAll(".opcion-anio-hist-item").forEach(item => {
        item.onclick = () => {
          window.reproducirSonidoClick("success");
          filtroAnioSel = item.dataset.id;
          visitaFiltroKey = "";
          visitaFiltroLabel = "";
          prevAnioAntesVisita = null;
          prevMesesAntesVisita = null;
          actualizarEtiquetasFiltrosHistorial();
          renderizarListaFiltrada();
          if (document.body.contains(subModal)) document.body.removeChild(subModal);
        };
      });
    }

    // Selector personalizado de Territorio en Historial
    function abrirSelectorTerritorioHistorial() {
      window.reproducirSonidoClick("tap");
      const subModal = document.createElement("div");
      subModal.className = "terrosa-modal-overlay";
      subModal.style.zIndex = "1000005";

      const opciones = obtenerOpcionesTerritoriosDisponibles();

      subModal.innerHTML = `
        <div class="terrosa-modal-card" style="max-width:320px; padding:20px 18px; display:flex; flex-direction:column; max-height:80vh;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
            <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Filtrar por Territorio</h3>
            <button id="btnCerrarSubModalTerr" class="btn-icon-square">✕</button>
          </div>
          <input type="text" id="inputBuscarTerrHist" placeholder="Buscar número o Negocios..." autocomplete="off" style="
            width:100%; padding:8px 12px; border:1.5px solid #cbd5e1; border-radius:10px; font-size:13px; font-weight:600; box-sizing:border-box; outline:none; margin-bottom:10px; font-family:inherit; background:#ffffff; color:#0f172a; flex-shrink:0;
          "/>
          <div id="listaTerrHistOpciones" style="overflow-y:auto; flex:1; min-height:0; max-height:280px; display:flex; flex-direction:column; gap:5px; border:1px solid #e2e8f0; border-radius:14px; padding:6px; background:#f8fafc;"></div>
        </div>
      `;

      document.body.appendChild(subModal);
      const cerrarSub = () => {
        window.reproducirSonidoClick("tap");
        if (document.body.contains(subModal)) document.body.removeChild(subModal);
      };
      subModal.querySelector("#btnCerrarSubModalTerr").onclick = cerrarSub;
      subModal.onclick = (e) => { if (e.target === subModal) cerrarSub(); };

      const listEl = subModal.querySelector("#listaTerrHistOpciones");
      const searchEl = subModal.querySelector("#inputBuscarTerrHist");

      function renderOpcionesTerr(filtro = "") {
        const f = filtro.trim().toLowerCase();
        listEl.innerHTML = "";

        if (!f || "todos".includes(f)) {
          const esTodos = !terrFiltroSel;
          const itemTodos = document.createElement("div");
          itemTodos.style.cssText = `display:flex; align-items:center; justify-content:space-between; padding:9px 12px; border-radius:10px; cursor:pointer; background:${esTodos ? 'rgba(37,99,235,0.1)' : '#ffffff'}; border:1.5px solid ${esTodos ? '#2563eb' : '#e2e8f0'}; font-weight:800; font-size:13.5px; color:${esTodos ? '#1d4ed8' : '#0f172a'};`;
          itemTodos.innerHTML = `<span>Todos los territorios</span>${esTodos ? '<span style="color:#2563eb;">✓</span>' : ''}`;
          itemTodos.onclick = () => {
            window.reproducirSonidoClick("success");
            terrFiltroSel = "";
            actualizarEtiquetasFiltrosHistorial();
            renderizarListaFiltrada();
            if (document.body.contains(subModal)) document.body.removeChild(subModal);
          };
          listEl.appendChild(itemTodos);
        }

        const filtradas = opciones.filter(op => !f || op.label.toLowerCase().includes(f) || op.val.toLowerCase().includes(f));
        if (filtradas.length === 0 && f && !"todos".includes(f)) {
          listEl.innerHTML = '<div style="padding:16px; text-align:center; font-size:12.5px; color:#94a3b8;">No se encontraron territorios</div>';
          return;
        }

        filtradas.forEach(op => {
          const esAct = String(terrFiltroSel).toLowerCase() === String(op.val).toLowerCase();
          const row = document.createElement("div");
          row.style.cssText = `display:flex; align-items:center; justify-content:space-between; padding:9px 12px; border-radius:10px; cursor:pointer; background:${esAct ? 'rgba(37,99,235,0.1)' : '#ffffff'}; border:1px solid ${esAct ? '#93c5fd' : '#e2e8f0'}; font-weight:700; font-size:13.5px; color:${esAct ? '#1d4ed8' : '#1e293b'};`;
          row.innerHTML = `<span>${op.label}</span>${esAct ? '<span style="color:#2563eb; font-weight:900;">✓</span>' : ''}`;
          row.onclick = () => {
            window.reproducirSonidoClick("success");
            terrFiltroSel = op.val;
            actualizarEtiquetasFiltrosHistorial();
            renderizarListaFiltrada();
            if (document.body.contains(subModal)) document.body.removeChild(subModal);
          };
          listEl.appendChild(row);
        });
      }

      renderOpcionesTerr();
      searchEl.addEventListener("input", () => renderOpcionesTerr(searchEl.value));
    }

    // Selector personalizado de Visita del S.C. en Historial (muestra únicamente visitas registradas)
    function abrirSelectorVisitaHistorial() {
      window.reproducirSonidoClick("tap");
      const repsActuales = sanitizarReportesAcumulados(deduplicarListaReportes(JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]")))
        .filter(r => perteneceAVersionActiva(r));
      const periodos = obtenerPeriodosVisitaSC(repsActuales);

      const subModal = document.createElement("div");
      subModal.className = "terrosa-modal-overlay";
      subModal.style.zIndex = "1000005";

      let listaHtml = "";
      if (periodos.length === 0) {
        listaHtml = '<div style="text-align:center; padding:24px 12px; font-size:13px; color:#64748b; font-weight:600;">No hay territorios marcados con "Trabajado durante la Visita del S.C." todavía.</div>';
      } else {
        listaHtml = periodos.map(pv => {
          const esAct = visitaFiltroKey === pv.key;
          return `
            <div class="opcion-visita-hist-item" data-key="${pv.key}" data-label="${pv.label}" data-anio-srv="${pv.anioSrv}" data-mes="${pv.mes}" style="
              display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-radius:14px; cursor:pointer; background:${esAct ? 'rgba(37,99,235,0.08)' : '#f8fafc'}; border:1.5px solid ${esAct ? '#2563eb' : '#e2e8f0'}; transition:all 0.15s ease;
            ">
              <div style="font-size:14px; font-weight:800; color:${esAct ? '#1d4ed8' : '#1e293b'};">${pv.label} (${pv.count})</div>
              ${esAct ? '<span style="font-size:16px; color:#2563eb; font-weight:900;">✓</span>' : ''}
            </div>
          `;
        }).join("");
      }

      subModal.innerHTML = `
        <div class="terrosa-modal-card" style="max-width:320px; padding:20px 18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Filtrar por Visita</h3>
            <button id="btnCerrarSubModalVisita" class="btn-icon-square">✕</button>
          </div>
          <p style="margin:0 0 12px 0; font-size:12.5px; color:#64748b;">Selecciona la visita del Superintendente de Circuito:</p>
          <div style="display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto;">
            ${listaHtml}
          </div>
        </div>
      `;

      document.body.appendChild(subModal);
      const cerrarSub = () => {
        window.reproducirSonidoClick("tap");
        if (document.body.contains(subModal)) document.body.removeChild(subModal);
      };
      subModal.querySelector("#btnCerrarSubModalVisita").onclick = cerrarSub;
      subModal.onclick = (e) => { if (e.target === subModal) cerrarSub(); };

      subModal.querySelectorAll(".opcion-visita-hist-item").forEach(item => {
        item.onclick = () => {
          window.reproducirSonidoClick("success");
          if (!visitaFiltroKey) {
            prevAnioAntesVisita = filtroAnioSel;
            prevMesesAntesVisita = new Set(mesesHistorialSel);
          }
          visitaFiltroKey = item.dataset.key;
          visitaFiltroLabel = item.dataset.label;
          if (item.dataset.anioSrv) filtroAnioSel = item.dataset.anioSrv;
          if (item.dataset.mes) mesesHistorialSel = new Set([item.dataset.mes]);
          actualizarEtiquetasFiltrosHistorial();
          renderizarListaFiltrada();
          if (document.body.contains(subModal)) document.body.removeChild(subModal);
        };
      });
    }

    if (btnAnioFiltro) {
      btnAnioFiltro.onclick = () => abrirSelectorAnioHistorial();
    }

    if (btnTerrFiltro) {
      btnTerrFiltro.onclick = () => abrirSelectorTerritorioHistorial();
    }

    if (btnVisitaFiltro) {
      btnVisitaFiltro.onclick = (e) => {
        if (e.target && e.target.closest("#btnQuitarVisitaHistorial")) return;
        abrirSelectorVisitaHistorial();
      };
    }

    if (btnQuitarVisita) {
      btnQuitarVisita.onclick = (e) => {
        e.stopPropagation();
        window.reproducirSonidoClick("tap");
        visitaFiltroKey = "";
        visitaFiltroLabel = "";
        if (prevAnioAntesVisita !== null) {
          filtroAnioSel = prevAnioAntesVisita;
          prevAnioAntesVisita = null;
        }
        if (prevMesesAntesVisita !== null) {
          mesesHistorialSel = new Set(prevMesesAntesVisita);
          prevMesesAntesVisita = null;
        }
        actualizarEtiquetasFiltrosHistorial();
        renderizarListaFiltrada();
      };
    }

    // Selector de Meses en Historial (1 mes, varios meses o todos)
    function abrirSelectorMesesHistorial(mesesActuales, onAplicar) {
      window.reproducirSonidoClick("tap");
      const subModal = document.createElement("div");
      subModal.className = "terrosa-modal-overlay submodal-meses";
      subModal.style.zIndex = "1000005";

      const mesActual = String(new Date().getMonth() + 1).padStart(2, "0");
      const mesesTemp = new Set(mesesActuales);

      let itemsHtml = "";
      NOMBRES_MESES.forEach(m => {
        const isChecked = mesesTemp.has(m.num);
        const isCurrent = (m.num === mesActual);
        itemsHtml += `
          <div id="itemMesHist_${m.num}" style="display:flex; align-items:center; justify-content:space-between; padding:7px 10px; border-radius:10px; background:${isChecked ? 'rgba(26,115,232,0.1)' : 'transparent'}; border:1px solid ${isChecked ? '#93c5fd' : 'transparent'}; transition:all 0.15s ease;">
            <label style="display:flex; align-items:center; gap:10px; cursor:pointer; flex:1; margin:0;">
              <input type="checkbox" value="${m.num}" class="chk-mes-hist" ${isChecked ? 'checked' : ''} style="width:17px; height:17px; accent-color:#1a73e8; cursor:pointer;"/>
              <span style="font-weight:700; font-size:14px; color:#1e293b;">${m.nombre} ${isCurrent ? '<span style="font-size:10px; font-weight:800; color:#2563eb; background:#dbeafe; padding:2px 6px; border-radius:6px; margin-left:4px;">Actual</span>' : ''}</span>
            </label>
            <button type="button" class="btn-solo-mes-hist" data-mes="${m.num}" title="Ver solo ${m.nombre}" style="font-size:11px; padding:3px 8px; border-radius:6px; border:1.5px solid #cbd5e1; background:#ffffff; color:#334155; font-weight:800; cursor:pointer;">
              Solo
            </button>
          </div>
        `;
      });

      subModal.innerHTML = `
        <div class="terrosa-modal-card" style="max-width:320px; padding:20px 18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Filtrar Historial por Mes</h3>
            <button id="btnCerrarSubModalMeses" class="btn-icon-square">✕</button>
          </div>
          <p style="margin:0 0 10px 0; font-size:12.5px; color:#64748b;">Elige uno, varios o todos los meses:</p>

          <!-- Botones de selección rápida -->
          <div style="display:flex; gap:6px; margin-bottom:10px;">
            <button type="button" id="btnMesActualSubModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; cursor:pointer;">
              Actual
            </button>
            <button type="button" id="btnTodosMesesSubModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; cursor:pointer;">
              Todos
            </button>
            <button type="button" id="btnLimpiarMesesSubModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #fee2e2; background:#fff5f5; color:#dc2626; cursor:pointer;">
              Limpiar
            </button>
          </div>
          
          <div id="listaMesesCheckSubModal" style="max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:3px; border:1px solid #e2e8f0; border-radius:14px; padding:6px; margin-bottom:14px; background:#f8fafc;">
            ${itemsHtml}
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <button id="btnCancelarSubModalMeses" style="background:#f1f5f9; border:none; border-radius:12px; padding:11px 14px; font-size:13px; font-weight:700; color:#475569; cursor:pointer;">
              Cancelar
            </button>
            <button id="btnAplicarSubModalMeses" style="flex:1; background:linear-gradient(135deg, #1a73e8, #1557b0); border:none; border-radius:12px; padding:11px; font-size:14px; font-weight:800; color:white; cursor:pointer; box-shadow:0 3px 10px rgba(26,115,232,0.3);">
              Aplicar
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(subModal);

      setTimeout(() => {
        const curElem = subModal.querySelector(`#itemMesHist_${mesActual}`);
        if (curElem) curElem.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 60);

      const cerrarSub = () => {
        window.reproducirSonidoClick("tap");
        if (document.body.contains(subModal)) document.body.removeChild(subModal);
      };

      subModal.querySelector("#btnCerrarSubModalMeses").onclick = cerrarSub;
      subModal.querySelector("#btnCancelarSubModalMeses").onclick = cerrarSub;
      subModal.onclick = (e) => {
        if (e.target === subModal) cerrarSub();
      };

      const chks = subModal.querySelectorAll(".chk-mes-hist");
      const actualizarEstilos = () => {
        chks.forEach(c => {
          const itemRow = c.closest("[id^='itemMesHist_']");
          if (itemRow) {
            itemRow.style.background = c.checked ? 'rgba(26,115,232,0.1)' : 'transparent';
            itemRow.style.borderColor = c.checked ? '#93c5fd' : 'transparent';
          }
        });
      };

      subModal.querySelector("#btnMesActualSubModal").onclick = () => {
        window.reproducirSonidoClick("tap");
        chks.forEach(c => c.checked = (c.value === mesActual));
        actualizarEstilos();
      };

      subModal.querySelector("#btnTodosMesesSubModal").onclick = () => {
        window.reproducirSonidoClick("tap");
        chks.forEach(c => c.checked = true);
        actualizarEstilos();
      };

      subModal.querySelector("#btnLimpiarMesesSubModal").onclick = () => {
        window.reproducirSonidoClick("tap");
        chks.forEach(c => c.checked = false);
        actualizarEstilos();
      };

      subModal.querySelectorAll(".btn-solo-mes-hist").forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const mesElegido = btn.dataset.mes;
          window.reproducirSonidoClick("success");
          if (document.body.contains(subModal)) document.body.removeChild(subModal);
          onAplicar(new Set([mesElegido]));
        };
      });

      chks.forEach(c => {
        c.onchange = () => {
          window.reproducirSonidoClick("toggle");
          actualizarEstilos();
        };
      });

      subModal.querySelector("#btnAplicarSubModalMeses").onclick = () => {
        window.reproducirSonidoClick("success");
        const resSet = new Set();
        chks.forEach(c => {
          if (c.checked) resSet.add(c.value);
        });
        if (document.body.contains(subModal)) document.body.removeChild(subModal);
        onAplicar(resSet);
      };
    }

    btnMesesFiltro.onclick = () => {
      abrirSelectorMesesHistorial(mesesHistorialSel, (nuevosMeses) => {
        mesesHistorialSel = nuevosMeses;
        visitaFiltroKey = "";
        visitaFiltroLabel = "";
        prevAnioAntesVisita = null;
        prevMesesAntesVisita = null;
        actualizarEtiquetasFiltrosHistorial();
        renderizarListaFiltrada();
      });
    };

    renderizarListaFiltrada();
  };

  // 6.2. Modal para Editar un Registro existente — Rediseño Minimalista
  function abrirModalEditarRegistro(id, callback) {
    window.reproducirSonidoClick("tap");
    const lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const rep = lista.find(r => r.id === id);
    if (!rep) return;

    const fechaISO = parsearFechaReporte(rep.fecha).fechaISO || obtenerFechaLocalISO();
    const capitanesEdit = obtenerListaCapitanesCompleta();
    if (rep.capitan && !capitanesEdit.includes(rep.capitan)) {
      capitanesEdit.unshift(rep.capitan);
    }

    const numTLimpio = obtenerNumeroTerritorioLimpio(rep.territorioId, rep.territorioNumero);
    const itemT = (window.TERRITORIOS_DATA && Array.isArray(window.TERRITORIOS_DATA))
      ? window.TERRITORIOS_DATA.find(x => {
        const n = x.datos.numeroTerritorio !== undefined ? x.datos.numeroTerritorio : x.datos.id;
        return String(obtenerNumeroTerritorioLimpio(x.datos.id, n)) === String(numTLimpio);
      })
      : null;

    const cuadrasDisponibles = (itemT && itemT.datos.poligonos)
      ? itemT.datos.poligonos.filter(pol => typeof window.esCuadraPredicable === "function" ? window.esCuadraPredicable(pol) : true)
      : [];

    const repCuadrasList = Array.isArray(rep.cuadras) ? rep.cuadras : (rep.cuadras ? String(rep.cuadras).split(",") : []);
    function estaCuadraEnReporte(cPolId) {
      const variantes = obtenerVariantesIdCuadra(cPolId, numTLimpio);
      const cortoPol = aCodigoCortoCuadra(cPolId, numTLimpio);
      return repCuadrasList.some(c => {
        const cStr = String(c || "").trim();
        if (!cStr) return false;
        const cortoC = aCodigoCortoCuadra(cStr, numTLimpio);
        return cortoC === cortoPol || variantes.includes(cStr) || cStr === cPolId;
      });
    }

    let cuadrasHtml = "";
    if (cuadrasDisponibles.length === 0) {
      cuadrasHtml = `<div style="font-size:12px; color:#94a3b8; text-align:center; padding:10px;">${repCuadrasList.length > 0 ? repCuadrasList.join(', ') : 'Sin cuadras registradas'}</div>`;
    } else {
      cuadrasHtml = cuadrasDisponibles.map(pol => {
        const polId = pol.id || ("Cuadra" + pol.numeroCuadra + "_Territorio" + numTLimpio);
        const isChecked = estaCuadraEnReporte(polId);
        const label = pol.label ? String(pol.label).trim() : (pol.numeroCuadra ? `Cuadra ${pol.numeroCuadra}` : formatearEtiquetaCuadraCorta(polId));
        return `
          <label class="chip-cuadra-item ${isChecked ? 'selected' : ''}" style="
            display:flex; align-items:center; gap:9px; padding:7px 10px; border-radius:10px; cursor:pointer; background:${isChecked ? 'rgba(37,99,235,0.08)' : '#ffffff'}; border:1px solid ${isChecked ? '#93c5fd' : '#e2e8f0'}; transition:all 0.15s ease;
          ">
            <input type="checkbox" value="${escaparTextoSeguro(polId)}" class="chk-edit-cuadra" ${isChecked ? 'checked' : ''} style="width:16px; height:16px; accent-color:#2563eb; cursor:pointer;" />
            <span style="font-size:13px; font-weight:700; color:#1e293b; flex:1;">${escaparTextoSeguro(label)}</span>
          </label>
        `;
      }).join("");
    }

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:360px; max-height:88vh; display:flex; flex-direction:column; padding:22px 20px; box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
          <h3 style="margin:0; color:#0f172a; font-size:18px; font-weight:800;">Editar Registro</h3>
          <button id="btnCerrarModalEditReg" class="btn-icon-square">✕</button>
        </div>
        <div style="font-size:13px; font-weight:700; color:#2563eb; margin-bottom:12px;">Territorio ${escaparTextoSeguro(numTLimpio)}</div>

        <div style="display:flex; flex-direction:column; gap:11px; overflow-y:auto; padding-right:2px; flex:1;">
          <div style="position:relative;">
            <label style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">Capitán</label>
            <div style="display:flex; align-items:center; position:relative;">
              <input type="text" id="editCapitanInput" value="${escaparTextoSeguro(rep.capitan || '')}" placeholder="Escribe aquí..." autocomplete="off" style="
                width:100%; padding:10px 32px 10px 12px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14px; font-weight:700; box-sizing:border-box; margin-top:3px; outline:none; font-family:inherit; background:#fff; color:#0f172a;
              "/>
              <span id="badgeEditCapitanEstado" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); pointer-events:none;"></span>
            </div>
            <div id="editSugerenciasCapitan" style="
              display:none; position:absolute; top:calc(100% + 4px); left:0; right:0; z-index:99999; background:#fff; border:1.5px solid #3b82f6; border-radius:12px; box-shadow:0 8px 24px rgba(0,0,0,0.18); max-height:190px; overflow-y:auto;
            "></div>
          </div>

          <div>
            <label style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">Fecha</label>
            <input type="date" id="editFecha" value="${fechaISO}" style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:13.5px; font-weight:600; box-sizing:border-box; margin-top:3px; outline:none; font-family:inherit;"/>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
              <label style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">Cuadras trabajadas</label>
              ${cuadrasDisponibles.length > 0 ? `
                <button id="btnToggleEditCuadras" type="button" style="
                  background:#ef4444; color:#ffffff; border:none; border-radius:16px; padding:4px 10px; font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 2px 5px rgba(239,68,68,0.25);
                ">Seleccionar todas</button>
              ` : ''}
            </div>
            <div id="editContenedorCuadras" style="
              max-height:160px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:12px; padding:7px; background:#f8fafc; display:flex; flex-direction:column; gap:5px;
            ">
              ${cuadrasHtml}
            </div>
          </div>

          <div>
            <label style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">Comentario</label>
            <input type="text" id="editComentario" value="${escaparTextoSeguro(rep.comentario || '')}" placeholder="Escribe aquí..." style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:13.5px; box-sizing:border-box; margin-top:3px; outline:none; font-family:inherit;"/>
          </div>

          <label style="display:flex; align-items:center; gap:7px; font-size:12px; font-weight:700; color:#475569; cursor:pointer; user-select:none; padding:2px 0;">
            <input type="checkbox" id="editVisitaSC" ${esReporteVisitaSC(rep) ? "checked" : ""} style="width:15px; height:15px; cursor:pointer; accent-color:#1a73e8;"/>
            <span>Trabajado durante la Visita del S.C.</span>
          </label>
        </div>

        <div style="display:flex; gap:8px; margin-top:14px; padding-top:4px;">
          <button id="btnCancelarEdicion" style="flex:1; padding:11px; background:#f1f5f9; border:none; border-radius:12px; font-weight:700; color:#475569; cursor:pointer; font-size:13.5px;">Cancelar</button>
          <button id="btnGuardarEdicion" style="flex:1; padding:11px; background:linear-gradient(135deg, #1a73e8, #1557b0); border:none; border-radius:12px; font-weight:800; color:white; cursor:pointer; font-size:13.5px; box-shadow:0 3px 10px rgba(26,115,232,0.3);">Guardar</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.querySelector("#btnCerrarModalEditReg").onclick = cerrar;
    vincularAutocompleteCapitan(
      modal.querySelector("#editCapitanInput"),
      modal.querySelector("#editSugerenciasCapitan"),
      modal.querySelector("#badgeEditCapitanEstado")
    );
    modal.querySelector("#btnCancelarEdicion").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    const btnToggle = modal.querySelector("#btnToggleEditCuadras");
    if (btnToggle) {
      btnToggle.onclick = () => {
        window.reproducirSonidoClick("tap");
        const chks = modal.querySelectorAll(".chk-edit-cuadra");
        if (chks.length === 0) return;
        const todas = Array.from(chks).every(c => c.checked);
        chks.forEach(c => {
          c.checked = !todas;
          const chip = c.closest(".chip-cuadra-item");
          if (chip) {
            chip.classList.toggle("selected", !todas);
            chip.style.background = !todas ? 'rgba(37,99,235,0.08)' : '#ffffff';
            chip.style.borderColor = !todas ? '#93c5fd' : '#e2e8f0';
          }
        });
        btnToggle.textContent = todas ? "Seleccionar todas" : "Desmarcar todas";
      };
    }

    modal.querySelectorAll(".chk-edit-cuadra").forEach(c => {
      c.onchange = () => {
        window.reproducirSonidoClick("toggle");
        const chip = c.closest(".chip-cuadra-item");
        if (chip) {
          chip.classList.toggle("selected", c.checked);
          chip.style.background = c.checked ? 'rgba(37,99,235,0.08)' : '#ffffff';
          chip.style.borderColor = c.checked ? '#93c5fd' : '#e2e8f0';
        }
      };
    });

    modal.querySelector("#btnGuardarEdicion").onclick = () => {
      const capitanRaw = (modal.querySelector("#editCapitanInput").value || "").trim();
      const capitanOficial = resolverCapitanOficial(capitanRaw);
      if (!capitanOficial) {
        mostrarToastDiscreto("Selecciona un hermano de la lista oficial de capitanes.");
        modal.querySelector("#editCapitanInput").focus();
        return;
      }
      const nuevoCapitan = capitanOficial;
      const nuevaFecha = modal.querySelector("#editFecha").value;
      const nuevoComentario = modal.querySelector("#editComentario").value.trim();

      if (!nuevoCapitan) {
        mostrarToastDiscreto("Ingresa el nombre del capitán.");
        return;
      }
      if (!nuevaFecha) {
        mostrarToastDiscreto("Ingresa una fecha.");
        return;
      }

      const chksEdit = Array.from(modal.querySelectorAll(".chk-edit-cuadra:checked"));
      if (cuadrasDisponibles.length > 0 && chksEdit.length === 0) {
        mostrarToastDiscreto("Selecciona al menos una cuadra trabajada.");
        return;
      }

      if (chksEdit.length > 0) {
        const nuevasCuadrasIds = chksEdit.map(c => aCodigoCortoCuadra(c.value, numTLimpio));
        const nuevasCuadrasLabels = chksEdit.map(c => {
          const val = c.value;
          const polData = (itemT && itemT.datos.poligonos) ? itemT.datos.poligonos.find(p => p.id === val) : null;
          return (polData && polData.label) ? String(polData.label).trim() : formatearEtiquetaCuadraCorta(val);
        });
        rep.cuadras = nuevasCuadrasIds;
        rep.cuadrasLabels = nuevasCuadrasLabels;
        rep.cuadrasTotal = chksEdit.length;
        rep.totalCuadrasTerritorio = cuadrasDisponibles.length || chksEdit.length;
      }

      const editVisitaChk = modal.querySelector("#editVisitaSC");
      rep.capitan = nuevoCapitan;
      rep.fecha = nuevaFecha;
      rep.comentario = nuevoComentario;
      rep.visitaSC = editVisitaChk ? Boolean(editVisitaChk.checked) : esReporteVisitaSC(rep);
      rep.estado = "APROBADO";

      localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(lista));

      // Sincronizar en la nube con Google Sheets
      if (URL_API_GOOGLE_SHEETS) {
        fetch(URL_API_GOOGLE_SHEETS, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ accion: "editar_reporte", action: "editar_reporte", reporte: rep, reporteId: rep.id, id: rep.id })
        }).catch(err => console.warn("Error enviando edición a Google Sheets:", err));
      }

      // Si hay filtros o colores, refrescar
      if (typeof window.ejecutarFiltroFecha === "function") {
        window.ejecutarFiltroFecha();
      } else if (typeof window.actualizarColoresCuadrasCapitan === "function") {
        window.actualizarColoresCuadrasCapitan();
      }

      window.reproducirSonidoClick("success");
      mostrarToastDiscreto("Registro actualizado");
      cerrar();
      if (callback) callback();
    };
  }

  // Helper para detectar qué cuadras de un territorio ya se trabajaron en un mes específico y con qué fecha
  function obtenerInfoCuadrasTrabajadasEnMes(territorioId, territorioNumero, anioTarget, mesTarget) {
    const mapaCuadras = new Map();
    const listaReportesT = [];
    const numTarget = obtenerNumeroTerritorioLimpio(territorioId, territorioNumero);
    const lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    lista.forEach(r => {
      if (!perteneceAVersionActiva(r)) return;
      const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
      if (numR === numTarget || String(r.territorioId) === String(territorioId)) {
        const p = parsearFechaReporte(r.fecha);
        if (p.anio === String(anioTarget) && parseInt(p.mes, 10) === parseInt(mesTarget, 10)) {
          listaReportesT.push({
            fecha: p.fechaDisplay,
            capitan: r.capitan || "Capitán",
            cuadras: r.cuadras || []
          });
          if (Array.isArray(r.cuadras)) {
            r.cuadras.forEach(cId => {
              const variantes = obtenerVariantesIdCuadra(cId, numR);
              variantes.forEach(vId => {
                if (!mapaCuadras.has(vId)) {
                  mapaCuadras.set(vId, {
                    fechaDisplay: p.fechaDisplay,
                    capitan: r.capitan || "Capitán"
                  });
                }
              });
            });
          }
        }
      }
    });
    return { mapaCuadras, listaReportesT };
  }

  // 7. Modal de Registro de Territorio / Cuadras — Modo Lote (Múltiples territorios) con Autocompletado Oficial
  window.abrirModalRegistroTerritorio = function (preTerritorioId, preCuadraId) {
    window.reproducirSonidoClick("tap");
    const capitanActivo = window.getCapitanNombre() || "Koke";
    const hoy = obtenerFechaLocalISO();

    let territorioActivo = preTerritorioId;
    if (!territorioActivo) {
      const select = document.getElementById("selectorTerritorios");
      if (select && select.value) territorioActivo = select.value;
    }

    // Lista en memoria de territorios agregados en este reporte en lote
    let territoriosEnLote = [];

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card terrosa-modal-large" style="padding:20px 18px; max-width:440px; max-height:calc(var(--vvh, 100dvh) - 24px); display:flex; flex-direction:column; box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
          <div>
            <h3 style="margin:0; color:#0f172a; font-size:18.5px; font-weight:800;">Reportar Territorios</h3>
            <span style="font-size:11.5px; color:#64748b; font-weight:600;">Agrega uno o varios territorios y guarda todo junto</span>
          </div>
          <button id="btnCerrarModalReg" class="btn-icon-square">✕</button>
        </div>

        <div style="display:flex; flex-direction:column; gap:11px; flex:1; min-height:0; overflow-y:auto; padding-right:2px; -webkit-overflow-scrolling:touch;">
          <!-- Encabezado del reporte: Capitán oficial y Fecha -->
          <div style="display:flex; gap:10px; align-items:flex-start;">
            <div style="flex:1.2; position:relative;">
              <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase; display:flex; justify-content:space-between;">
                <span>Capitán</span>
                <span style="font-size:10px; color:#2563eb; font-weight:700;">Lista oficial</span>
              </label>
              <div style="display:flex; align-items:center; position:relative;">
                <input type="text" id="regInputCapitan" value="" placeholder="Capitán..." autocomplete="off" style="
                  width:100%; padding:10px 32px 10px 12px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14px; font-weight:700; box-sizing:border-box; margin-top:3px; background:#fff; outline:none; font-family:inherit; color:#0f172a;
                "/>
                <span id="badgeRegCapitanEstado" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); pointer-events:none;"></span>
              </div>
              <div id="regSugerenciasCapitan" style="
                display:none; position:absolute; top:calc(100% + 4px); left:0; right:0; z-index:99999; background:#fff; border:1.5px solid #3b82f6; border-radius:12px; box-shadow:0 8px 24px rgba(0,0,0,0.18); max-height:190px; overflow-y:auto;
              "></div>
            </div>

            <div style="flex:0.8;">
              <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase;">Fecha</label>
              <input type="date" id="regFecha" value="${hoy}" style="
                width:100%; padding:10px 10px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:13px; font-weight:700; box-sizing:border-box; margin-top:3px; background:#fff; outline:none; font-family:inherit;
              "/>
            </div>
          </div>

          <!-- Tarjeta de Selección de Territorio y Cuadras -->
          <div class="reg-tarjeta-seleccion" style="background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:16px; padding:12px 12px 14px; display:flex; flex-direction:column; gap:10px;">
            <div>
              <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase;">Territorio</label>
              <div class="reg-custom-select-wrap" id="regCustomSelectWrap" style="position:relative; margin-top:3px;">
                <button type="button" id="regSelectTerritorioTrigger" class="reg-select-trigger" title="Seleccionar territorio">
                  <span id="regSelectTerritorioLabel" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Selecciona aquí...</span>
                  <span style="font-size:11px; color:#64748b; margin-left:6px; flex-shrink:0;">▾</span>
                </button>

                <div id="regSelectTerritorioDropdown" class="reg-select-dropdown" style="display:none;">
                  <div class="reg-select-search-box">
                    <input type="text" id="regSelectTerritorioSearch" placeholder="Escribe aquí..." autocomplete="off" />
                  </div>
                  <div id="regSelectTerritorioList" class="reg-select-options-list"></div>
                </div>
                <select id="regSelectTerritorio" style="display:none;">
                  <option value="">Selecciona aquí...</option>
                </select>
              </div>
            </div>

            <!-- Cuadras trabajadas -->
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase;">Cuadras trabajadas</label>
                <button id="btnToggleTodasCuadras" type="button" style="
                  background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; border-radius:10px; padding:5px 12px; font-size:11.5px; font-weight:700; cursor:pointer; transition:transform 0.15s;
                ">Seleccionar todas</button>
              </div>
              
              <div id="regContenedorCuadras" style="
                max-height:160px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:12px; padding:8px; background:#ffffff; display:flex; flex-direction:column; gap:5px;
              ">
                <div style="font-size:12.5px; color:#94a3b8; text-align:center; padding:14px;">Elige un territorio para ver sus cuadras</div>
              </div>
            </div>

            <!-- Comentario opcional -->
            <details class="comentario-desplegable" style="background:#ffffff; border-radius:12px; padding:6px 10px;">
              <summary style="font-size:12px; font-weight:700; color:#64748b; cursor:pointer;">Comentario (opcional)</summary>
              <textarea id="regComentario" rows="2" placeholder="Escribe aquí..." style="width:100%; margin-top:6px; padding:8px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box; outline:none; font-family:inherit;"></textarea>
            </details>

            <!-- Casilla Visita SC -->
            <label style="display:flex; align-items:center; gap:7px; font-size:12px; font-weight:700; color:#475569; cursor:pointer; user-select:none; padding:2px 0;">
              <input type="checkbox" id="regVisitaSC" style="width:15px; height:15px; cursor:pointer; accent-color:#1a73e8;"/>
              <span>Trabajado durante la Visita del S.C.</span>
            </label>

            <!-- Botón para añadir este territorio al lote -->
            <button id="btnAgregarTerritorioLote" type="button" class="terrosa-btn-primary" style="width:100%; height:40px; font-size:13.5px;">
              <span>+ Agregar territorio al reporte</span>
            </button>
          </div>

          <!-- Lista acumulada de territorios en lote -->
          <div id="regSeccionLote" style="display:flex; flex-direction:column; gap:6px; margin-top:2px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label style="font-size:11.5px; font-weight:800; color:#334155; text-transform:uppercase;">
                Territorios listos (<span id="regConteoLote">0</span>)
              </label>
              <span id="regAvisoLote" style="font-size:11px; color:#94a3b8; font-weight:600;">Opcional</span>
            </div>
            <div id="regListaLoteCards" style="max-height:140px; overflow-y:auto; display:flex; flex-direction:column; gap:6px;">
              <div id="regMsgLoteVacio" style="font-size:12px; color:#94a3b8; text-align:center; padding:10px; border:1px dashed #cbd5e1; border-radius:12px; background:#f8fafc;">
                Ningún territorio agregado a la lista aún
              </div>
            </div>
          </div>
        </div>

        <!-- Botón de Guardar Definitivo -->
        <div style="margin-top:12px; flex-shrink:0;">
          <button id="btnEnviarReporte" class="terrosa-btn-primary" style="width:100%; height:46px; font-size:15px; border-radius:14px;">Guardar Reporte</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.querySelector("#btnCerrarModalReg").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    // Vincular autocompletado y validación de capitán
    const inputCap = modal.querySelector("#regInputCapitan");
    const dropdownCap = modal.querySelector("#regSugerenciasCapitan");
    const badgeCap = modal.querySelector("#badgeRegCapitanEstado");
    vincularAutocompleteCapitan(inputCap, dropdownCap, badgeCap);

    // Configuración del Selector de Territorio Personalizado e Instantáneo (un solo toque sin botón Aceptar)
    const selectTerr = modal.querySelector("#regSelectTerritorio");
    const triggerTerr = modal.querySelector("#regSelectTerritorioTrigger");
    const dropdownTerr = modal.querySelector("#regSelectTerritorioDropdown");
    const searchTerr = modal.querySelector("#regSelectTerritorioSearch");
    const listTerr = modal.querySelector("#regSelectTerritorioList");
    const labelTerr = modal.querySelector("#regSelectTerritorioLabel");

    const opcionesTerr = [];
    if (window.TERRITORIOS_DATA && Array.isArray(window.TERRITORIOS_DATA)) {
      window.TERRITORIOS_DATA.forEach(t => {
        const d = t.datos || {};
        const rawNum = d.numeroTerritorio !== undefined ? String(d.numeroTerritorio) : String(d.id || "");
        const esNeg = rawNum.toLowerCase().includes("negocio") || String(d.id || "").toLowerCase().includes("negocio");
        const numLabel = esNeg ? "Negocios" : (d.numeroTerritorio !== undefined ? d.numeroTerritorio : d.id);
        const label = esNeg ? "Territorio Negocios" : `Territorio ${numLabel}`;
        const optInfo = {
          id: d.id,
          num: numLabel,
          label: label,
          esNeg: esNeg
        };
        opcionesTerr.push(optInfo);

        const opt = document.createElement("option");
        opt.value = d.id;
        opt.textContent = label;
        const esCoincidencia = territorioActivo && (
          String(d.id).toLowerCase() === String(territorioActivo).toLowerCase() ||
          String(d.numeroTerritorio) === String(territorioActivo) ||
          String(d.id).toLowerCase() === ('territorio' + String(territorioActivo)).toLowerCase()
        );
        if (esCoincidencia) {
          opt.selected = true;
          selectTerr.value = d.id;
          if (labelTerr) labelTerr.textContent = label;
        }
        selectTerr.appendChild(opt);
      });
    }

    function renderizarOpcionesTerr(filtro = "") {
      if (!listTerr) return;
      listTerr.innerHTML = "";
      const f = filtro.trim().toLowerCase();
      const filtradas = opcionesTerr.filter(op => {
        if (!f) return true;
        return op.label.toLowerCase().includes(f) || String(op.num).toLowerCase().includes(f) || String(op.id).toLowerCase().includes(f);
      });

      if (filtradas.length === 0) {
        const vacio = document.createElement("div");
        vacio.style.cssText = "padding:12px; font-size:12px; color:#94a3b8; text-align:center;";
        vacio.textContent = "No se encontraron territorios";
        listTerr.appendChild(vacio);
        return;
      }

      filtradas.forEach(op => {
        const item = document.createElement("div");
        const estaActivo = selectTerr.value && (
          String(selectTerr.value).toLowerCase() === String(op.id).toLowerCase() ||
          String(selectTerr.value) === String(op.num)
        );
        item.className = `reg-dropdown-item ${estaActivo ? "active" : ""}`;
        item.innerHTML = `
          <span>${op.label}</span>
          ${estaActivo ? `<span style="font-size:11px; font-weight:800; color:#2563eb;">✓</span>` : ''}
        `;
        item.onclick = (e) => {
          e.stopPropagation();
          window.reproducirSonidoClick("tap");
          selectTerr.value = op.id;
          if (labelTerr) labelTerr.textContent = op.label;
          dropdownTerr.style.display = "none";
          renderizarCuadras(op.id);
        };
        listTerr.appendChild(item);
      });
    }

    renderizarOpcionesTerr();

    if (triggerTerr && dropdownTerr) {
      triggerTerr.onclick = (e) => {
        e.stopPropagation();
        window.reproducirSonidoClick("tap");
        const visible = dropdownTerr.style.display !== "none";
        dropdownTerr.style.display = visible ? "none" : "flex";
        if (!visible && searchTerr) {
          searchTerr.value = "";
          renderizarOpcionesTerr();
          const esTactil = Boolean(window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches);
          if (!esTactil) {
            setTimeout(() => searchTerr.focus(), 60);
          }
        }
      };

      if (searchTerr) {
        searchTerr.oninput = (e) => {
          renderizarOpcionesTerr(e.target.value);
        };
        searchTerr.onclick = (e) => e.stopPropagation();
      }
    }

    modal.addEventListener("click", (e) => {
      if (dropdownTerr && dropdownTerr.style.display !== "none") {
        if (!triggerTerr.contains(e.target) && !dropdownTerr.contains(e.target)) {
          dropdownTerr.style.display = "none";
        }
      }
    });

    const contenedorCuadras = modal.querySelector("#regContenedorCuadras");
    const btnToggleTodas = modal.querySelector("#btnToggleTodasCuadras");

    // Renderizar las cuadras del territorio seleccionado
    function renderizarCuadras(tId) {
      if (!tId) {
        contenedorCuadras.innerHTML = '<div style="font-size:12.5px; color:#94a3b8; text-align:center; padding:14px;">Elige un territorio para ver sus cuadras</div>';
        btnToggleTodas.textContent = "Seleccionar todas";
        return;
      }

      const item = window.TERRITORIOS_DATA.find(x => {
        const d = x.datos;
        return String(d.id).toLowerCase() === String(tId).toLowerCase() ||
               String(d.numeroTerritorio) === String(tId) ||
               String(d.id).toLowerCase() === ('territorio' + String(tId)).toLowerCase();
      });
      if (!item || !item.datos.poligonos) {
        contenedorCuadras.innerHTML = '<div style="font-size:12.5px; color:#94a3b8; text-align:center; padding:14px;">Sin cuadras registradas</div>';
        return;
      }

      const cuadrasPredicables = item.datos.poligonos.filter(pol =>
        typeof window.esCuadraPredicable === "function" ? window.esCuadraPredicable(pol) : true
      );

      // Revisar cuáles cuadras ya se trabajaron en este mes
      const numT = item.datos.numeroTerritorio !== undefined ? item.datos.numeroTerritorio : tId;
      const fechaSeleccionada = modal.querySelector("#regFecha").value || hoy;
      const pFecha = parsearFechaReporte(fechaSeleccionada);
      const infoMes = obtenerInfoCuadrasTrabajadasEnMes(tId, numT, pFecha.anio, pFecha.mes);

      let forzarHabilitarTodas = false;

      function construirListaCuadras() {
        contenedorCuadras.innerHTML = "";
        let disponiblesCount = 0;

        // Aviso si el territorio ya tiene reportes en este mes
        if (infoMes.listaReportesT.length > 0) {
          const ult = infoMes.listaReportesT[0];
          const aviso = document.createElement("div");
          aviso.style.cssText = "background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:6px 10px; margin-bottom:5px; font-size:12px; color:#1e40af; font-weight:700; display:flex; align-items:center; gap:6px;";
          aviso.innerHTML = `<span>Trabajado el <b>${ult.fecha}</b> (${ult.capitan})</span>`;
          contenedorCuadras.appendChild(aviso);
        }

        cuadrasPredicables.forEach((pol, idx) => {
          const cuadraNum = (pol.label !== null && pol.label !== undefined && String(pol.label).trim() !== "")
            ? String(pol.label).trim()
            : (idx + 1);

          const infoCuadra = infoMes.mapaCuadras.get(pol.id);
          const yaTrabajada = !!infoCuadra && !forzarHabilitarTodas;
          const isPreselected = Boolean(preCuadraId && (pol.id === preCuadraId || String(cuadraNum) === String(preCuadraId)));

          const chip = document.createElement("div");

          if (yaTrabajada) {
            // Cuadra YA HECHA: Sin casilla de verificación, fondo gris, texto tachado y subtítulo con fecha y capitán
            chip.className = "chip-cuadra-item trabajada-mes";
            chip.style.cssText = "background:#f8fafc; border:1.5px solid #cbd5e1; opacity:0.88; cursor:default; display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:9px 12px; margin-bottom:4px;";
            chip.innerHTML = `
              <div style="display:flex; align-items:center; justify-content:space-between; width:100%;">
                <span style="font-weight:700; font-size:13.5px; color:#64748b; text-decoration:line-through;">Cuadra ${cuadraNum}</span>
                <span style="font-size:10px; font-weight:800; color:#059669; background:#dcfce7; padding:2px 7px; border-radius:6px;">Hecha</span>
              </div>
              <div style="font-size:11px; color:#64748b; font-weight:500;">
                Terminada el ${infoCuadra.fechaDisplay}${infoCuadra.capitan ? ' por ' + escaparTextoSeguro(infoCuadra.capitan) : ''}
              </div>
            `;
          } else {
            // Cuadra DISPONIBLE: Con casilla de verificación activa
            disponiblesCount++;
            const estaMarcada = isPreselected;
            chip.className = `chip-cuadra-item ${estaMarcada ? "selected" : ""}`;
            chip.style.cssText = "cursor:pointer; padding:9px 12px; margin-bottom:4px;";
            chip.innerHTML = `
              <div style="display:flex; align-items:center; justify-content:space-between; width:100%;">
                <div style="display:flex; align-items:center; gap:9px;">
                  <input type="checkbox" value="${pol.id}" class="chk-cuadra" ${estaMarcada ? "checked" : ""} style="width:17px; height:17px; accent-color:#1a73e8; cursor:pointer; pointer-events:none;"/>
                  <span style="font-weight:700; font-size:13.5px; color:#0f172a;">Cuadra ${cuadraNum}</span>
                </div>
                <span style="font-size:10.5px; font-weight:700; color:#2563eb; background:#eff6ff; padding:2px 7px; border-radius:6px;">Disponible</span>
              </div>
            `;

            chip.addEventListener("click", () => {
              const chk = chip.querySelector(".chk-cuadra");
              chk.checked = !chk.checked;
              chip.classList.toggle("selected", chk.checked);
              window.reproducirSonidoClick("toggle");
              const todosChks = contenedorCuadras.querySelectorAll(".chk-cuadra");
              const todasChecked = todosChks.length > 0 && Array.from(todosChks).every(c => c.checked);
              btnToggleTodas.textContent = todasChecked ? "Desmarcar todas" : "Seleccionar disponibles";
            });
          }

          contenedorCuadras.appendChild(chip);
        });

        // Si todas las cuadras estaban terminadas en el mes
        if (disponiblesCount === 0 && cuadrasPredicables.length > 0 && !forzarHabilitarTodas) {
          btnToggleTodas.style.display = "none";
          const avisoCompleto = document.createElement("div");
          avisoCompleto.style.cssText = "font-size:12px; color:#059669; background:#dcfce7; border:1px solid #bbf7d0; border-radius:10px; padding:9px 12px; margin-top:8px; font-weight:700; text-align:center;";
          avisoCompleto.textContent = "Todas las cuadras de este territorio ya se completaron en este mes.";
          contenedorCuadras.appendChild(avisoCompleto);

          const btnReabrir = document.createElement("button");
          btnReabrir.type = "button";
          btnReabrir.style.cssText = "display:block; width:100%; margin-top:8px; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:10px; padding:8px 12px; color:#334155; font-size:12px; font-weight:700; cursor:pointer;";
          btnReabrir.textContent = "Habilitar cuadras hechas";
          btnReabrir.onclick = () => {
            forzarHabilitarTodas = true;
            btnToggleTodas.style.display = "inline-flex";
            construirListaCuadras();
          };
          contenedorCuadras.appendChild(btnReabrir);
        } else {
          btnToggleTodas.style.display = "inline-flex";
          const todosChksInicial = contenedorCuadras.querySelectorAll(".chk-cuadra");
          const todasCheckedInicial = todosChksInicial.length > 0 && Array.from(todosChksInicial).every(c => c.checked);
          btnToggleTodas.textContent = todasCheckedInicial ? "Desmarcar todas" : "Seleccionar disponibles";
        }
      }

      construirListaCuadras();
    }

    if (selectTerr.value) {
      renderizarCuadras(selectTerr.value);
    }

    selectTerr.addEventListener("change", () => {
      window.reproducirSonidoClick("tap");
      renderizarCuadras(selectTerr.value);
    });

    modal.querySelector("#regFecha").addEventListener("change", () => {
      if (selectTerr.value) {
        renderizarCuadras(selectTerr.value);
      }
    });

    btnToggleTodas.addEventListener("click", () => {
      window.reproducirSonidoClick("tap");
      const chks = contenedorCuadras.querySelectorAll(".chk-cuadra");
      if (chks.length === 0) return;
      const todas = Array.from(chks).every(c => c.checked);
      chks.forEach(c => {
        c.checked = !todas;
        const chip = c.closest(".chip-cuadra-item");
        if (chip) chip.classList.toggle("selected", !todas);
      });
      btnToggleTodas.textContent = todas ? "Seleccionar disponibles" : "Desmarcar todas";
    });

    // Función para refrescar la lista de tarjetas de lote
    function actualizarVistaLote() {
      const contenedor = modal.querySelector("#regListaLoteCards");
      const conteo = modal.querySelector("#regConteoLote");
      const aviso = modal.querySelector("#regAvisoLote");
      const btnGuardar = modal.querySelector("#btnEnviarReporte");

      conteo.textContent = territoriosEnLote.length;

      if (territoriosEnLote.length === 0) {
        contenedor.innerHTML = `
          <div id="regMsgLoteVacio" style="font-size:12px; color:#94a3b8; text-align:center; padding:10px; border:1px dashed #cbd5e1; border-radius:12px; background:#f8fafc;">
            Ningún territorio agregado a la lista aún
          </div>
        `;
        if (aviso) aviso.textContent = "Opcional";
        btnGuardar.textContent = "Guardar Reporte";
        return;
      }

      if (aviso) aviso.textContent = "Listos para enviar";
      btnGuardar.textContent = `Guardar todos los reportes (${territoriosEnLote.length})`;

      contenedor.innerHTML = territoriosEnLote.map((item, idx) => `
        <div style="
          display:flex; align-items:center; justify-content:space-between; background:#ffffff; border:1.5px solid #e2e8f0; border-radius:12px; padding:8px 12px; box-shadow:0 2px 5px rgba(0,0,0,0.03);
        ">
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-weight:800; font-size:14px; color:#0f172a;">Territorio ${item.numTLimpio}</span>
              <span style="background:#e0f2fe; color:#0369a1; font-size:11px; font-weight:700; padding:1.5px 7px; border-radius:10px;">${item.chksCount} cuadras</span>
              ${item.visitaSC ? `<span style="background:#fef3c7; color:#b45309; font-size:10.5px; font-weight:700; padding:1.5px 6px; border-radius:8px;">S.C.</span>` : ''}
            </div>
            <div style="font-size:11.5px; color:#64748b; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${item.cuadrasLabels.join(", ")}${item.comentario ? ` • <span style="color:#d97706;">${escaparTextoSeguro(item.comentario)}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn-quitar-lote" data-idx="${idx}" title="Eliminar de la lista" style="
            background:#fee2e2; border:none; border-radius:8px; width:30px; height:30px; display:flex; align-items:center; justify-content:center; color:#ef4444; cursor:pointer; margin-left:8px; flex-shrink:0;
          "><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
        </div>
      `).join("");

      contenedor.querySelectorAll(".btn-quitar-lote").forEach(btn => {
        btn.onclick = () => {
          const i = parseInt(btn.dataset.idx, 10);
          if (!isNaN(i) && i >= 0 && i < territoriosEnLote.length) {
            territoriosEnLote.splice(i, 1);
            window.reproducirSonidoClick("delete");
            actualizarVistaLote();
          }
        };
      });
    }

    // Función para extraer y validar los datos del territorio seleccionado en el formulario
    function obtenerDatosTerritorioActual() {
      const tId = selectTerr.value;
      if (!tId) return null;

      const chks = Array.from(contenedorCuadras.querySelectorAll(".chk-cuadra:checked"));
      if (chks.length === 0) return null;

      const itemT = (window.TERRITORIOS_DATA || []).find(x => {
        const d = x.datos || {};
        return String(d.id).toLowerCase() === String(tId).toLowerCase() ||
               String(d.numeroTerritorio) === String(tId) ||
               String(d.id).toLowerCase() === ("territorio" + String(tId)).toLowerCase();
      });
      const numT = itemT ? (itemT.datos.numeroTerritorio !== undefined ? itemT.datos.numeroTerritorio : tId) : tId;
      const numTLimpio = obtenerNumeroTerritorioLimpio(tId, numT);
      const cuadrasIds = chks.map(c => aCodigoCortoCuadra(c.value, numTLimpio));

      const cuadrasLabels = chks.map(c => {
        const val = c.value;
        const polData = (itemT && itemT.datos.poligonos) ? itemT.datos.poligonos.find(p => p.id === val) : null;
        return (polData && polData.label) ? String(polData.label).trim() : formatearEtiquetaCuadraCorta(val);
      });

      const cuadrasRealesT = (itemT && itemT.datos.poligonos)
        ? itemT.datos.poligonos.filter(pol => typeof window.esCuadraPredicable === "function" ? window.esCuadraPredicable(pol) : true)
        : [];
      const totalCuadras = cuadrasRealesT.length || chks.length;
      const comentario = modal.querySelector("#regComentario").value.trim();
      const visitaSC = modal.querySelector("#regVisitaSC").checked;

      return {
        tId,
        numTLimpio,
        cuadrasIds,
        cuadrasLabels,
        totalCuadras,
        chksCount: chks.length,
        comentario,
        visitaSC
      };
    }

    // Botón: Agregar territorio al reporte
    modal.querySelector("#btnAgregarTerritorioLote").onclick = () => {
      const capitanVal = (modal.querySelector("#regInputCapitan") ? modal.querySelector("#regInputCapitan").value : "").trim();
      const capitanOficial = resolverCapitanOficial(capitanVal);
      if (!capitanOficial) {
        mostrarToastDiscreto("Selecciona un hermano de la lista oficial de capitanes.");
        modal.querySelector("#regInputCapitan").focus();
        return;
      }
      modal.querySelector("#regInputCapitan").value = capitanOficial;

      const datosT = obtenerDatosTerritorioActual();
      if (!datosT) {
        if (!selectTerr.value) {
          mostrarToastDiscreto("Selecciona un territorio.");
          if (triggerTerr) triggerTerr.focus();
        } else {
          mostrarToastDiscreto("Selecciona al menos una cuadra trabajada.");
        }
        return;
      }

      const idxExistente = territoriosEnLote.findIndex(item => String(item.numTLimpio) === String(datosT.numTLimpio));
      if (idxExistente >= 0) {
        territoriosEnLote[idxExistente] = datosT;
      } else {
        territoriosEnLote.push(datosT);
      }

      // Limpiar selección de territorio para agregar el siguiente con facilidad
      selectTerr.value = "";
      if (labelTerr) labelTerr.textContent = "Selecciona aquí...";
      renderizarCuadras("");
      modal.querySelector("#regComentario").value = "";
      const det = modal.querySelector(".comentario-desplegable");
      if (det) det.removeAttribute("open");

      window.reproducirSonidoClick("toggle");
      actualizarVistaLote();
    };

    // Botón: Guardar Reporte Definitivo (individual o en lote)
    modal.querySelector("#btnEnviarReporte").onclick = () => {
      const capitanVal = (modal.querySelector("#regInputCapitan") ? modal.querySelector("#regInputCapitan").value : "").trim();
      const capitanOficial = resolverCapitanOficial(capitanVal);
      if (!capitanOficial) {
        mostrarToastDiscreto("Selecciona un hermano de la lista oficial de capitanes.");
        modal.querySelector("#regInputCapitan").focus();
        return;
      }
      modal.querySelector("#regInputCapitan").value = capitanOficial;

      // Si el usuario tiene un territorio seleccionado con cuadras marcadas y no le dio al botón de agregar, incluirlo automáticamente
      const datosTActual = obtenerDatosTerritorioActual();
      if (datosTActual) {
        const idxExistente = territoriosEnLote.findIndex(item => String(item.numTLimpio) === String(datosTActual.numTLimpio));
        if (idxExistente >= 0) {
          territoriosEnLote[idxExistente] = datosTActual;
        } else {
          territoriosEnLote.push(datosTActual);
        }
      }

      if (territoriosEnLote.length === 0) {
        mostrarToastDiscreto("Selecciona al menos un territorio y sus cuadras.");
        return;
      }

      const fecha = modal.querySelector("#regFecha").value || hoy;
      const listaLocal = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
      const reportesGuardados = [];

      territoriosEnLote.forEach((item, index) => {
        const tStamp = Date.now() + index;
        const fechaLimpia = String(fecha || "").replace(/-/g, "").slice(0, 8);
        const consecutivo = listaLocal.length + 1;
        const cleanId = `${fechaLimpia}_T${item.numTLimpio}_${consecutivo}`;
        const nuevoReporte = {
          id: cleanId,
          fecha: fecha,
          version: "anterior",
          territorioId: String(item.numTLimpio),
          territorioNumero: String(item.numTLimpio),
          cuadras: item.cuadrasIds,
          cuadrasLabels: item.cuadrasLabels,
          cuadrasTotal: item.chksCount,
          totalCuadrasTerritorio: item.totalCuadras,
          capitan: capitanOficial,
          comentario: item.comentario,
          visitaSC: item.visitaSC,
          estado: "APROBADO",
          timestamp: tStamp
        };
        listaLocal.push(nuevoReporte);
        reportesGuardados.push(nuevoReporte);
      });

      localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(listaLocal));
      actualizarContadorPendientes();
      if (typeof window.actualizarColoresCuadrasCapitan === "function") {
        window.actualizarColoresCuadrasCapitan();
      }

      // Sincronizar en la nube con Google Sheets (en lote y con fallback individual)
      if (URL_API_GOOGLE_SHEETS) {
        fetch(URL_API_GOOGLE_SHEETS, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            accion: "nuevos_reportes",
            action: "nuevos_reportes",
            reportes: reportesGuardados
          })
        }).catch(() => {
          reportesGuardados.forEach(rep => {
            fetch(URL_API_GOOGLE_SHEETS, {
              method: "POST",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: JSON.stringify({
                accion: "nuevo_reporte",
                action: "nuevo_reporte",
                reporte: rep,
                reporteId: rep.id,
                id: rep.id
              })
            }).catch(() => { });
          });
        });
      }

      window.reproducirSonidoClick("success");
      cerrar();
      mostrarConfirmacionReportesMultiples(reportesGuardados);
    };
  };

  // 8. Almacenamiento de reportes pendientes (Sin archivos JSON locales de _estado o _capitanes)
  function guardarReportePendiente(reporte) {
    const lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    lista.push(reporte);
    localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(lista));

    actualizarContadorPendientes();
    if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    }

    // Sincronizar nuevo reporte en la nube con Google Sheets
    if (URL_API_GOOGLE_SHEETS) {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          accion: "nuevo_reporte",
          action: "nuevo_reporte",
          reporte: reporte
        })
      }).catch(err => console.warn("Error enviando reporte a Google Sheets:", err));
    }
  }

  function actualizarContadorPendientes() {
    const badge = document.getElementById("badgeReportesPendientes");
    if (badge) {
      badge.style.display = "none";
    }
    const dot = document.querySelector(".avatar-capitan-dot");
    if (dot) {
      dot.style.background = "#22c55e";
      dot.style.boxShadow = "none";
    }
  }

  // 9. Confirmación discreta y opción de notificar por WhatsApp (Soporta individual y múltiples)
  function mostrarConfirmacionReportesMultiples(reportes) {
    if (!reportes || reportes.length === 0) return;
    const lista = Array.isArray(reportes) ? reportes : [reportes];

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";

    const primerRep = lista[0];
    let fechaFormateada = primerRep.fecha || "";
    if (fechaFormateada.includes("-")) {
      const p = fechaFormateada.split("-");
      if (p.length === 3) fechaFormateada = `${p[2]}-${p[1]}-${p[0]}`;
    }

    let msgTexto = "";
    if (lista.length === 1) {
      const r = lista[0];
      const labels = (r.cuadrasLabels && r.cuadrasLabels.length > 0)
        ? r.cuadrasLabels.join(", ")
        : r.cuadras.map(c => formatearEtiquetaCuadraCorta(c)).join(", ");
      const txtCuadra = (r.cuadrasTotal === 1) ? `la cuadra *${labels}*` : `las cuadras *${labels}*`;
      msgTexto = `*${r.capitan}*: Se termina hoy *${fechaFormateada}*, ${txtCuadra} del territorio *${r.territorioNumero}*.`;
    } else {
      const lineas = lista.map(r => {
        const labels = (r.cuadrasLabels && r.cuadrasLabels.length > 0)
          ? r.cuadrasLabels.join(", ")
          : r.cuadras.map(c => formatearEtiquetaCuadraCorta(c)).join(", ");
        const txtCuadra = (r.cuadrasTotal === 1) ? `la cuadra *${labels}*` : `las cuadras *${labels}*`;
        return `• Territorio *${r.territorioNumero}*: ${txtCuadra}`;
      });
      msgTexto = `*${primerRep.capitan}*: Se reportan hoy *${fechaFormateada}*:
${lineas.join("\n")}`;
    }

    const msgWhatsApp = encodeURIComponent(msgTexto);

    modal.innerHTML = `
      <div class="terrosa-modal-card" style="text-align:center; padding:24px 20px 18px; position:relative; max-width:${lista.length > 1 ? '320px' : '280px'};">
        <a href="https://api.whatsapp.com/send?text=${msgWhatsApp}" target="_blank" title="Notificar por WhatsApp" style="
          position:absolute; top:12px; right:12px; display:inline-flex; align-items:center; justify-content:center;
          width:36px; height:36px; border-radius:50%; background:#25D366; box-shadow:0 3px 8px rgba(37,211,102,0.35); text-decoration:none;
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
            <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm.01 1.67c2.2 0 4.26.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24-1.42 0-2.82-.37-4.05-1.08l-.29-.17-3.12.82.83-3.04-.19-.3a8.2 8.2 0 0 1-1.25-4.47c0-4.54 3.7-8.24 8.24-8.24zm4.52 11.66c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.47c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.17 1.75 2.67 4.24 3.75.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.23-.17-.48-.29z"/>
          </svg>
        </a>

        <div style="width:42px; height:42px; border-radius:50%; background:#dcfce7; color:#16a34a; display:flex; align-items:center; justify-content:center; margin:0 auto 10px;"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
        <h3 style="margin:0 0 8px 0; color:#1e293b; font-size:17.5px; font-weight:800;">
          ${lista.length > 1 ? `Reportes registrados (${lista.length})` : 'Reporte registrado'}
        </h3>

        ${lista.length > 1 ? `
          <div style="max-height:130px; overflow-y:auto; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:8px 10px; margin-bottom:14px; text-align:left; font-size:12px; color:#334155;">
            ${lista.map(r => `
              <div style="padding:4px 0; border-bottom:1px solid #f1f5f9; display:flex; justify-content:space-between;">
                <b>Territorio ${r.territorioNumero}:</b>
                <span style="color:#0284c7; font-weight:700;">${r.cuadrasTotal} cuadras</span>
              </div>
            `).join("")}
          </div>
        ` : '<div style="margin-bottom:14px;"></div>'}

        <button id="btnCerrarExitoReporte" style="
          width:100%; padding:11px; background:#1a73e8; border:none; border-radius:12px; font-weight:700; color:white; cursor:pointer; font-size:14px;
        ">Cerrar</button>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#btnCerrarExitoReporte").onclick = () => {
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };
  }

  function mostrarConfirmacionReporte(reporte) {
    mostrarConfirmacionReportesMultiples([reporte]);
  }


  // 10. Buzón de Aprobaciones del Encargado con Modal de PIN personalizado
  function pedirPinEncargado(callbackExito) {
    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:300px; text-align:center; padding:22px 18px 16px;">
        <h3 style="margin:0 0 6px 0; color:#1e293b; font-size:18px; font-weight:800;">Pendientes por aprobar</h3>
        <p style="margin:0 0 14px 0; color:#64748b; font-size:14px; font-weight:600;">Ingresa el PIN</p>
        <input type="password" id="inputPinEncargado" inputmode="numeric" placeholder="••••" maxlength="8" style="
          width:100%; text-align:center; font-size:24px; letter-spacing:8px; padding:10px; border:1.5px solid #cbd5e1; border-radius:12px; outline:none; box-sizing:border-box; margin-bottom:6px;
        " />
        <div id="msgErrorPin" style="color:#dc2626; font-size:12.5px; font-weight:700; min-height:18px; margin-bottom:10px;"></div>
        <div style="display:flex; gap:8px;">
          <button id="btnCancelarPin" style="
            flex:1; padding:11px; background:#f1f5f9; border:none; border-radius:10px; font-weight:600; color:#475569; cursor:pointer; font-size:13.5px;
          ">Cancelar</button>
          <button id="btnAceptarPin" style="
            flex:1; padding:11px; background:#1a73e8; border:none; border-radius:10px; font-weight:700; color:white; cursor:pointer; font-size:13.5px;
          ">Aceptar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const input = modal.querySelector("#inputPinEncargado");
    const msgError = modal.querySelector("#msgErrorPin");
    setTimeout(() => input.focus(), 80);

    const cerrar = () => {
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.onclick = (e) => {
      if (e.target === modal) {
        window.reproducirSonidoClick("tap");
        cerrar();
      }
    };

    modal.querySelector("#btnCancelarPin").onclick = cerrar;

    const validar = () => {
      const pin = input.value.trim();
      if (pin === PIN_ENCARGADO_DEFAULT) {
        cerrar();
        callbackExito();
      } else {
        msgError.textContent = "PIN incorrecto";
        input.value = "";
        input.focus();
      }
    };

    modal.querySelector("#btnAceptarPin").onclick = validar;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") validar();
    });
  }

  function vincularBuzonEncargado() {
    const btnBuzon = document.getElementById("btnBuzonReportes");
    if (btnBuzon) {
      btnBuzon.onclick = () => {
        pedirPinEncargado(() => {
          abrirModalBuzonAprobaciones();
        });
      };
    }
  }

  function abrirModalBuzonAprobaciones() {
    const lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const pendientes = lista.filter(r => r.estado === "PENDIENTE" && perteneceAVersionActiva(r));
    const versionTxt = window.getVersionTerritorioActiva() === "nueva" ? "Nueva" : "Anterior";

    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";
    modal.innerHTML = `
      <div class="terrosa-modal-card terrosa-modal-large">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h3 style="margin:0; color:#1e293b; font-size:17px; font-weight:800;">Aprobaciones ${versionTxt} (${pendientes.length})</h3>
          <div style="display:flex; align-items:center; gap:8px;">
            <button id="btnSyncNubeModal" title="Sincronizar con Google Sheets" style="background:#e0f2fe; border:none; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:700; color:#0284c7; cursor:pointer;">Sincronizar</button>
            <button id="btnCerrarBuzon" class="btn-icon-square">✕</button>
          </div>
        </div>

        <div id="listaItemsBuzon" style="max-height:60vh; overflow-y:auto; display:flex; flex-direction:column; gap:8px;">
          ${pendientes.length === 0 ? '<div style="text-align:center; color:#94a3b8; padding:30px;">No hay reportes pendientes por aprobar.</div>' : ''}
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      if (document.body.contains(modal)) document.body.removeChild(modal);
      actualizarContadorPendientes();
    };

    modal.querySelector("#btnCerrarBuzon").onclick = cerrar;

    const btnSync = modal.querySelector("#btnSyncNubeModal");
    if (btnSync) {
      btnSync.onclick = () => {
        btnSync.textContent = "Sincronizando...";
        btnSync.disabled = true;
        window.sincronizarConNube(true).then(() => {
          btnSync.textContent = "Sincronizar";
          btnSync.disabled = false;
          cerrar();
          abrirModalBuzonAprobaciones();
        });
      };
    }

    const cont = modal.querySelector("#listaItemsBuzon");
    pendientes.forEach(rep => {
      const card = document.createElement("div");
      card.style.cssText = "background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:6px;";
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-weight:800; color:#1e293b; font-size:15px;">Territorio ${rep.territorioNumero}</span>
          <span style="font-size:12px; color:#64748b; font-weight:600;">${formatearFechaCorta(rep.fecha)}</span>
        </div>
        <div style="font-size:13.5px; color:#334155;">
          <b>Capitán:</b> ${rep.capitan} (${rep.cuadrasTotal} cuadras)
        </div>
        ${rep.comentario ? `<div style="font-size:12.5px; color:#f59e0b; background:#fef3c7; padding:4px 8px; border-radius:6px; word-break:normal; overflow-wrap:break-word;">${rep.comentario}</div>` : ''}
        <div style="display:flex; gap:8px; margin-top:6px;">
          <button class="btn-aprobar-rep" data-id="${rep.id}" style="
            flex:1; padding:9px; background:#16a34a; color:white; border:none; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer;
          ">Aprobar</button>
          <button class="btn-rechazar-rep" data-id="${rep.id}" style="
            padding:9px 14px; background:#f1f5f9; color:#dc2626; border:none; border-radius:8px; font-weight:600; font-size:13px; cursor:pointer;
          ">Descartar</button>
        </div>
      `;
      cont.appendChild(card);
    });

    // Delegar acciones de Aprobar / Descartar
    cont.querySelectorAll(".btn-aprobar-rep").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        aprobarReporte(id);
        cardElementRemove(btn);
      });
    });

    cont.querySelectorAll(".btn-rechazar-rep").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        descartarReporte(id);
        cardElementRemove(btn);
      });
    });

    function cardElementRemove(btn) {
      const card = btn.closest("div[style*='border']");
      if (card) {
        card.remove();
        const remaining = cont.querySelectorAll(".btn-aprobar-rep").length;
        const tituloModal = modal.querySelector("h3");
        if (tituloModal) {
          tituloModal.textContent = `Aprobaciones S-13 (${remaining})`;
        }
        if (remaining === 0) {
          cont.innerHTML = '<div style="text-align:center; color:#94a3b8; padding:30px;">Todos los reportes fueron revisados.</div>';
        }
      }
    }
  }

  // 10.5. Seguimiento de mutaciones optimistas para evitar parpadeos con la nube
  function registrarMutacionAprobado(id) {
    try {
      const set = new Set(JSON.parse(localStorage.getItem("terrosa_mutaciones_aprobadas") || "[]"));
      set.add(id);
      localStorage.setItem("terrosa_mutaciones_aprobadas", JSON.stringify(Array.from(set)));
    } catch (e) { }
  }

  function registrarMutacionEliminado(id) {
    try {
      const setElim = new Set(JSON.parse(localStorage.getItem("terrosa_mutaciones_eliminadas") || "[]"));
      setElim.add(id);
      localStorage.setItem("terrosa_mutaciones_eliminadas", JSON.stringify(Array.from(setElim)));

      const setApr = new Set(JSON.parse(localStorage.getItem("terrosa_mutaciones_aprobadas") || "[]"));
      setApr.delete(id);
      localStorage.setItem("terrosa_mutaciones_aprobadas", JSON.stringify(Array.from(setApr)));
    } catch (e) { }
  }

  // 11. Acción de Aprobar Reporte (Sin guardar basura local en _capitanes o _estado)
  function aprobarReporte(id) {
    registrarMutacionAprobado(id);
    const lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const rep = lista.find(r => r.id === id);
    if (!rep) return;

    rep.estado = "APROBADO";
    localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(lista));

    actualizarContadorPendientes();
    if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    }
    mostrarToastDiscreto("Aprobado");

    // Sincronizar aprobación con Google Sheets (llena la hoja oficial S-13 en Drive)
    if (URL_API_GOOGLE_SHEETS) {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          accion: "aprobar_reporte",
          action: "aprobar_reporte",
          id: id,
          reporteId: id
        })
      }).catch(err => console.warn("Error enviando aprobación a Google Sheets:", err));
    }
  }

  function descartarReporte(id) {
    registrarMutacionEliminado(id);
    let lista = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    lista = lista.filter(r => r.id !== id);
    localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(lista));

    actualizarContadorPendientes();
    if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    }

    // Sincronizar descarte con Google Sheets
    if (URL_API_GOOGLE_SHEETS) {
      fetch(URL_API_GOOGLE_SHEETS, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          accion: "descartar_reporte",
          action: "descartar_reporte",
          id: id,
          reporteId: id
        })
      }).catch(err => console.warn("Error enviando descarte a Google Sheets:", err));
    }
  }

  // 12. Notificación flotante discreta tipo toast
  function mostrarToastDiscreto(mensaje, icono = "", duracion = 2500) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto(mensaje, icono, duracion);
      return;
    }

    const prev = document.getElementById("toastDiscreto");
    if (prev) prev.remove();

    const toast = document.createElement("div");
    toast.id = "toastDiscreto";
    toast.textContent = mensaje || "Aprobado";
    toast.style.cssText = `
      position: fixed;
      top: calc(90px + env(safe-area-inset-top, 0px));
      left: 50%;
      transform: translateX(-50%) translateY(-10px);
      background: rgba(30, 41, 59, 0.95);
      color: #ffffff;
      padding: 9px 22px;
      border-radius: 30px;
      font-size: 14.5px;
      font-weight: 800;
      z-index: 100000;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.25s ease, transform 0.25s ease;
    `;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateX(-50%) translateY(0)";
    });

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(-50%) translateY(-10px)";
      setTimeout(() => {
        if (toast.parentElement) toast.parentElement.removeChild(toast);
      }, 300);
    }, 1800);
  }

  // 12.5. Limpieza total de caché huérfana y estados locales
  window.limpiarCacheCuadrasFantasma = function () {
    purgarBasuraLocalStorage();
    if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    }
    mostrarToastDiscreto("Caché limpiada y mapa restaurado");
  };

  // 13. Pintar cuadras en gris (solo en Modo Capitán y para reportes de la versión activa)
  window.actualizarColoresCuadrasCapitan = function () {
    if (!window.todosLosTerritorios || !Array.isArray(window.todosLosTerritorios)) return;

    // En Modo Publicador: CERO grises, todo 100% colorido con sus estilos originales
    const modo = window.getModoActual();
    if (modo !== "capitan") {
      window.todosLosTerritorios.forEach(grupo => {
        grupo.eachLayer(pol => {
          if (pol._originalStyle) {
            pol._selected = false;
            pol.setStyle(pol._originalStyle);
          }
        });
      });
      return;
    }

    // Si hay un filtro de fecha activo en la cabecera, respetarlo
    if (window.hayFiltroFechaActivo && window.hayFiltroFechaActivo()) {
      window.ejecutarFiltroFecha();
      return;
    }

    const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const cuadrasReportadasPorTerritorio = {};

    reportes.forEach(rep => {
      if ((rep.estado === "PENDIENTE" || rep.estado === "APROBADO" || !rep.estado) && perteneceAVersionActiva(rep)) {
        const tIdLimpio = obtenerTerritorioIdLimpio(rep);
        const numR = obtenerNumeroTerritorioLimpio(rep.territorioId, rep.territorioNumero);
        if (!cuadrasReportadasPorTerritorio[tIdLimpio]) {
          cuadrasReportadasPorTerritorio[tIdLimpio] = new Set();
        }
        if (Array.isArray(rep.cuadras)) {
          rep.cuadras.forEach(cId => {
            obtenerVariantesIdCuadra(cId, numR).forEach(v => cuadrasReportadasPorTerritorio[tIdLimpio].add(v));
          });
        }
      }
    });

    window.todosLosTerritorios.forEach(grupo => {
      const tId = grupo._id;
      const setReportadas = cuadrasReportadasPorTerritorio[tId] || new Set();

      grupo.eachLayer(pol => {
        if (!pol._originalStyle) return;

        // Solo cuadras predicables que estén en un reporte activo de esta versión
        const esGris = (pol._esPredicable !== false) && setReportadas.has(pol._id);
        if (esGris) {
          pol._selected = true;
          pol.setStyle({
            color: "#475569",
            fillColor: "#64748b",
            fillOpacity: 0.85,
            weight: 2
          });
        } else {
          pol._selected = false;
          pol.setStyle(pol._originalStyle);
        }
      });
    });

    // Refrescar tarjeta informativa de territorio si hay uno enfocado
    if (window.territorioActivo && typeof window.mostrarTarjetaInfoCapitan === "function") {
      window.mostrarTarjetaInfoCapitan(window.territorioActivo);
    }
  };

  // 14. Filtro de Fecha en Barra Superior (Año y Selector Múltiple de Meses ordenados por Año de Servicio: Sep a Ago)
  const NOMBRES_MESES = [
    { num: "09", nombre: "Septiembre", abrev: "Sep" },
    { num: "10", nombre: "Octubre", abrev: "Oct" },
    { num: "11", nombre: "Noviembre", abrev: "Nov" },
    { num: "12", nombre: "Diciembre", abrev: "Dic" },
    { num: "01", nombre: "Enero", abrev: "Ene" },
    { num: "02", nombre: "Febrero", abrev: "Feb" },
    { num: "03", nombre: "Marzo", abrev: "Mar" },
    { num: "04", nombre: "Abril", abrev: "Abr" },
    { num: "05", nombre: "Mayo", abrev: "May" },
    { num: "06", nombre: "Junio", abrev: "Jun" },
    { num: "07", nombre: "Julio", abrev: "Jul" },
    { num: "08", nombre: "Agosto", abrev: "Ago" }
  ];

  let _filtroFechaBarraInicializado = false;
  let filtroIncompletosActivo = false;
  let filtroSemaforoActivo = false;
  window.filtroSemaforoActivo = false;
  let modoSemaforo = "territorios"; // "territorios" | "cuadras"
  let territoriosSeleccionadosHoy = new Set();
  let cuadrasSeleccionadasHoy = new Set();
  let mesesFiltroActivos = new Set();
  let visitaFiltroMapKey = "";
  let visitaFiltroMapLabel = "";

  function obtenerAnioServicioPorDefecto() {
    const ahora = new Date();
    const y = ahora.getFullYear();
    const m = ahora.getMonth() + 1;
    const calc = (m >= 9) ? y : (y - 1);
    return String(Math.max(2026, calc));
  }

  function obtenerListaAniosServicio() {
    const actualNum = parseInt(obtenerAnioServicioPorDefecto(), 10);
    const aniosSet = new Set([actualNum, 2026, 2025]);
    try {
      const reps = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
      reps.forEach(r => {
        if (r && r.fecha) {
          const str = String(r.fecha).slice(0, 10);
          const y = parseInt(str.slice(0, 4), 10);
          const m = parseInt(str.slice(5, 7), 10);
          if (!isNaN(y) && !isNaN(m)) {
            const srvY = (str <= "2026-08-31") ? 2025 : ((m >= 9) ? y : (y - 1));
            if (srvY >= 2025) aniosSet.add(srvY);
          }
        }
      });
    } catch (e) {}
    return Array.from(aniosSet).sort((a, b) => b - a);
  }

  function obtenerOpcionesTerritoriosDisponibles() {
    if (window.TERRITORIOS_DATA && Array.isArray(window.TERRITORIOS_DATA) && window.TERRITORIOS_DATA.length > 0) {
      return window.TERRITORIOS_DATA.map(t => {
        const d = t.datos || {};
        const rawNum = d.numeroTerritorio !== undefined ? String(d.numeroTerritorio) : String(d.id || "");
        const esNeg = rawNum.toLowerCase().includes("negocio") || String(d.id || "").toLowerCase().includes("negocio");
        const val = esNeg ? "negocios" : rawNum.replace(/[^\d]/g, "");
        const label = esNeg ? "Territorio Negocios" : `Territorio ${val}`;
        return { val, label, shortLabel: esNeg ? "Negocios" : label };
      });
    }
    return [
      ...Array.from({ length: 84 }, (_, i) => ({ val: String(i + 1), label: `Territorio ${i + 1}`, shortLabel: `Territorio ${i + 1}` })),
      { val: "negocios", label: "Territorio Negocios", shortLabel: "Negocios" }
    ];
  }

  let anioFiltroActivo = obtenerAnioServicioPorDefecto();

  // Función para determinar si una fecha ISO pertenece al Año de Servicio seleccionado
  // Cada año de servicio es de septiembre a agosto: ej. 2025 es hasta 31/08/2026; 2026 es de 01/09/2026 a 31/08/2027.
  function perteneceAAnioServicio(fechaISO, targetAnio) {
    if (!fechaISO) return false;
    if (!targetAnio || targetAnio === "todos") return true;
    const str = String(fechaISO).slice(0, 10);
    const anioNum = parseInt(targetAnio, 10);
    if (isNaN(anioNum)) return true;

    if (anioNum === 2025) {
      return str <= "2026-08-31";
    }
    const inicio = `${anioNum}-09-01`;
    const fin = `${anioNum + 1}-08-31`;
    return str >= inicio && str <= fin;
  }

  // Comprueba si un reporte de territorio cumple con el filtro activo de año, meses y visita
  function reporteCumpleFiltroActivo(rep) {
    if (!rep || !rep.fecha || !perteneceAVersionActiva(rep)) return false;
    const anio = (typeof anioFiltroActivo !== "undefined" && anioFiltroActivo) ? anioFiltroActivo : "2026";
    if (!perteneceAAnioServicio(rep.fecha, anio)) return false;

    const p = parsearFechaReporte(rep.fecha);
    const filtrarPorMes = (typeof mesesFiltroActivos !== "undefined" && mesesFiltroActivos.size > 0 && mesesFiltroActivos.size < 12);
    if (filtrarPorMes && !mesesFiltroActivos.has(p.mes)) return false;

    if (visitaFiltroMapKey) {
      if (!esReporteVisitaSC(rep)) return false;
      if (`${p.anio}-${p.mes}` !== visitaFiltroMapKey) return false;
    }
    return true;
  }

  // Genera texto descriptivo del periodo activo (ej. "Octubre (Año 2026)" o "Visita Nov 2026")
  function obtenerTextoPeriodoFiltro() {
    if (visitaFiltroMapKey) {
      return visitaFiltroMapLabel || `Visita ${visitaFiltroMapKey}`;
    }
    const anio = (typeof anioFiltroActivo !== "undefined" && anioFiltroActivo) ? anioFiltroActivo : "2026";
    const filtrarPorMes = (typeof mesesFiltroActivos !== "undefined" && mesesFiltroActivos.size > 0 && mesesFiltroActivos.size < 12);
    const textoAnio = (anio === "todos") ? "Todos los años" : `Año ${anio}`;
    if (!filtrarPorMes) {
      return textoAnio;
    }
    const mapNombres = {
      "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
      "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
      "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
    };
    const arr = Array.from(mesesFiltroActivos).map(m => mapNombres[m] || m);
    if (arr.length === 1) {
      return `${arr[0]} (${textoAnio})`;
    }
    return `${arr.length} meses (${textoAnio})`;
  }

  // 13.5 Tarjeta Informativa de Territorio / Cuadra enfocado en Modo Capitán
  window.mostrarTarjetaInfoCapitan = function (grupo) {
    if (window.getModoActual() !== "capitan") {
      window.ocultarTarjetaInfoCapitan();
      return;
    }
    const tarjeta = document.getElementById("tarjetaInfoCapitan");
    if (!tarjeta) return;

    if (!grupo || !grupo._id) {
      window.ocultarTarjetaInfoCapitan();
      return;
    }

    const tId = String(grupo._id).trim();
    const match = tId.match(/^territorio(\d+)$/i);
    const numTLimpio = match ? match[1] : (tId.toLowerCase().includes("negocios") ? "Negocios" : tId);
    const tituloTerr = match ? `Territorio ${numTLimpio}` : (tId.toLowerCase().includes("negocios") ? "Negocios" : tId);

    // Contar cuadras predicables únicas en este grupo (evita duplicar cuadras divididas en varios polígonos)
    const capasPredicablesMap = new Map();
    if (typeof grupo.getLayers === "function") {
      grupo.getLayers().forEach(p => {
        if (p._esPredicable !== false) {
          const key = String(p._id || p._label || Math.random());
          if (!capasPredicablesMap.has(key)) {
            capasPredicablesMap.set(key, p);
          }
        }
      });
    }
    const capasPredicables = Array.from(capasPredicablesMap.values());
    const totalCuadras = capasPredicables.length;

    // Obtener reportes guardados
    const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const periodoTexto = obtenerTextoPeriodoFiltro();

    // Filtrar reportes para este territorio y periodo de servicio activo
    const repsT = reportes.filter(r => {
      if (!reporteCumpleFiltroActivo(r)) return false;
      const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
      return String(numR) === String(numTLimpio);
    });

    const tituloEl = document.getElementById("infoCapitanTitulo");
    const estadoEl = document.getElementById("infoCapitanEstado");
    const subtextoEl = document.getElementById("infoCapitanSubtexto");

    tarjeta.dataset.territorioId = numTLimpio;
    tarjeta.dataset.cuadraLabel = "";

    // Mapear todas las cuadras hechas en el periodo para este territorio
    const cuadrasHechasSet = new Set();
    repsT.forEach(r => {
      if (Array.isArray(r.cuadras)) {
        const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
        r.cuadras.forEach(cId => {
          obtenerVariantesIdCuadra(cId, numR).forEach(v => cuadrasHechasSet.add(v));
        });
      }
    });

    let cuadrasTrabajadas = 0;
    if (capasPredicables.length > 0) {
      capasPredicables.forEach(p => {
        const vars = obtenerVariantesIdCuadra(p._id, numTLimpio);
        if (p._label) obtenerVariantesIdCuadra(p._label, numTLimpio).forEach(v => vars.push(v));
        if (vars.some(v => cuadrasHechasSet.has(v))) {
          cuadrasTrabajadas++;
        }
      });
    } else {
      cuadrasTrabajadas = cuadrasHechasSet.size;
    }

    const totRef = totalCuadras || (repsT.length > 0 ? repsT[0].totalCuadrasTerritorio : 0) || 0;

    // Línea 1: Título del Territorio
    if (tituloEl) tituloEl.textContent = tituloTerr;

    if (repsT.length === 0 || cuadrasTrabajadas === 0) {
      // Línea 2: Estatus
      if (estadoEl) estadoEl.innerHTML = '<span class="badge-capitan-estado badge-sin-trabajar">Sin trabajar</span>';
      // Línea 3: Detalle más pequeño para que quepa y no se corte
      if (subtextoEl) subtextoEl.textContent = `No se ha reportado en ${periodoTexto}`;
    } else {
      repsT.sort((a, b) => {
        const fa = parsearFechaReporte(a.fecha).fechaISO || "";
        const fb = parsearFechaReporte(b.fecha).fechaISO || "";
        return fb.localeCompare(fa);
      });
      const repMasReciente = repsT[0];
      const pFecha = parsearFechaReporte(repMasReciente.fecha);
      const fechaDisp = pFecha.fechaDisplay || repMasReciente.fecha;
      const capitan = repMasReciente.capitan || "No asignado";

      const esCompleto = totRef > 0 && cuadrasTrabajadas >= totRef;

      if (esCompleto) {
        if (estadoEl) estadoEl.innerHTML = '<span class="badge-capitan-estado badge-completada">Completado</span>';
        if (subtextoEl) subtextoEl.textContent = `Terminado el ${fechaDisp} por ${capitan}`;
      } else {
        const faltantes = Math.max(1, totRef - cuadrasTrabajadas);
        if (estadoEl) estadoEl.innerHTML = `<span class="badge-capitan-estado badge-pendiente">Pendiente (${cuadrasTrabajadas}/${totRef || '?'})</span>`;
        if (subtextoEl) subtextoEl.textContent = `Faltan ${faltantes} cuadras • Último: ${capitan} (${fechaDisp})`;
      }
    }

    tarjeta.style.display = "flex";
    requestAnimationFrame(() => {
      tarjeta.classList.add("visible");
    });
  };

  // Mostrar información específica de una cuadra al tocarla o hacerle clic en Modo Capitán
  window.mostrarInfoCuadraCapitan = function (pol, territorioId) {
    if (window.getModoActual() !== "capitan") {
      window.ocultarTarjetaInfoCapitan();
      return;
    }
    const tarjeta = document.getElementById("tarjetaInfoCapitan");
    if (!tarjeta || !pol) return;

    const tId = territorioId || pol._territorioId || (window.territorioActivo ? window.territorioActivo._id : "territorio");
    const numTLimpio = obtenerNumeroTerritorioLimpio(tId, tId);
    const esNegocios = String(numTLimpio).toLowerCase().includes("negocios");
    const nombreTerritorio = esNegocios ? "Negocios" : `Territorio ${numTLimpio}`;

    const rawLabel = pol._label ? String(pol._label).trim() : "";
    const nombreCuadra = rawLabel
      ? (/^cuadra/i.test(rawLabel) ? rawLabel : `Cuadra ${rawLabel}`)
      : (pol._id ? String(pol._id).replace(/^Cuadra/i, "Cuadra ") : "Cuadra");
    const tituloCompleto = `${nombreTerritorio} • ${nombreCuadra}`;

    // Buscar reportes que coincidan con el periodo activo y contengan esta cuadra
    const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const variantesCuadra = new Set(obtenerVariantesIdCuadra(pol._id, numTLimpio));
    if (rawLabel) {
      obtenerVariantesIdCuadra(rawLabel, numTLimpio).forEach(v => variantesCuadra.add(v));
    }

    const repsCoincidentes = [];
    reportes.forEach(rep => {
      if (!reporteCumpleFiltroActivo(rep)) return;
      const numR = obtenerNumeroTerritorioLimpio(rep.territorioId, rep.territorioNumero);
      if (String(numR) !== String(numTLimpio)) return;

      if (Array.isArray(rep.cuadras)) {
        const contiene = rep.cuadras.some(cId => {
          const vars = obtenerVariantesIdCuadra(cId, numR);
          return vars.some(v => variantesCuadra.has(v));
        });
        if (contiene) {
          repsCoincidentes.push(rep);
        }
      }
    });

    const tituloEl = document.getElementById("infoCapitanTitulo");
    const estadoEl = document.getElementById("infoCapitanEstado");
    const subtextoEl = document.getElementById("infoCapitanSubtexto");
    const periodoTexto = obtenerTextoPeriodoFiltro();

    tarjeta.dataset.territorioId = numTLimpio;
    tarjeta.dataset.cuadraLabel = rawLabel || "";

    // Línea 1: Formato "Territorio 46 - Cuadra 4"
    if (tituloEl) tituloEl.textContent = `${nombreTerritorio} - ${nombreCuadra}`;

    if (repsCoincidentes.length > 0) {
      repsCoincidentes.sort((a, b) => {
        const fa = parsearFechaReporte(a.fecha).fechaISO || "";
        const fb = parsearFechaReporte(b.fecha).fechaISO || "";
        return fb.localeCompare(fa);
      });
      const rep = repsCoincidentes[0];
      const pFecha = parsearFechaReporte(rep.fecha);
      const fechaDisp = pFecha.fechaDisplay || rep.fecha;
      const capitan = rep.capitan || "No asignado";

      // Línea 2: Completada
      if (estadoEl) estadoEl.innerHTML = '<span class="badge-capitan-estado badge-completada">Completada</span>';
      // Línea 3: Detalle más pequeño para que quepa y no se corte
      if (subtextoEl) subtextoEl.textContent = `Terminada el ${fechaDisp} por ${capitan}`;
    } else {
      // Línea 2: Sin trabajar
      if (estadoEl) estadoEl.innerHTML = '<span class="badge-capitan-estado badge-sin-trabajar">Sin trabajar</span>';
      // Línea 3: Detalle más pequeño
      if (subtextoEl) subtextoEl.textContent = `Sin reportar en ${periodoTexto}`;
    }

    tarjeta.style.display = "flex";
    requestAnimationFrame(() => {
      tarjeta.classList.add("visible");
    });
  };

  window.ocultarTarjetaInfoCapitan = function () {
    const tarjeta = document.getElementById("tarjetaInfoCapitan");
    if (!tarjeta) return;
    tarjeta.classList.remove("visible");
    setTimeout(() => {
      if (!tarjeta.classList.contains("visible")) {
        tarjeta.style.display = "none";
      }
    }, 220);
  };

  window.hayFiltroFechaActivo = function () {
    const mesActivo = mesesFiltroActivos.size > 0 && mesesFiltroActivos.size < 12;
    const anioActivo = anioFiltroActivo !== "todos";
    return mesActivo || anioActivo || Boolean(visitaFiltroMapKey);
  };

  function abrirModalSeleccionarAnio() {
    window.reproducirSonidoClick("tap");
    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";

    const anioDef = obtenerAnioServicioPorDefecto();
    const opciones = [
      ...obtenerListaAniosServicio().map(y => {
        const yStr = String(y);
        if (y === 2025) {
          return { id: "2025", titulo: "Año de Servicio 2025", sub: "Hasta 31 de Agosto de 2026" };
        }
        return {
          id: yStr,
          titulo: `Año de Servicio ${yStr}`,
          sub: `Septiembre ${y} a Agosto ${y + 1}${yStr === anioDef ? " (Actual)" : ""}`
        };
      }),
      { id: "todos", titulo: "Todos los años", sub: "Mostrar todos los registros sin filtro de año" }
    ];

    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:320px; padding:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Año de Servicio</h3>
          <button id="btnCerrarModalAnio" class="btn-icon-square">✕</button>
        </div>
        <p style="margin:0 0 14px 0; font-size:12.5px; color:#64748b;">Elige el año de servicio para filtrar:</p>

        <div style="display:flex; flex-direction:column; gap:8px;">
          ${opciones.map(op => {
      const esActivo = (anioFiltroActivo === op.id);
      return `
              <div class="opcion-anio-item" data-id="${op.id}" style="
                display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-radius:14px; cursor:pointer; background:${esActivo ? 'rgba(37,99,235,0.08)' : '#f8fafc'}; border:1.5px solid ${esActivo ? '#2563eb' : '#e2e8f0'}; transition:all 0.15s ease;
              ">
                <div>
                  <div style="font-size:14px; font-weight:800; color:${esActivo ? '#1d4ed8' : '#1e293b'};">${op.titulo}</div>
                  <div style="font-size:11.5px; color:#64748b; margin-top:2px;">${op.sub}</div>
                </div>
                ${esActivo ? '<span style="font-size:16px; color:#2563eb; font-weight:900;">✓</span>' : ''}
              </div>
            `;
    }).join("")}
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.querySelector("#btnCerrarModalAnio").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    modal.querySelectorAll(".opcion-anio-item").forEach(item => {
      item.onclick = () => {
        const val = item.dataset.id;
        anioFiltroActivo = val;
        visitaFiltroMapKey = "";
        visitaFiltroMapLabel = "";
        localStorage.setItem("terrosa_filtro_anio", anioFiltroActivo);
        actualizarEtiquetaBotonAnio();
        actualizarEtiquetaBotonMeses();
        window.reproducirSonidoClick("tap");
        window.ejecutarFiltroFecha();
        if (document.body.contains(modal)) document.body.removeChild(modal);
      };
    });
  }

  function actualizarEtiquetaBotonAnio() {
    const lbl = document.getElementById("txtFiltroAnioLabel");
    if (!lbl) return;
    if (anioFiltroActivo && anioFiltroActivo !== "todos") {
      lbl.textContent = String(anioFiltroActivo);
    } else {
      lbl.textContent = "Todos";
    }
  }

  window.abrirModalSeleccionarMeses = function abrirModalSeleccionarMeses() {
    const modal = document.createElement("div");
    modal.className = "terrosa-modal-overlay";

    const mesActual = String(new Date().getMonth() + 1).padStart(2, "0");

    let itemsHtml = "";
    NOMBRES_MESES.forEach(m => {
      const isChecked = mesesFiltroActivos.has(m.num);
      const isCurrent = (m.num === mesActual);
      itemsHtml += `
        <div id="itemMes_${m.num}" style="display:flex; align-items:center; justify-content:space-between; padding:7px 10px; border-radius:10px; background:${isChecked ? 'rgba(26,115,232,0.1)' : 'transparent'}; border:1px solid ${isChecked ? '#93c5fd' : 'transparent'}; transition:all 0.15s ease;">
          <label style="display:flex; align-items:center; gap:10px; cursor:pointer; flex:1; margin:0;">
            <input type="checkbox" value="${m.num}" class="chk-mes-filtro" ${isChecked ? 'checked' : ''} style="width:17px; height:17px; accent-color:#1a73e8; cursor:pointer;"/>
            <span style="font-weight:700; font-size:14px; color:#1e293b;">${m.nombre} ${isCurrent ? '<span style="font-size:10px; font-weight:800; color:#2563eb; background:#dbeafe; padding:2px 6px; border-radius:6px; margin-left:4px;">Actual</span>' : ''}</span>
          </label>
          <button type="button" class="btn-solo-mes" data-mes="${m.num}" title="Ver solo ${m.nombre}" style="font-size:11px; padding:3px 8px; border-radius:6px; border:1.5px solid #cbd5e1; background:#ffffff; color:#334155; font-weight:800; cursor:pointer;">
            Solo
          </button>
        </div>
      `;
    });

    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:320px; padding:20px 18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Filtrar por Mes</h3>
          <button id="btnCerrarModalMeses" class="btn-icon-square">✕</button>
        </div>
        <p style="margin:0 0 10px 0; font-size:12.5px; color:#64748b;">Elige uno o varios meses para ver lo trabajado:</p>

        <!-- Botones de selección rápida -->
        <div style="display:flex; gap:6px; margin-bottom:10px;">
          <button type="button" id="btnMesActualModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; cursor:pointer;">
            Actual
          </button>
          <button type="button" id="btnTodosMesesModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; cursor:pointer;">
            Todos
          </button>
          <button type="button" id="btnLimpiarMesesModal" style="flex:1; padding:7px 4px; font-size:11.5px; font-weight:700; border-radius:10px; border:1px solid #fee2e2; background:#fff5f5; color:#dc2626; cursor:pointer;">
            Limpiar
          </button>
        </div>
        
        <div id="listaMesesCheck" style="max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:3px; border:1px solid #e2e8f0; border-radius:14px; padding:6px; margin-bottom:14px; background:#f8fafc;">
          ${itemsHtml}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <button id="btnCancelarMesesModal" style="background:#f1f5f9; border:none; border-radius:12px; padding:11px 14px; font-size:13px; font-weight:700; color:#475569; cursor:pointer;">
            Cancelar
          </button>
          <button id="btnAplicarMeses" style="flex:1; background:linear-gradient(135deg, #1a73e8, #1557b0); border:none; border-radius:12px; padding:11px; font-size:14px; font-weight:800; color:white; cursor:pointer; box-shadow:0 3px 10px rgba(26,115,232,0.3);">
            Aplicar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) document.body.removeChild(modal);
    };

    modal.querySelector("#btnCerrarModalMeses").onclick = cerrar;
    modal.querySelector("#btnCancelarMesesModal").onclick = cerrar;
    modal.onclick = (e) => {
      if (e.target === modal) cerrar();
    };

    setTimeout(() => {
      const curElem = modal.querySelector(`#itemMes_${mesActual}`);
      if (curElem) curElem.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);

    const listaCheck = modal.querySelector("#listaMesesCheck");
    const chks = listaCheck.querySelectorAll(".chk-mes-filtro");

    const actualizarEstilosCheckboxes = () => {
      chks.forEach(c => {
        const itemRow = c.closest("[id^='itemMes_']");
        if (itemRow) {
          itemRow.style.background = c.checked ? 'rgba(26,115,232,0.1)' : 'transparent';
          itemRow.style.borderColor = c.checked ? '#93c5fd' : 'transparent';
        }
      });
    };

    // Botón Mes Actual rápido
    modal.querySelector("#btnMesActualModal").onclick = () => {
      window.reproducirSonidoClick("tap");
      chks.forEach(c => {
        c.checked = (c.value === mesActual);
      });
      actualizarEstilosCheckboxes();
    };

    // Botón Todos
    modal.querySelector("#btnTodosMesesModal").onclick = () => {
      window.reproducirSonidoClick("tap");
      chks.forEach(c => {
        c.checked = true;
      });
      actualizarEstilosCheckboxes();
    };

    // Botón Limpiar
    modal.querySelector("#btnLimpiarMesesModal").onclick = () => {
      window.reproducirSonidoClick("tap");
      chks.forEach(c => {
        c.checked = false;
      });
      actualizarEstilosCheckboxes();
    };

    // Botones "Solo" al lado de cada mes (aplica inmediatamente el mes seleccionado)
    modal.querySelectorAll(".btn-solo-mes").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const mesElegido = btn.dataset.mes;
        visitaFiltroMapKey = "";
        visitaFiltroMapLabel = "";
        mesesFiltroActivos.clear();
        mesesFiltroActivos.add(mesElegido);
        localStorage.setItem("terrosa_filtro_meses", JSON.stringify([mesElegido]));
        actualizarEtiquetaBotonMeses();
        window.ejecutarFiltroFecha();
        window.reproducirSonidoClick("success");
        if (document.body.contains(modal)) document.body.removeChild(modal);
      };
    });

    chks.forEach(c => {
      c.onchange = () => {
        window.reproducirSonidoClick("toggle");
        actualizarEstilosCheckboxes();
      };
    });

    modal.querySelector("#btnAplicarMeses").onclick = () => {
      window.reproducirSonidoClick("success");
      visitaFiltroMapKey = "";
      visitaFiltroMapLabel = "";
      mesesFiltroActivos.clear();
      chks.forEach(c => {
        if (c.checked) mesesFiltroActivos.add(c.value);
      });
      localStorage.setItem("terrosa_filtro_meses", JSON.stringify(Array.from(mesesFiltroActivos)));
      actualizarEtiquetaBotonMeses();
      window.ejecutarFiltroFecha();
      cerrar();
    };
  }

  function actualizarEtiquetaBotonMeses() {
    const lbl = document.getElementById("txtFiltroMesesLabel");
    const btnLimpiar = document.getElementById("btnLimpiarFiltroFecha");
    if (!lbl) return;

    if (visitaFiltroMapKey) {
      lbl.textContent = visitaFiltroMapLabel || "Visita S.C.";
    } else if (mesesFiltroActivos.size === 0 || mesesFiltroActivos.size === 12) {
      lbl.textContent = "Mes: Todos";
    } else if (mesesFiltroActivos.size === 1) {
      const num = Array.from(mesesFiltroActivos)[0];
      const mObj = NOMBRES_MESES.find(m => m.num === num);
      lbl.textContent = mObj ? mObj.nombre : num;
    } else if (mesesFiltroActivos.size <= 3) {
      const arr = Array.from(mesesFiltroActivos).map(num => {
        const mObj = NOMBRES_MESES.find(m => m.num === num);
        return mObj ? mObj.abrev : num;
      });
      lbl.textContent = arr.join(", ");
    } else {
      lbl.textContent = `${mesesFiltroActivos.size} meses`;
    }

    if (btnLimpiar) {
      btnLimpiar.style.display = window.hayFiltroFechaActivo() ? "inline-flex" : "none";
    }
  }

  function clasificarAntiguedadDias(dias) {
    if (dias < 60) return "verde";
    if (dias < 120) return "amarillo";
    return "rojo";
  }

  // Función para calcular la antigüedad de trabajo por territorio completo y por cuadra individual (solo Rojo, Amarillo y Verde)
  function calcularAntiguedadTerritorios() {
    const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const ahora = new Date();
    const mapaUltimaFecha = {};
    const mapaUltimaFechaCuadra = {};
    const anio = (typeof anioFiltroActivo !== "undefined" && anioFiltroActivo) ? anioFiltroActivo : "2026";

    reportes.forEach(rep => {
      if (!rep || !rep.fecha || !perteneceAVersionActiva(rep)) return;
      if (!perteneceAAnioServicio(rep.fecha, anio)) return;
      const tId = obtenerTerritorioIdLimpio(rep);
      if (!tId) return;
      const d = parsearFechaReporte(rep.fecha);
      if (!d || !d.fechaISO) return;
      const fechaObj = new Date(d.anio, parseInt(d.mes, 10) - 1, parseInt(d.dia, 10));

      if (!mapaUltimaFecha[tId] || fechaObj > mapaUltimaFecha[tId]) {
        mapaUltimaFecha[tId] = fechaObj;
      }

      if (Array.isArray(rep.cuadras)) {
        const numR = obtenerNumeroTerritorioLimpio(rep.territorioId, rep.territorioNumero);
        if (!mapaUltimaFechaCuadra[tId]) mapaUltimaFechaCuadra[tId] = {};
        rep.cuadras.forEach(cId => {
          obtenerVariantesIdCuadra(cId, numR).forEach(v => {
            if (!mapaUltimaFechaCuadra[tId][v] || fechaObj > mapaUltimaFechaCuadra[tId][v]) {
              mapaUltimaFechaCuadra[tId][v] = fechaObj;
            }
          });
        });
      }
    });

    const porTerritorio = {};
    const porCuadra = {};
    const conteosTerr = { rojo: 0, amarillo: 0, verde: 0 };
    const conteosCuadras = { rojo: 0, amarillo: 0, verde: 0 };

    if (window.todosLosTerritorios && Array.isArray(window.todosLosTerritorios)) {
      window.todosLosTerritorios.forEach(grupo => {
        const tId = grupo._id;
        const numT = obtenerNumeroTerritorioLimpio(tId, tId);
        const ultimaFecha = mapaUltimaFecha[tId];
        const diasT = ultimaFecha ? Math.floor((ahora - ultimaFecha) / (1000 * 60 * 60 * 24)) : 9999;
        const catT = clasificarAntiguedadDias(diasT);
        conteosTerr[catT]++;

        porTerritorio[tId] = { categoria: catT, dias: diasT, fecha: ultimaFecha };

        const mapaT = mapaUltimaFechaCuadra[tId] || {};
        if (typeof grupo.getLayers === "function") {
          grupo.getLayers().forEach(pol => {
            if (pol._esPredicable === false) return;
            const vars = obtenerVariantesIdCuadra(pol._id, numT);
            if (pol._label) obtenerVariantesIdCuadra(pol._label, numT).forEach(v => vars.push(v));

            let ultC = null;
            vars.forEach(v => {
              if (mapaT[v] && (!ultC || mapaT[v] > ultC)) ultC = mapaT[v];
            });

            const diasC = ultC ? Math.floor((ahora - ultC) / (1000 * 60 * 60 * 24)) : 9999;
            const catC = clasificarAntiguedadDias(diasC);
            conteosCuadras[catC]++;
            porCuadra[`${tId}|${pol._id}`] = { categoria: catC, dias: diasC, fecha: ultC };
          });
        }
      });
    }

    return {
      porTerritorio,
      porCuadra,
      conteos: (modoSemaforo === "cuadras") ? conteosCuadras : conteosTerr
    };
  }

  window.toggleTerritorioSeleccionadoHoy = function (tId, pol) {
    const num = String(tId).toLowerCase().includes("negocios")
      ? "Negocios"
      : String(tId).replace(/\D/g, "");
    if (!num) return;

    if (modoSemaforo === "cuadras" && pol && pol._esPredicable !== false) {
      const cLbl = pol._label ? String(pol._label).trim() : formatearEtiquetaCuadraCorta(pol._id);
      const key = `${num}|${cLbl}|${pol._id}`;
      if (cuadrasSeleccionadasHoy.has(key)) {
        cuadrasSeleccionadasHoy.delete(key);
      } else {
        cuadrasSeleccionadasHoy.add(key);
      }
    } else {
      if (territoriosSeleccionadosHoy.has(num)) {
        territoriosSeleccionadosHoy.delete(num);
      } else {
        territoriosSeleccionadosHoy.add(num);
      }
    }

    if (typeof window.reproducirSonidoClick === "function") {
      window.reproducirSonidoClick("tap");
    }

    actualizarPanelSemaforoHoy();
    window.ejecutarFiltroFecha();
  };

  function actualizarPanelSemaforoHoy() {
    const panel = document.getElementById("panelSemaforoHoy");
    if (!panel) return;

    const datos = calcularAntiguedadTerritorios();
    const tagR = document.getElementById("tagConteoRojo");
    const tagA = document.getElementById("tagConteoAmarillo");
    const tagV = document.getElementById("tagConteoVerde");

    const tituloSpan = panel.querySelector(".semaforo-titulo span:not(.semaforo-dot-status)");
    if (tituloSpan) {
      const anio = (typeof anioFiltroActivo !== "undefined" && anioFiltroActivo) ? anioFiltroActivo : "2026";
      const txtAnio = (anio === "todos") ? "Todos" : `Año ${anio}`;
      tituloSpan.textContent = `Semáforo (${txtAnio})`;
    }

    panel.querySelectorAll(".semaforo-modo-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.modo === modoSemaforo);
    });

    if (tagR) tagR.textContent = `Rojo: ${datos.conteos.rojo} (>4m)`;
    if (tagA) tagA.textContent = `Amarillo: ${datos.conteos.amarillo} (2-4m)`;
    if (tagV) tagV.textContent = `Verde: ${datos.conteos.verde} (<2m)`;

    const contChips = document.getElementById("contenedorChipsHoy");
    if (contChips) {
      contChips.innerHTML = "";

      if (modoSemaforo === "cuadras") {
        if (cuadrasSeleccionadasHoy.size === 0) {
          contChips.innerHTML = '<span class="chip-vacio">Toca cuadras para agregar</span>';
        } else {
          const sorted = Array.from(cuadrasSeleccionadasHoy).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
          sorted.forEach(key => {
            const [num, cLbl] = key.split("|");
            const chip = document.createElement("span");
            chip.className = "chip-terr-hoy";
            chip.innerHTML = `T-${num} C${cLbl} <button type="button" data-key="${escaparTextoSeguro(key)}">✕</button>`;
            chip.querySelector("button").onclick = (e) => {
              e.stopPropagation();
              cuadrasSeleccionadasHoy.delete(key);
              actualizarPanelSemaforoHoy();
              window.ejecutarFiltroFecha();
            };
            contChips.appendChild(chip);
          });
        }
      } else {
        if (territoriosSeleccionadosHoy.size === 0) {
          contChips.innerHTML = '<span class="chip-vacio">Toca territorios para agregar</span>';
        } else {
          const sorted = Array.from(territoriosSeleccionadosHoy).sort((a, b) => {
            const na = parseInt(a, 10);
            const nb = parseInt(b, 10);
            if (isNaN(na) || isNaN(nb)) return a.localeCompare(b);
            return na - nb;
          });

          sorted.forEach(num => {
            const chip = document.createElement("span");
            chip.className = "chip-terr-hoy";
            chip.innerHTML = `T-${num} <button type="button" data-num="${num}">✕</button>`;
            chip.querySelector("button").onclick = (e) => {
              e.stopPropagation();
              territoriosSeleccionadosHoy.delete(num);
              actualizarPanelSemaforoHoy();
              window.ejecutarFiltroFecha();
            };
            contChips.appendChild(chip);
          });
        }
      }
    }
  }

  window.ejecutarFiltroFecha = function () {
    if (!window.todosLosTerritorios || !Array.isArray(window.todosLosTerritorios)) return;

    // En Modo Publicador nunca debe haber grises
    if (window.getModoActual() !== "capitan") {
      window.todosLosTerritorios.forEach(grupo => {
        grupo.eachLayer(pol => {
          if (pol._originalStyle) {
            pol._selected = false;
            pol.setStyle(pol._originalStyle);
          }
        });
      });
      return;
    }

    const btnLimpiar = document.getElementById("btnLimpiarFiltroFecha");
    const anio = anioFiltroActivo || "2026";

    const filtrarPorMes = (mesesFiltroActivos.size > 0 && mesesFiltroActivos.size < 12);
    const hayFiltro = (filtrarPorMes || anio !== "todos" || filtroIncompletosActivo || filtroSemaforoActivo || Boolean(visitaFiltroMapKey));
    if (btnLimpiar) btnLimpiar.style.display = hayFiltro ? "inline-flex" : "none";

    const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
    const cuadrasCoincidentes = {};
    const reportesPorTerr = {};

    reportes.forEach(rep => {
      if (!rep.fecha || !perteneceAVersionActiva(rep)) return;
      if (!perteneceAAnioServicio(rep.fecha, anio)) return;

      const p = parsearFechaReporte(rep.fecha);
      if (filtrarPorMes && !mesesFiltroActivos.has(p.mes)) return;
      if (visitaFiltroMapKey) {
        if (!esReporteVisitaSC(rep)) return;
        if (`${p.anio}-${p.mes}` !== visitaFiltroMapKey) return;
      }

      if (Array.isArray(rep.cuadras)) {
        const tIdLimpio = obtenerTerritorioIdLimpio(rep);
        const numR = obtenerNumeroTerritorioLimpio(rep.territorioId, rep.territorioNumero);
        if (!cuadrasCoincidentes[tIdLimpio]) cuadrasCoincidentes[tIdLimpio] = new Set();
        rep.cuadras.forEach(cId => {
          obtenerVariantesIdCuadra(cId, numR).forEach(v => cuadrasCoincidentes[tIdLimpio].add(v));
        });
        if (!reportesPorTerr[tIdLimpio]) reportesPorTerr[tIdLimpio] = [];
        reportesPorTerr[tIdLimpio].push(rep);
      }
    });

    // Evaluar "Pendientes" según el ÚLTIMO ciclo de trabajo (si se completó en sept y se reinició inconcluso en nov, sí es pendiente)
    let territoriosIncompletosCount = 0;
    const estadoPendientesPorTerr = {};

    window.todosLosTerritorios.forEach(grupo => {
      const tId = grupo._id;
      const numT = obtenerNumeroTerritorioLimpio(tId, tId);
      const predUnicas = new Set();
      grupo.eachLayer(pol => {
        if (pol._esPredicable !== false) {
          predUnicas.add(String(pol._id || pol._label || ""));
        }
      });
      const totalPredicables = predUnicas.size;

      const repsT = (reportesPorTerr[tId] || []).slice().sort((a, b) => {
        const fa = parsearFechaReporte(a.fecha).fechaISO || String(a.fecha || "");
        const fb = parsearFechaReporte(b.fecha).fechaISO || String(b.fecha || "");
        return fa.localeCompare(fb);
      });

      let cicloCortos = new Set();
      repsT.forEach(rep => {
        (rep.cuadras || []).forEach(cId => {
          const corto = aCodigoCortoCuadra(cId, numT);
          if (corto) cicloCortos.add(corto);
        });
        if (totalPredicables > 0 && cicloCortos.size >= totalPredicables) {
          cicloCortos = new Set();
        }
      });

      const esIncompleto = (totalPredicables > 0 && cicloCortos.size > 0 && cicloCortos.size < totalPredicables);
      const hechasCicloSet = new Set();
      if (esIncompleto) {
        territoriosIncompletosCount++;
        cicloCortos.forEach(cCorto => {
          obtenerVariantesIdCuadra(cCorto, numT).forEach(v => hechasCicloSet.add(v));
        });
      }
      estadoPendientesPorTerr[tId] = { esIncompleto, hechasCicloSet };
    });

    const txtIncompletos = document.getElementById("txtFiltroIncompletosLabel");
    if (txtIncompletos) {
      txtIncompletos.textContent = `Pendientes (${territoriosIncompletosCount})`;
    }

    const datosAnt = filtroSemaforoActivo ? calcularAntiguedadTerritorios() : null;

    window.todosLosTerritorios.forEach(grupo => {
      const tId = grupo._id;
      const setMatch = cuadrasCoincidentes[tId] || new Set();
      const infoPend = estadoPendientesPorTerr[tId] || { esIncompleto: false, hechasCicloSet: new Set() };
      const esIncompleto = infoPend.esIncompleto;

      grupo.eachLayer(pol => {
        if (!pol._originalStyle) return;

        const fueHecha = (pol._esPredicable !== false) && setMatch.has(pol._id);

        if (filtroSemaforoActivo && datosAnt) {
          const numT = String(tId).toLowerCase().includes("negocios")
            ? "Negocios"
            : String(tId).replace(/\D/g, "");

          if (modoSemaforo === "cuadras") {
            if (pol._esPredicable === false) {
              pol.setStyle({
                color: "#cbd5e1",
                fillColor: "#f1f5f9",
                fillOpacity: 0.25,
                weight: 1,
                dashArray: null
              });
              return;
            }
            const infoC = datosAnt.porCuadra[`${tId}|${pol._id}`] || { categoria: "rojo" };
            const cLbl = pol._label ? String(pol._label).trim() : formatearEtiquetaCuadraCorta(pol._id);
            const estaSelCuadra = cuadrasSeleccionadasHoy.has(`${numT}|${cLbl}|${pol._id}`);

            let colorBorde = "#ef4444";
            let colorFondo = "#fee2e2";
            let opacidadFondo = 0.78;
            if (infoC.categoria === "amarillo") {
              colorBorde = "#eab308";
              colorFondo = "#fef9c3";
            } else if (infoC.categoria === "verde") {
              colorBorde = "#22c55e";
              colorFondo = "#dcfce7";
            }
            if (estaSelCuadra) {
              colorBorde = "#1d4ed8";
              colorFondo = "#bfdbfe";
              opacidadFondo = 0.92;
            }
            pol.setStyle({
              color: estaSelCuadra ? "#1e40af" : colorBorde,
              fillColor: colorFondo,
              fillOpacity: opacidadFondo,
              weight: estaSelCuadra ? 3.5 : 2,
              dashArray: estaSelCuadra ? "4,4" : null
            });
          } else {
            const infoT = datosAnt.porTerritorio[tId] || { categoria: "rojo" };
            const estaSeleccionadoHoy = territoriosSeleccionadosHoy.has(numT);

            let colorBorde = "#ef4444";
            let colorFondo = "#fee2e2";
            let opacidadFondo = 0.78;

            if (infoT.categoria === "amarillo") {
              colorBorde = "#eab308";
              colorFondo = "#fef9c3";
            } else if (infoT.categoria === "verde") {
              colorBorde = "#22c55e";
              colorFondo = "#dcfce7";
            }

            if (estaSeleccionadoHoy) {
              colorBorde = "#1d4ed8";
              colorFondo = "#bfdbfe";
              opacidadFondo = 0.92;
            }

            pol.setStyle({
              color: estaSeleccionadoHoy ? "#1e40af" : colorBorde,
              fillColor: colorFondo,
              fillOpacity: opacidadFondo,
              weight: estaSeleccionadoHoy ? 3.5 : 2,
              dashArray: estaSeleccionadoHoy ? "4,4" : null
            });
          }
        } else if (filtroIncompletosActivo) {
          if (esIncompleto) {
            const hechaEnCiclo = (pol._esPredicable !== false) && infoPend.hechasCicloSet.has(pol._id);
            // Territorio incompleto en su último ciclo: hechas en gris y pendientes en ámbar
            if (hechaEnCiclo) {
              pol.setStyle({
                color: "#334155",
                fillColor: "#64748b",
                fillOpacity: 0.85,
                weight: 2
              });
            } else if (pol._esPredicable !== false) {
              pol.setStyle({
                color: "#d97706",
                fillColor: "#fef3c7",
                fillOpacity: 0.82,
                weight: 2.5
              });
            } else {
              pol.setStyle({
                color: "#cbd5e1",
                fillColor: "#f1f5f9",
                fillOpacity: 0.2,
                weight: 1
              });
            }
          } else {
            // Territorios completos (100%) o sin iniciar (0%): atenuar
            pol.setStyle({
              color: "#cbd5e1",
              fillColor: fueHecha ? "#94a3b8" : "#f1f5f9",
              fillOpacity: 0.12,
              opacity: 0.28,
              weight: 1
            });
          }
        } else {
          // Vista normal de filtro
          if (fueHecha) {
            pol._selected = true;
            pol.setStyle({
              color: "#334155",
              fillColor: "#64748b",
              fillOpacity: 0.9,
              weight: 2
            });
          } else {
            pol._selected = false;
            pol.setStyle(pol._originalStyle);
          }
        }
      });
    });

    // Refrescar tarjeta informativa de territorio si hay uno enfocado
    if (window.territorioActivo && typeof window.mostrarTarjetaInfoCapitan === "function") {
      window.mostrarTarjetaInfoCapitan(window.territorioActivo);
    }
  };

  window.aplicarFiltroHistorialEnMapa = function (cfg) {
    if (!cfg) return;
    if (cfg.anio) {
      anioFiltroActivo = String(cfg.anio);
      localStorage.setItem("terrosa_filtro_anio", anioFiltroActivo);
    }
    mesesFiltroActivos.clear();
    if (Array.isArray(cfg.meses)) {
      cfg.meses.forEach(m => mesesFiltroActivos.add(String(m).padStart(2, "0")));
    }
    localStorage.setItem("terrosa_filtro_meses", JSON.stringify(Array.from(mesesFiltroActivos)));

    visitaFiltroMapKey = cfg.visitaKey || "";
    visitaFiltroMapLabel = cfg.visitaLabel || "";

    // Apagar semáforo o incompletos si estaban encendidos para ver con claridad lo trabajado
    filtroIncompletosActivo = false;
    filtroSemaforoActivo = false;
    window.filtroSemaforoActivo = false;
    const btnIncomp = document.getElementById("btnFiltroIncompletos");
    if (btnIncomp) btnIncomp.classList.remove("incompletos-activo");
    const btnSem = document.getElementById("btnFiltroSemaforo");
    if (btnSem) btnSem.classList.remove("semaforo-activo");
    const panelSem = document.getElementById("panelSemaforoHoy");
    if (panelSem) panelSem.style.display = "none";

    actualizarEtiquetaBotonAnio();
    actualizarEtiquetaBotonMeses();
    window.ejecutarFiltroFecha();

    if (cfg.terr && typeof window.seleccionarTerritorioDirecto === "function") {
      const tTarget = cfg.terr === "negocios" ? "territorionegocios" : `territorio${cfg.terr}`;
      window.seleccionarTerritorioDirecto(tTarget);
    } else if (window.map && window.todosLosTerritorios && Array.isArray(cfg.reportes) && cfg.reportes.length > 0) {
      const idsSet = new Set(cfg.reportes.map(r => obtenerTerritorioIdLimpio(r)));
      const latlngs = [];
      window.todosLosTerritorios.forEach(grupo => {
        if (!idsSet.has(grupo._id)) return;
        grupo.eachLayer(pol => {
          if (pol.getLatLngs) {
            const lls = pol.getLatLngs();
            const flat = Array.isArray(lls[0]) ? lls.flat(Infinity) : lls;
            flat.forEach(ll => {
              if (ll && ll.lat && ll.lng) latlngs.push([ll.lat, ll.lng]);
            });
          }
        });
      });
      if (latlngs.length > 0 && typeof L !== "undefined") {
        window.map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40], maxZoom: 17 });
      }
    }

    const txtDesc = visitaFiltroMapKey
      ? (visitaFiltroMapLabel || "Visita S.C.")
      : obtenerTextoPeriodoFiltro();
    mostrarToastDiscreto(`Mostrando en mapa: ${txtDesc}`);
  };

  function inicializarFiltroFechaBarra() {
    const btnAnio = document.getElementById("btnModalFiltroAnio");
    const btnMeses = document.getElementById("btnModalFiltroMeses");
    const btnLimpiar = document.getElementById("btnLimpiarFiltroFecha");

    if (!_filtroFechaBarraInicializado) {
      _filtroFechaBarraInicializado = true;

      // Cargar año guardado o por defecto el año de servicio actual
      const anioGuardado = localStorage.getItem("terrosa_filtro_anio");
      anioFiltroActivo = anioGuardado || obtenerAnioServicioPorDefecto();

      // Cargar meses guardados o por defecto el mes actual
      const mesesGuardados = localStorage.getItem("terrosa_filtro_meses");
      mesesFiltroActivos.clear();
      if (mesesGuardados !== null) {
        try {
          const arr = JSON.parse(mesesGuardados);
          if (Array.isArray(arr)) {
            arr.forEach(m => mesesFiltroActivos.add(String(m).padStart(2, "0")));
          }
        } catch (e) { }
      } else {
        // Primera vez en el dispositivo: mes actual
        const mesActual = String(new Date().getMonth() + 1).padStart(2, "0");
        mesesFiltroActivos.add(mesActual);
        localStorage.setItem("terrosa_filtro_meses", JSON.stringify([mesActual]));
      }

      if (btnAnio) {
        btnAnio.onclick = () => {
          abrirModalSeleccionarAnio();
        };
      }

      if (btnMeses) {
        btnMeses.onclick = () => {
          abrirModalSeleccionarMeses();
        };
      }

      const btnIncompletos = document.getElementById("btnFiltroIncompletos");
      if (btnIncompletos) {
        btnIncompletos.onclick = () => {
          window.reproducirSonidoClick("tap");
          filtroIncompletosActivo = !filtroIncompletosActivo;
          btnIncompletos.classList.toggle("incompletos-activo", filtroIncompletosActivo);
          if (filtroIncompletosActivo && filtroSemaforoActivo) {
            filtroSemaforoActivo = false;
            window.filtroSemaforoActivo = false;
            const btnS = document.getElementById("btnFiltroSemaforo");
            if (btnS) btnS.classList.remove("semaforo-activo");
            const p = document.getElementById("panelSemaforoHoy");
            if (p) p.style.display = "none";
          }
          window.ejecutarFiltroFecha();
          if (filtroIncompletosActivo) {
            mostrarToastDiscreto("Territorios incompletos destacados en el mapa");
          }
        };
      }

      const btnSemaforo = document.getElementById("btnFiltroSemaforo");
      if (btnSemaforo) {
        btnSemaforo.onclick = () => {
          window.reproducirSonidoClick("tap");
          filtroSemaforoActivo = !filtroSemaforoActivo;
          window.filtroSemaforoActivo = filtroSemaforoActivo;
          btnSemaforo.classList.toggle("semaforo-activo", filtroSemaforoActivo);

          if (filtroSemaforoActivo && filtroIncompletosActivo) {
            filtroIncompletosActivo = false;
            if (btnIncompletos) btnIncompletos.classList.remove("incompletos-activo");
          }

          const panel = document.getElementById("panelSemaforoHoy");
          if (panel) {
            panel.style.display = filtroSemaforoActivo ? "flex" : "none";
            if (filtroSemaforoActivo) {
              actualizarPanelSemaforoHoy();
            }
          }
          window.ejecutarFiltroFecha();
          if (filtroSemaforoActivo) {
            mostrarToastDiscreto("Semáforo activo: rojo = más tiempo sin trabajar");
          }
        };
      }

      const panelSemSwitch = document.getElementById("semaforoModoSwitch");
      if (panelSemSwitch) {
        panelSemSwitch.querySelectorAll(".semaforo-modo-btn").forEach(btn => {
          btn.onclick = () => {
            const nuevoModo = btn.dataset.modo === "cuadras" ? "cuadras" : "territorios";
            if (modoSemaforo === nuevoModo) return;
            window.reproducirSonidoClick("tap");
            modoSemaforo = nuevoModo;
            actualizarPanelSemaforoHoy();
            window.ejecutarFiltroFecha();
          };
        });
      }

      const btnCerrarSem = document.getElementById("btnCerrarPanelSemaforo");
      if (btnCerrarSem) {
        btnCerrarSem.onclick = () => {
          filtroSemaforoActivo = false;
          window.filtroSemaforoActivo = false;
          if (btnSemaforo) btnSemaforo.classList.remove("semaforo-activo");
          const panel = document.getElementById("panelSemaforoHoy");
          if (panel) panel.style.display = "none";
          window.ejecutarFiltroFecha();
        };
      }

      const chkCompartirLink = document.getElementById("chkSemaforoCompartirLink");
      if (chkCompartirLink) {
        chkCompartirLink.checked = localStorage.getItem("terrosa_semaforo_compartir_link") === "true";
        chkCompartirLink.onchange = () => {
          localStorage.setItem("terrosa_semaforo_compartir_link", chkCompartirLink.checked ? "true" : "false");
        };
      }

      const btnCompartirWa = document.getElementById("btnCompartirHoyWhatsApp");
      if (btnCompartirWa) {
        btnCompartirWa.onclick = () => {
          const formatearTerrBold = (n) => (String(n).toLowerCase() === "negocios" ? "*Territorio Negocios*" : `*Territorio #${n}*`);
          const horaActual = new Date().getHours();
          const saludo = horaActual < 12 ? "Buenos días" : (horaActual < 19 ? "Buenas tardes" : "Buenas noches");
          const momento = horaActual < 12 ? "esta mañana" : (horaActual < 19 ? "esta tarde" : "el día de mañana");
          const incluirLink = chkCompartirLink ? chkCompartirLink.checked : (localStorage.getItem("terrosa_semaforo_compartir_link") === "true");
          const plantillaCustom = localStorage.getItem("terrosa_plantilla_whatsapp");

          const armarMensaje = (listaTexto, urlApp, cantidad) => {
            const plantillaDef = cantidad === 1
              ? `📍{saludo}, el territorio para {momento} es:\n\n{lista}`
              : `📍{saludo}, los territorios para {momento} son:\n\n{lista}`;
            const plantilla = plantillaCustom || plantillaDef;
            let msg = plantilla
              .replace(/\{saludo\}/gi, saludo)
              .replace(/\{momento\}/gi, momento)
              .replace(/\{lista\}/gi, listaTexto);
            if (/\{link\}/i.test(msg)) {
              msg = msg.replace(/\{link\}/gi, incluirLink ? urlApp : "").replace(/\n{3,}/g, "\n\n").trim();
            } else if (incluirLink && urlApp) {
              msg = `${msg.trim()}\n\n${urlApp}`;
            }
            return msg;
          };

          if (modoSemaforo === "cuadras") {
            if (cuadrasSeleccionadasHoy.size === 0) {
              mostrarToastDiscreto("Toca cuadras en el mapa para seleccionarlas");
              return;
            }
            const porTerr = new Map();
            Array.from(cuadrasSeleccionadasHoy).forEach(key => {
              const [num, cLbl] = key.split("|");
              if (!porTerr.has(num)) porTerr.set(num, []);
              porTerr.get(num).push(cLbl);
            });
            const numsOrd = Array.from(porTerr.keys()).sort((a, b) => {
              const na = parseInt(a, 10), nb = parseInt(b, 10);
              return (isNaN(na) || isNaN(nb)) ? a.localeCompare(b) : na - nb;
            });

            const lineas = numsOrd.map(n => {
              const cs = porTerr.get(n).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
              const txtC = cs.length === 1 ? `Cuadra ${cs[0]}` : `Cuadras ${cs.join(", ")}`;
              return `* ${formatearTerrBold(n)} (${txtC})`;
            });
            let urlApp = "";
            if (numsOrd.length === 1) {
              const n = numsOrd[0];
              const cs = porTerr.get(n).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
              const param = cs.length === 1 ? `?t=${encodeURIComponent(n)}&c=${encodeURIComponent(cs[0])}` : `?terr=${encodeURIComponent(n)}`;
              urlApp = `https://kokevazquez.github.io/TerriPubli/${param}`;
            } else {
              urlApp = `https://kokevazquez.github.io/TerriPubli/?terr=${numsOrd.join(",")}`;
            }
            const texto = armarMensaje(lineas.join("\n\n"), urlApp, numsOrd.length);
            window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`, "_blank");
            return;
          }

          const arr = Array.from(territoriosSeleccionadosHoy).sort((a, b) => {
            const na = parseInt(a, 10);
            const nb = parseInt(b, 10);
            if (isNaN(na) || isNaN(nb)) return a.localeCompare(b);
            return na - nb;
          });

          if (arr.length === 0) {
            mostrarToastDiscreto("Toca territorios en el mapa para seleccionarlos");
            return;
          }

          const urlApp = `https://kokevazquez.github.io/TerriPubli/?terr=${arr.join(",")}`;
          const listaTexto = arr.map(n => `* ${formatearTerrBold(n)}`).join("\n\n");
          const texto = armarMensaje(listaTexto, urlApp, arr.length);
          window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`, "_blank");
        };
      }

      if (btnLimpiar) {
        btnLimpiar.onclick = () => {
          window.reproducirSonidoClick("tap");
          mesesFiltroActivos.clear();
          localStorage.setItem("terrosa_filtro_meses", JSON.stringify([]));
          visitaFiltroMapKey = "";
          visitaFiltroMapLabel = "";
          filtroIncompletosActivo = false;
          filtroSemaforoActivo = false;
          window.filtroSemaforoActivo = false;
          territoriosSeleccionadosHoy.clear();
          cuadrasSeleccionadasHoy.clear();
          const btnIncomp = document.getElementById("btnFiltroIncompletos");
          if (btnIncomp) btnIncomp.classList.remove("incompletos-activo");
          const btnSem = document.getElementById("btnFiltroSemaforo");
          if (btnSem) btnSem.classList.remove("semaforo-activo");
          const panelSem = document.getElementById("panelSemaforoHoy");
          if (panelSem) panelSem.style.display = "none";
          actualizarEtiquetaBotonMeses();
          window.ejecutarFiltroFecha();
        };
      }
    }

    actualizarEtiquetaBotonAnio();
    actualizarEtiquetaBotonMeses();
    window.ejecutarFiltroFecha();
  }

  // 15. Sincronización en la Nube con Google Sheets (Merge optimista y seguro)
  window.sincronizarConNube = async function (mostrarFeedback = false) {
    if (!URL_API_GOOGLE_SHEETS) return;
    try {
      if (mostrarFeedback) mostrarToastDiscreto("Sincronizando con Google Sheets...");

      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timerId = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
      const res = await fetch(URL_API_GOOGLE_SHEETS, { method: "GET", signal: ctrl ? ctrl.signal : undefined });
      if (timerId) clearTimeout(timerId);
      const data = await res.json();

      const listaReportes = (data && Array.isArray(data.reportes))
        ? data.reportes
        : ((data && Array.isArray(data.historial)) ? data.historial : null);

      if (data && (data.exito || data.status === "success") && listaReportes) {
        const eliminadosLocales = new Set(JSON.parse(localStorage.getItem("terrosa_mutaciones_eliminadas") || "[]"));
        const aprobadosLocales = new Set(JSON.parse(localStorage.getItem("terrosa_mutaciones_aprobadas") || "[]"));

        // Limpiar de mutaciones pendientes lo que la nube ya confirmó
        listaReportes.forEach(r => {
          if (r.estado === "APROBADO") aprobadosLocales.delete(r.id);
        });
        const idsNube = new Set(listaReportes.map(r => r.id));
        eliminadosLocales.forEach(id => {
          if (!idsNube.has(id)) eliminadosLocales.delete(id);
        });
        localStorage.setItem("terrosa_mutaciones_aprobadas", JSON.stringify(Array.from(aprobadosLocales)));
        localStorage.setItem("terrosa_mutaciones_eliminadas", JSON.stringify(Array.from(eliminadosLocales)));

        // Normalizar fechas y códigos cortos sin desfase de zona horaria UTC
        let reportesNormalizados = listaReportes
          .filter(r => !eliminadosLocales.has(r.id))
          .map(r => {
            const parsed = parsearFechaReporte(r.fecha);
            if (parsed.fechaISO) {
              r.fecha = parsed.fechaISO;
            }
            const numLimpio = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
            r.territorioId = String(numLimpio);
            r.territorioNumero = String(numLimpio);
            if (Array.isArray(r.cuadras)) {
              r.cuadras = r.cuadras.map(c => aCodigoCortoCuadra(c, numLimpio));
            }
            r.estado = "APROBADO";
            return r;
          });

        // Preservar reportes recién creados en local que aún van subiendo a la nube (evitando duplicar con reportes ya existentes con IDs viejos)
        const listaLocal = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
        listaLocal.forEach(rLoc => {
          if (!eliminadosLocales.has(rLoc.id)) {
            const existeEnNube = reportesNormalizados.some(rNub => {
              if (rNub.id === rLoc.id) return true;
              const tNub = String(rNub.territorioNumero || rNub.territorioId);
              const tLoc = String(rLoc.territorioNumero || rLoc.territorioId);
              const fNub = String(rNub.fecha).slice(0, 10);
              const fLoc = String(rLoc.fecha).slice(0, 10);
              const capNub = String(rNub.capitan || "").trim().toLowerCase();
              const capLoc = String(rLoc.capitan || "").trim().toLowerCase();
              return (tNub === tLoc && fNub === fLoc && capNub === capLoc);
            });
            if (!existeEnNube) {
              reportesNormalizados.push(rLoc);
            }
          }
        });

        // Deduplicación y sanitización garantizada
        reportesNormalizados = deduplicarListaReportes(reportesNormalizados);
        reportesNormalizados = sanitizarReportesAcumulados(reportesNormalizados);

        localStorage.setItem("terrosa_reportes_pendientes", JSON.stringify(reportesNormalizados));

        actualizarContadorPendientes();

        if (typeof window.actualizarColoresCuadrasCapitan === "function") {
          window.actualizarColoresCuadrasCapitan();
        }

        if (mostrarFeedback) mostrarToastDiscreto("Sincronizado con éxito");
      }
    } catch (err) {
      console.warn("Modo offline o error al sincronizar con Google Sheets:", err);
      if (mostrarFeedback) mostrarToastDiscreto("Sin conexión a la nube");
    }
  };

  // ==========================================================================
  // 17. GENERADOR VECTORIAL SVG Y MODAL DE TARJETA DE TERRITORIO OFICIAL S-12
  // ==========================================================================

  const CUADRAS_MAP = {
    "1": 3, "2": 3, "3": 5, "4": 7, "5": 6, "6": 4, "7": 4, "8": 4, "9": 6, "10": 4,
    "11": 4, "12": 4, "13": 4, "14": 3, "15": 6, "16": 4, "17": 4, "18": 4, "19": 4, "20": 4,
    "21": 4, "22": 4, "23": 4, "24": 3, "25": 4, "26": 4, "27": 4, "28": 4, "29": 3, "30": 4,
    "31": 3, "32": 4, "33": 4, "34": 4, "35": 4, "36": 3, "37": 5, "38": 3, "39": 4, "40": 7,
    "41": 6, "42": 4, "43": 4, "44": 5, "45": 5, "46": 4, "47": 3, "48": 5, "49": 5, "50": 7,
    "51": 4, "52": 4, "53": 3, "54": 3, "55": 3, "56": 5, "57": 6, "58": 8, "59": 6, "60": 6,
    "61": 5, "62": 4, "63": 6, "64": 4, "65": 4, "66": 5, "67": 4, "68": 4, "69": 4, "70": 4,
    "71": 4, "72": 6, "73": 4, "74": 4, "75": 4, "76": 4, "77": 6, "78": 6, "79": 8, "80": 8,
    "81": 6, "82": 7, "83": 8, "84": 8
  };

  function normalizarIdCuadraCorto(cId, numTerr) {
    const raw = String(cId || "").trim();
    if (!raw) return "";
    const mCorto = raw.match(/^T(\d+)C(\d+)$/i);
    if (mCorto) return `T${mCorto[1]}C${mCorto[2]}`;
    const mLargo = raw.match(/^Cuadra(\d+)_Territorio(\d+)$/i);
    if (mLargo) return `T${mLargo[2]}C${mLargo[1]}`;
    if (/^\d+$/.test(raw) && numTerr) return `T${numTerr}C${raw}`;
    return raw;
  }

  function calcularCiclosAsignacionS12(numTerr, reportes, totalPred) {
    const numTStr = String(numTerr || "").trim();
    const totRef = totalPred || (CUADRAS_MAP && CUADRAS_MAP[numTStr]) || 1;

    const repsT = (reportes || []).filter(r => {
      if (!perteneceAVersionActiva(r)) return false;
      const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
      return String(numR) === numTStr;
    });

    repsT.sort((a, b) => {
      const pa = parsearFechaReporte(a.fecha);
      const pb = parsearFechaReporte(b.fecha);
      const fa = pa.fechaISO || String(a.fecha || "");
      const fb = pb.fechaISO || String(b.fecha || "");
      return fa.localeCompare(fb);
    });

    const ciclos = [];
    let acc = {
      cuadrasSet: new Set(),
      fechaInicioISO: null,
      fechaInicioDisp: null,
      ultimoCapitan: ""
    };

    repsT.forEach(rep => {
      const p = parsearFechaReporte(rep.fecha);
      const fISO = p.fechaISO || rep.fecha;
      const fDisp = p.fechaDisplay || rep.fecha;

      if (!acc.fechaInicioISO) {
        acc.fechaInicioISO = fISO;
        acc.fechaInicioDisp = fDisp;
      }
      if (rep.capitan) {
        acc.ultimoCapitan = String(rep.capitan).trim();
      }

      const rawCuadras = Array.isArray(rep.cuadras) ? rep.cuadras : (String(rep.cuadras || "").split(","));
      rawCuadras.forEach(c => {
        const norm = normalizarIdCuadraCorto(c, numTStr);
        if (norm) acc.cuadrasSet.add(norm);
      });

      if (acc.cuadrasSet.size >= totRef) {
        ciclos.push({
          capitan: acc.ultimoCapitan || "Capitán",
          fechaInicio: acc.fechaInicioDisp,
          fechaFin: fDisp,
          completo: true,
          fechaInicioISO: acc.fechaInicioISO,
          fechaFinISO: fISO
        });
        acc = {
          cuadrasSet: new Set(),
          fechaInicioISO: null,
          fechaInicioDisp: null,
          ultimoCapitan: ""
        };
      }
    });

    if (acc.cuadrasSet.size > 0 && acc.fechaInicioISO) {
      ciclos.push({
        capitan: acc.ultimoCapitan || "Capitán",
        fechaInicio: acc.fechaInicioDisp,
        fechaFin: "En progreso",
        completo: false,
        fechaInicioISO: acc.fechaInicioISO,
        fechaFinISO: null
      });
    }

    return ciclos;
  }

  function obtenerPoligonosTerritorio(tId) {
    const s = String(tId || "").trim().toLowerCase();
    const esNeg = s.includes("negocios");
    const m = s.match(/\d+/);
    const numClean = esNeg ? "negocios" : (m ? m[0] : "1");
    const normId = esNeg ? "territorionegocios" : `territorio${numClean}`;

    let poligonos = [];

    // 1. Intentar desde Leaflet FeatureGroup si ya está instanciado en el mapa
    const grupo = (window.todosLosTerritorios || []).find(g => {
      const gId = String(g._id || "").toLowerCase();
      return gId === normId || (esNeg && gId.includes("negocios")) || (!esNeg && gId === `territorio${numClean}`);
    });

    if (grupo && typeof grupo.getLayers === "function" && grupo.getLayers().length > 0) {
      grupo.getLayers().forEach(layer => {
        let coords = [];
        if (typeof layer.getLatLngs === "function") {
          const ll = layer.getLatLngs();
          if (Array.isArray(ll) && ll.length > 0) {
            if (Array.isArray(ll[0])) {
              coords = ll[0].map(p => [p.lat, p.lng]);
            } else if (typeof ll[0].lat === "number") {
              coords = ll.map(p => [p.lat, p.lng]);
            }
          }
        }
        if (coords.length >= 3) {
          poligonos.push({
            id: layer._id || "",
            coords: coords,
            label: layer._label || "",
            color: (layer.options && layer.options.color) || "#2563eb",
            esPredicable: layer._esPredicable !== false
          });
        }
      });
    }

    // 2. Si no hay del grupo o faltan datos, buscar directamente en window.TERRITORIOS_DATA
    if (poligonos.length === 0 && window.TERRITORIOS_DATA && Array.isArray(window.TERRITORIOS_DATA)) {
      const itemData = window.TERRITORIOS_DATA.find(it => {
        const dId = String(it.datos && it.datos.id || "").toLowerCase();
        return dId === normId || (esNeg && dId.includes("negocios")) || (!esNeg && dId === `territorio${numClean}`);
      });

      if (itemData && itemData.datos && Array.isArray(itemData.datos.poligonos)) {
        itemData.datos.poligonos.forEach(p => {
          let coords = [];
          if (Array.isArray(p.coords) && p.coords.length > 0) {
            if (typeof p.coords[0][0] === "number") {
              coords = p.coords;
            } else if (Array.isArray(p.coords[0]) && typeof p.coords[0][0][0] === "number") {
              coords = p.coords[0];
            }
          }
          if (coords.length >= 3) {
            const esPred = typeof window.esCuadraPredicable === "function" ? window.esCuadraPredicable(p) : (p.label !== undefined);
            poligonos.push({
              id: p.id || "",
              coords: coords,
              label: p.label || "",
              color: p.color || "#2563eb",
              esPredicable: esPred
            });
          }
        });
      }
    }

    return { numClean, normId, poligonos };
  }

  // Generador de SVG vectorial de alta definición para el croquis de la tarjeta S-12
  window.generarSvgCroquisTerritorio = function (tId, width = 600, height = 260) {
    const { poligonos } = obtenerPoligonosTerritorio(tId);

    if (!poligonos || poligonos.length === 0) {
      return `
        <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="width:100%; height:auto; display:block; background:#f8fafc;">
          <text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#64748b">Croquis no disponible</text>
        </svg>
      `;
    }

    // 1. Calcular caja envolvente (Bounding Box) en coordenadas lat/lng
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    poligonos.forEach(p => {
      p.coords.forEach(([lat, lng]) => {
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
      });
    });

    const midLat = (minLat + maxLat) / 2;
    const cosMid = Math.cos((midLat * Math.PI) / 180);
    const spanX = Math.max((maxLng - minLng) * cosMid, 0.0001);
    const spanY = Math.max(maxLat - minLat, 0.0001);

    const padX = 24;
    const padY = 18;
    const availW = width - padX * 2;
    const availH = height - padY * 2;

    const scale = Math.min(availW / spanX, availH / spanY);
    const offsetX = padX + (availW - spanX * scale) / 2;
    const offsetY = padY + (availH - spanY * scale) / 2;

    const project = (lat, lng) => {
      const x = offsetX + (lng - minLng) * cosMid * scale;
      const y = offsetY + (maxLat - lat) * scale;
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    };

    // 2. Proyectar polígonos y calcular centroides de cuadras
    let svgPaths = "";
    let svgBadges = "";

    poligonos.forEach(pol => {
      const ptsProy = pol.coords.map(([lat, lng]) => project(lat, lng));
      const ptsStr = ptsProy.map(([x, y]) => `${x},${y}`).join(" ");

      if (!pol.esPredicable) {
        // Hitos de referencia (Escuelas, Parques, Plazas)
        svgPaths += `
          <polygon points="${ptsStr}" fill="rgba(203, 213, 225, 0.45)" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3" stroke-linejoin="round" />
        `;
      } else {
        // Cuadra predicable oficial
        svgPaths += `
          <polygon points="${ptsStr}" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        `;

        // Calcular centroide para la insignia de número de cuadra
        let sumX = 0, sumY = 0;
        ptsProy.forEach(([x, y]) => { sumX += x; sumY += y; });
        const cx = Math.round((sumX / ptsProy.length) * 10) / 10;
        const cy = Math.round((sumY / ptsProy.length) * 10) / 10;

        let lbl = pol.label;
        if (!lbl) {
          const match = String(pol.id || "").match(/cuadra\s*(\d+[a-z]?)/i);
          if (match) lbl = match[1];
        }

        if (lbl) {
          svgBadges += `
            <g class="s12-quadra-badge">
              <circle cx="${cx}" cy="${cy}" r="11" fill="#2563eb" stroke="#ffffff" stroke-width="2" />
              <text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" font-weight="900" fill="#ffffff">${lbl}</text>
            </g>
          `;
        }
      }
    });

    // 3. Barra de escala métrica real (1 grado latitud ~ 110,800m en Chihuahua)
    const metrosPorPixel = 110800 / scale;
    const targetMetros = 75 * metrosPorPixel;
    let escalaMetros = 50;
    if (targetMetros > 350) escalaMetros = 500;
    else if (targetMetros > 175) escalaMetros = 200;
    else if (targetMetros > 75) escalaMetros = 100;
    else if (targetMetros > 35) escalaMetros = 50;
    else escalaMetros = 25;

    const escalaPixeles = Math.round((escalaMetros / 110800) * scale);
    const scaleX = 20;
    const scaleY = height - 16;

    const svgScale = `
      <g transform="translate(${scaleX}, ${scaleY})">
        <line x1="0" y1="0" x2="${escalaPixeles}" y2="0" stroke="#475569" stroke-width="2.5" stroke-linecap="round" />
        <line x1="0" y1="-4" x2="0" y2="4" stroke="#475569" stroke-width="2" />
        <line x1="${escalaPixeles}" y1="-4" x2="${escalaPixeles}" y2="4" stroke="#475569" stroke-width="2" />
        <text x="${escalaPixeles / 2}" y="-6" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="10" font-weight="800" fill="#475569">${escalaMetros} m</text>
      </g>
    `;

    // 4. Rosa de los vientos / Brújula Norte (Elegante y Arquitectónica)
    const compassX = width - 32;
    const compassY = 32;
    const svgCompass = `
      <g transform="translate(${compassX}, ${compassY})">
        <circle r="18" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" />
        <polygon points="0,-13 4.5,-2 0,-5" fill="#dc2626" />
        <polygon points="0,-13 -4.5,-2 0,-5" fill="#b91c1c" />
        <polygon points="0,13 4.5,2 0,5" fill="#94a3b8" />
        <polygon points="0,13 -4.5,2 0,5" fill="#64748b" />
        <circle r="2" fill="#0f172a" />
        <text x="0" y="-16" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="10.5" font-weight="900" fill="#dc2626">N</text>
      </g>
    `;

    return `
      <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="width:100%; height:auto; display:block;">
        <defs>
          <pattern id="s12Grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#f1f5f9" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="${width}" height="${height}" fill="#ffffff" />
        <rect width="${width}" height="${height}" fill="url(#s12Grid)" />
        <g class="s12-polygons">${svgPaths}</g>
        <g class="s12-badges">${svgBadges}</g>
        ${svgScale}
        ${svgCompass}
      </svg>
    `;
  };

  // Utilidades de renderizado Canvas 2D y exportación PDF/Imagen para Tarjeta S-12
  function trazarRectRedondeado(ctx, x, y, w, h, r) {
    const radio = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radio, y);
    ctx.lineTo(x + w - radio, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radio);
    ctx.lineTo(x + w, y + h - radio);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radio, y + h);
    ctx.lineTo(x + radio, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radio);
    ctx.lineTo(x, y + radio);
    ctx.quadraticCurveTo(x, y, x + radio, y);
    ctx.closePath();
  }

  function ajustarTextoACabeza(ctx, texto, maxWidth) {
    const str = String(texto || "");
    if (ctx.measureText(str).width <= maxWidth) return str;
    let res = str;
    while (res.length > 1 && ctx.measureText(res + "…").width > maxWidth) {
      res = res.slice(0, -1);
    }
    return res + "…";
  }

  function generarCanvasTarjetaS12(estado) {
    const dpr = 2;
    const logicalW = 560;
    const outerPad = 18;
    const cardW = logicalW - outerPad * 2;
    const innerPad = 18;
    const innerW = cardW - innerPad * 2;
    const cardX = outerPad;
    const innerX = cardX + innerPad;

    const filasDatos = estado.ciclosInvertidos || [];
    const filasVacias = Math.max(3, 6 - filasDatos.length);
    const totalFilas = filasDatos.length + filasVacias;

    const croquisH = 216;
    const qrRowH = 44;
    const tableHeaderH = 24;
    const rowH = 23;
    const tableH = tableHeaderH + totalFilas * rowH;

    // Altura exacta del lienzo lógico
    const logicalH = outerPad + 16 + 20 + 32 + 26 + 14 + croquisH + 10 + qrRowH + 12 + 16 + tableH + 14 + 16 + outerPad;

    const canvas = document.createElement("canvas");
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // Fondo blanco completo (nítido en WhatsApp claro/oscuro y PDF)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Marco exterior de la tarjeta S-12
    const cardH = logicalH - outerPad * 2;
    trazarRectRedondeado(ctx, cardX, outerPad, cardW, cardH, 14);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    let curY = outerPad + 16;

    // 1. Cabecera superior: CONGREGACIÓN ROSARIO + FORMULARIO S-12
    ctx.font = "800 10.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#475569";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("CONGREGACIÓN ROSARIO", innerX, curY + 9);

    const formBadgeText = "FORMULARIO S‑12";
    ctx.font = "800 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const formBadgeW = ctx.measureText(formBadgeText).width + 14;
    const formBadgeX = innerX + innerW - formBadgeW;
    trazarRectRedondeado(ctx, formBadgeX, curY, formBadgeW, 18, 4);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.fillText(formBadgeText, formBadgeX + formBadgeW / 2, curY + 9.5);

    curY += 22;

    // 2. Título principal y Badge de Territorio
    ctx.font = "900 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.fillText("TARJETA DE TERRITORIO", innerX, curY + 14);

    const numTexto = estado.esNegocios ? "NEGOCIOS" : String(estado.numTLimpio || "#");
    ctx.font = "800 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const lblW = ctx.measureText("TERRITORIO").width;
    ctx.font = "900 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const numW = ctx.measureText(numTexto).width;
    const terrBadgeW = lblW + numW + 28;
    const terrBadgeX = innerX + innerW - terrBadgeW;

    trazarRectRedondeado(ctx, terrBadgeX, curY + 1, terrBadgeW, 27, 9);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    ctx.font = "800 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.textAlign = "left";
    ctx.fillText("TERRITORIO", terrBadgeX + 11, curY + 15);
    ctx.font = "900 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(numTexto, terrBadgeX + 11 + lblW + 6, curY + 14.5);

    curY += 34;

    // 3. Chips informativos (Cuadras y Estado)
    const chipCuadrasTxt = `Cuadras: ${estado.totalCuadras || 0}`;
    ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const chip1W = ctx.measureText(chipCuadrasTxt).width + 18;
    trazarRectRedondeado(ctx, innerX, curY, chip1W, 21, 6);
    ctx.fillStyle = "#f1f5f9";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.fillText(chipCuadrasTxt, innerX + chip1W / 2, curY + 11);

    const estadoTxt = estado.estadoTexto || "Sin trabajar";
    const chip2W = Math.min(innerW - chip1W - 8, ctx.measureText(estadoTxt).width + 18);
    const chip2X = innerX + chip1W + 7;
    trazarRectRedondeado(ctx, chip2X, curY, chip2W, 21, 6);
    ctx.fillStyle = estado.estadoBg || "#f1f5f9";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();
    ctx.fillStyle = estado.estadoColor || "#475569";
    ctx.fillText(ajustarTextoACabeza(ctx, estadoTxt, chip2W - 12), chip2X + chip2W / 2, curY + 11);

    curY += 28;

    // 4. Primera línea divisoria horizontal
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    curY += 10;

    // 5. Croquis Vectorial del Territorio
    ctx.save();
    trazarRectRedondeado(ctx, innerX, curY, innerW, croquisH, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();

    // Cuadrícula de fondo
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 1;
    for (let gx = innerX; gx <= innerX + innerW; gx += 22) {
      ctx.beginPath();
      ctx.moveTo(gx, curY);
      ctx.lineTo(gx, curY + croquisH);
      ctx.stroke();
    }
    for (let gy = curY; gy <= curY + croquisH; gy += 22) {
      ctx.beginPath();
      ctx.moveTo(innerX, gy);
      ctx.lineTo(innerX + innerW, gy);
      ctx.stroke();
    }

    const poligonos = estado.poligonos || [];
    if (poligonos.length === 0) {
      ctx.font = "700 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.fillText("Croquis no disponible", innerX + innerW / 2, curY + croquisH / 2);
    } else {
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      poligonos.forEach(p => {
        p.coords.forEach(([lat, lng]) => {
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
          if (lng < minLng) minLng = lng;
          if (lng > maxLng) maxLng = lng;
        });
      });

      const midLat = (minLat + maxLat) / 2;
      const cosMid = Math.cos((midLat * Math.PI) / 180);
      const spanX = Math.max((maxLng - minLng) * cosMid, 0.0001);
      const spanY = Math.max(maxLat - minLat, 0.0001);
      const padX = 22;
      const padY = 16;
      const availW = innerW - padX * 2;
      const availH = croquisH - padY * 2;
      const scale = Math.min(availW / spanX, availH / spanY);
      const offsetX = innerX + padX + (availW - spanX * scale) / 2;
      const offsetY = curY + padY + (availH - spanY * scale) / 2;

      const project = (lat, lng) => [
        offsetX + (lng - minLng) * cosMid * scale,
        offsetY + (maxLat - lat) * scale
      ];

      // Dibujar polígonos primero
      const badges = [];
      poligonos.forEach(pol => {
        const pts = pol.coords.map(([lat, lng]) => project(lat, lng));
        if (pts.length < 3) return;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();

        if (!pol.esPredicable) {
          ctx.save();
          ctx.fillStyle = "rgba(203, 213, 225, 0.45)";
          ctx.fill();
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#94a3b8";
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = "#eff6ff";
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.lineJoin = "round";
          ctx.strokeStyle = "#2563eb";
          ctx.stroke();

          let sumX = 0, sumY = 0;
          pts.forEach(([px, py]) => { sumX += px; sumY += py; });
          let lbl = pol.label;
          if (!lbl) {
            const match = String(pol.id || "").match(/cuadra\s*(\d+[a-z]?)/i);
            if (match) lbl = match[1];
          }
          if (lbl) {
            badges.push({ cx: sumX / pts.length, cy: sumY / pts.length, lbl: String(lbl) });
          }
        }
      });

      // Dibujar círculos numerados encima
      badges.forEach(b => {
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = "#2563eb";
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.font = "900 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.lbl, b.cx, b.cy + 0.5);
      });

      // Escala métrica abajo a la izquierda
      const metrosPorPixel = 110800 / scale;
      const targetMetros = 65 * metrosPorPixel;
      let escalaMetros = 50;
      if (targetMetros > 350) escalaMetros = 500;
      else if (targetMetros > 175) escalaMetros = 200;
      else if (targetMetros > 75) escalaMetros = 100;
      else if (targetMetros > 35) escalaMetros = 50;
      else escalaMetros = 25;
      const escalaPix = Math.round((escalaMetros / 110800) * scale);
      const sx = innerX + 16;
      const sy = curY + croquisH - 14;

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + escalaPix, sy);
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx, sy + 4);
      ctx.moveTo(sx + escalaPix, sy - 4);
      ctx.lineTo(sx + escalaPix, sy + 4);
      ctx.stroke();
      ctx.font = "800 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#475569";
      ctx.textAlign = "center";
      ctx.fillText(`${escalaMetros} m`, sx + escalaPix / 2, sy - 8);

      // Brújula Norte arriba a la derecha
      const cxN = innerX + innerW - 28;
      const cyN = curY + 28;
      ctx.beginPath();
      ctx.arc(cxN, cyN, 15, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cxN, cyN - 11); ctx.lineTo(cxN + 4, cyN - 2); ctx.lineTo(cxN, cyN - 4); ctx.closePath(); ctx.fillStyle = "#dc2626"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cxN, cyN - 11); ctx.lineTo(cxN - 4, cyN - 2); ctx.lineTo(cxN, cyN - 4); ctx.closePath(); ctx.fillStyle = "#b91c1c"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cxN, cyN + 11); ctx.lineTo(cxN + 4, cyN + 2); ctx.lineTo(cxN, cyN + 4); ctx.closePath(); ctx.fillStyle = "#94a3b8"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cxN, cyN + 11); ctx.lineTo(cxN - 4, cyN + 2); ctx.lineTo(cxN, cyN + 4); ctx.closePath(); ctx.fillStyle = "#64748b"; ctx.fill();
      ctx.font = "900 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#dc2626";
      ctx.textAlign = "center";
      ctx.fillText("N", cxN, cyN - 14);
    }
    ctx.restore();

    // Borde del croquis
    trazarRectRedondeado(ctx, innerX, curY, innerW, croquisH, 10);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    curY += croquisH + 10;

    // 6. Fila de QR + Enlace directo
    trazarRectRedondeado(ctx, innerX, curY, innerW, qrRowH, 10);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    const qrX = innerX + 10;
    const qrY = curY + 5;
    if (estado.qrImage) {
      try {
        ctx.drawImage(estado.qrImage, qrX, qrY, 34, 34);
      } catch (e) {}
    } else {
      trazarRectRedondeado(ctx, qrX, qrY, 34, 34, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.font = "800 9px sans-serif";
      ctx.fillStyle = "#475569";
      ctx.textAlign = "center";
      ctx.fillText("QR", qrX + 17, qrY + 17);
    }

    ctx.textAlign = "left";
    ctx.font = "700 10.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("Mapa interactivo Congregación Rosario", qrX + 42, curY + 15);
    ctx.font = "600 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#64748b";
    ctx.fillText(String(estado.deepUrl || "").replace(/^https?:\/\//i, ""), qrX + 42, curY + 30);

    const btnIrW = 94;
    const btnIrX = innerX + innerW - btnIrW - 10;
    const btnIrY = curY + 9;
    trazarRectRedondeado(ctx, btnIrX, btnIrY, btnIrW, 26, 8);
    ctx.fillStyle = "#2563eb";
    ctx.fill();
    ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText("Ir a territorio", btnIrX + btnIrW / 2, btnIrY + 13.5);

    curY += qrRowH + 12;

    // 7. Tabla S-12: HISTORIAL DE ASIGNACIONES
    ctx.font = "900 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.fillText("HISTORIAL DE ASIGNACIONES (S‑12)", innerX, curY + 7);
    curY += 16;

    const col1W = Math.round(innerW * 0.44);
    const col2W = Math.round(innerW * 0.28);
    const col3W = innerW - col1W - col2W;

    // Cabecera de tabla
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(innerX, curY, innerW, tableHeaderH);
    ctx.font = "800 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText("CAPITÁN", innerX + 7, curY + 12.5);
    ctx.fillText("INICIO", innerX + col1W + 7, curY + 12.5);
    ctx.fillText("FINAL", innerX + col1W + col2W + 7, curY + 12.5);

    let rowY = curY + tableHeaderH;
    for (let i = 0; i < totalFilas; i++) {
      const esVacia = i >= filasDatos.length;
      if (!esVacia && i % 2 === 1) {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(innerX, rowY, innerW, rowH);
      }

      // Bordes verticales internos
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX + col1W, rowY);
      ctx.lineTo(innerX + col1W, rowY + rowH);
      ctx.moveTo(innerX + col1W + col2W, rowY);
      ctx.lineTo(innerX + col1W + col2W, rowY + rowH);
      ctx.stroke();

      // Borde inferior de fila
      ctx.save();
      if (esVacia) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#94a3b8";
      } else {
        ctx.strokeStyle = "#cbd5e1";
      }
      ctx.beginPath();
      ctx.moveTo(innerX, rowY + rowH);
      ctx.lineTo(innerX + innerW, rowY + rowH);
      ctx.stroke();
      ctx.restore();

      if (!esVacia) {
        const ciclo = filasDatos[i];
        ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#0f172a";
        ctx.textAlign = "left";
        ctx.fillText(ajustarTextoACabeza(ctx, ciclo.capitan || "Capitán", col1W - 12), innerX + 7, rowY + 12);

        ctx.font = "500 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#1e293b";
        ctx.fillText(String(ciclo.fechaInicio || ""), innerX + col1W + 7, rowY + 12);

        if (ciclo.completo) {
          ctx.fillText(String(ciclo.fechaFin || ""), innerX + col1W + col2W + 7, rowY + 12);
        } else {
          ctx.font = "700 11px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
          ctx.fillStyle = "#d97706";
          ctx.fillText("En progreso", innerX + col1W + col2W + 7, rowY + 12);
        }
      }

      rowY += rowH;
    }

    // Marco exterior de la tabla
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f172a";
    ctx.strokeRect(innerX, curY, innerW, tableH);

    curY += tableH + 14;

    // 8. Segunda línea horizontal
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    return canvas;
  }

  function generarPdfBlobDesdeCanvas(canvas) {
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.split(",")[1];
    const binStr = atob(base64);
    const jpegBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      jpegBytes[i] = binStr.charCodeAt(i);
    }

    const imgW = canvas.width;
    const imgH = canvas.height;
    const pageW = 612;
    const pageH = 792;
    const margin = 24;
    const scale = Math.min((pageW - margin * 2) / imgW, (pageH - margin * 2) / imgH);
    const drawW = +(imgW * scale).toFixed(2);
    const drawH = +(imgH * scale).toFixed(2);
    const posX = +((pageW - drawW) / 2).toFixed(2);
    const posY = +(pageH - margin - drawH).toFixed(2);

    const enc = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const offsets = [0];

    const pushBytes = (u8) => {
      chunks.push(u8);
      offset += u8.length;
    };
    const pushStr = (s) => pushBytes(enc.encode(s));

    pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

    offsets.push(offset);
    pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    offsets.push(offset);
    pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    offsets.push(offset);
    pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

    offsets.push(offset);
    pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
    pushBytes(jpegBytes);
    pushStr("\nendstream\nendobj\n");

    const contentStream = `q\n${drawW} 0 0 ${drawH} ${posX} ${posY} cm\n/Im0 Do\nQ\n`;
    offsets.push(offset);
    pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    const xrefPos = offset;
    pushStr(`xref\n0 6\n0000000000 65535 f \n`);
    for (let i = 1; i <= 5; i++) {
      pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    }
    pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    return new Blob(chunks, { type: "application/pdf" });
  }

  function descargarBlobArchivo(blob, nombreArchivo) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreArchivo;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 2500);
      return true;
    } catch (e) {
      return false;
    }
  }

  function mostrarModalPreviewImagenS12(dataUrl, numTLimpio, subtituloAviso) {
    const prev = document.getElementById("modalPreviewImgS12");
    if (prev) prev.remove();

    const ov = document.createElement("div");
    ov.id = "modalPreviewImgS12";
    ov.className = "terrosa-modal-overlay";
    ov.style.zIndex = "1000010";
    ov.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:420px; padding:16px; display:flex; flex-direction:column; gap:10px; max-height:90vh;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h3 style="margin:0; font-size:15.5px; font-weight:800; color:#0f172a;">Imagen Tarjeta S‑12 (T-${escaparTextoSeguro(numTLimpio)})</h3>
          <button type="button" id="btnCerrarPreviewImgS12" class="btn-icon-square">✕</button>
        </div>
        <p style="margin:0; font-size:12px; color:#475569; font-weight:600;">${escaparTextoSeguro(subtituloAviso || "Mantén presionada la imagen para guardarla o enviarla.")}</p>
        <div style="overflow-y:auto; border:1px solid #e2e8f0; border-radius:12px; background:#f8fafc; padding:6px;">
          <img src="${dataUrl}" alt="Tarjeta S-12" style="width:100%; height:auto; display:block; border-radius:8px;" />
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    const cerrar = () => { if (document.body.contains(ov)) ov.remove(); };
    ov.querySelector("#btnCerrarPreviewImgS12").onclick = cerrar;
    ov.onclick = (e) => { if (e.target === ov) cerrar(); };
  }

  // Modal Principal de la Tarjeta Oficial S-12 con Selector, Historial y Exportación a PDF/Impresión
  window.abrirModalTarjetaS12 = function (preTerritorioId) {
    window.reproducirSonidoClick("tap");

    // Eliminar cualquier modal S-12 previo para evitar duplicados
    document.querySelectorAll(".s12-modal-overlay").forEach(m => m.remove());

    // Determinar territorio inicial
    let tInicial = preTerritorioId;
    if (!tInicial && window.territorioActivo && window.territorioActivo._id) {
      tInicial = window.territorioActivo._id;
    }
    let numInicial = obtenerNumeroTerritorioLimpio(tInicial, tInicial);
    if (!numInicial || numInicial === "desconocido") numInicial = "1";

    const modal = document.createElement("div");
    modal.className = "s12-modal-overlay";
    modal.id = "modalTarjetaS12";

    modal.innerHTML = `
      <div class="s12-modal-container">
        <!-- Barra de herramientas superior (No se imprime) -->
        <div class="s12-modal-toolbar">
          <div class="s12-toolbar-left">
            <!-- Selector desplegable instantáneo (un solo toque sin botón aceptar) -->
            <div class="s12-custom-select-wrap" id="s12CustomSelectWrap">
              <button type="button" class="s12-select-trigger" id="s12SelectTrigger" title="Seleccionar territorio">
                <span id="s12SelectLabel">Territorio ${numInicial === 'negocios' ? 'Negocios' : numInicial}</span>
                <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor">
                  <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd"/>
                </svg>
              </button>
              <div class="s12-select-dropdown" id="s12SelectDropdown" style="display:none;">
                <div class="s12-select-search-box">
                  <input type="text" id="s12SelectSearchInput" placeholder="Escribe aquí..." autocomplete="off" />
                </div>
                <div class="s12-select-options-list" id="s12SelectOptionsList"></div>
              </div>
            </div>
            <!-- Select nativo sincronizado para accesibilidad/compatibilidad -->
            <select id="s12SelectTerritorio" style="display:none;" title="Seleccionar territorio">
              ${obtenerOpcionesTerritoriosDisponibles().map(op => `<option value="${op.val}">${op.label}</option>`).join("")}
            </select>
            <button type="button" id="s12BtnImprimir" class="s12-btn-print" title="Imprimir tarjeta o Guardar como archivo PDF">
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button type="button" id="s12BtnCompartir" class="s12-btn-share" title="Compartir tarjeta S-12 como imagen">
              <span>Compartir</span>
            </button>
          </div>
          <button type="button" id="s12BtnCerrar" class="btn-icon-square" title="Cerrar vista previa">✕</button>
        </div>

        <!-- Contenedor con scroll para la tarjeta en pantalla -->
        <div class="s12-modal-scroll">
          <div class="s12-card" id="tarjetaS12Card">
            <!-- Cabecera de la Tarjeta S-12 -->
            <div class="s12-header">
              <div class="s12-header-top">
                <span class="s12-cong-name">CONGREGACIÓN ROSARIO</span>
                <span class="s12-form-code">FORMULARIO S&#8209;12</span>
              </div>
              <div class="s12-title-row">
                <h2 class="s12-main-title">TARJETA DE TERRITORIO</h2>
                <div class="s12-terr-badge">
                  <span class="s12-badge-lbl">TERRITORIO</span>
                  <span class="s12-badge-num" id="s12BadgeNumero">#</span>
                </div>
              </div>
              <div class="s12-chips-row">
                <span class="s12-chip">Cuadras: <strong id="s12TotalCuadras">0</strong></span>
                <span class="s12-chip" id="s12ChipEstado">Sin trabajar</span>
              </div>
            </div>

            <!-- Primera línea horizontal -->
            <hr class="s12-hr" />

            <!-- Croquis Vectorial SVG -->
            <div class="s12-croquis-box" id="s12CroquisContainer"></div>

            <!-- Fila de QR y Enlace directo "Ir a territorio" -->
            <div class="s12-qr-action-row">
              <img id="s12QrImg" src="" alt="QR" class="s12-qr-mini" />
              <a id="s12BtnIrTerritorio" href="#" target="_blank" rel="noopener noreferrer" class="s12-btn-ir-territorio">
                <span>Ir a territorio</span>
              </a>
            </div>

            <!-- Sección de Historial de Asignaciones (Tabla S-12) -->
            <div class="s12-table-section">
              <div class="s12-table-header-title">
                <span>HISTORIAL DE ASIGNACIONES (S&#8209;12)</span>
              </div>
              <table class="s12-table">
                <thead>
                  <tr>
                    <th style="width: 44%;">Capitán</th>
                    <th style="width: 28%;">Inicio</th>
                    <th style="width: 28%;">Final</th>
                  </tr>
                </thead>
                <tbody id="s12TableBody"></tbody>
              </table>
            </div>

            <!-- Segunda línea horizontal -->
            <hr class="s12-hr" />
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const selectTerr = modal.querySelector("#s12SelectTerritorio");
    const btnImprimir = modal.querySelector("#s12BtnImprimir");
    const btnCompartir = modal.querySelector("#s12BtnCompartir");
    const btnCerrar = modal.querySelector("#s12BtnCerrar");

    const estadoActualS12 = {
      numTLimpio: numInicial,
      esNegocios: false,
      totalCuadras: 0,
      estadoTexto: "Sin trabajar",
      estadoBg: "#f1f5f9",
      estadoColor: "#475569",
      poligonos: [],
      deepUrl: "",
      qrImage: null,
      ciclosInvertidos: []
    };

    const cerrarModal = () => {
      window.reproducirSonidoClick("tap");
      if (document.body.contains(modal)) modal.remove();
    };

    btnCerrar.onclick = cerrarModal;
    modal.onclick = (e) => {
      if (e.target === modal) cerrarModal();
    };

    // Función reactiva para actualizar toda la tarjeta al cambiar de territorio
    const actualizarTarjeta = (targetId) => {
      const numTLimpio = obtenerNumeroTerritorioLimpio(targetId, targetId);
      const esNegocios = String(numTLimpio).toLowerCase().includes("negocios");

      estadoActualS12.numTLimpio = numTLimpio;
      estadoActualS12.esNegocios = esNegocios;

      // Actualizar select si es necesario
      if (selectTerr) {
        selectTerr.value = esNegocios ? "negocios" : numTLimpio;
      }
      const selectLabelEl = modal.querySelector("#s12SelectLabel");
      if (selectLabelEl) {
        selectLabelEl.textContent = esNegocios ? "Territorio Negocios" : `Territorio ${numTLimpio}`;
      }

      // 1. Número de territorio
      const badgeNumero = modal.querySelector("#s12BadgeNumero");
      if (badgeNumero) badgeNumero.textContent = esNegocios ? "NEGOCIOS" : numTLimpio;

      // 2. Extraer polígonos y contar cuadras predicables únicas
      const { poligonos } = obtenerPoligonosTerritorio(numTLimpio);
      const predUnicas = new Set();
      poligonos.forEach(p => {
        if (p.esPredicable) {
          predUnicas.add(String(p.id || p.label || ""));
        }
      });
      const totalPred = predUnicas.size;
      const totalCuadrasVal = totalPred || poligonos.length || 0;
      estadoActualS12.poligonos = poligonos;
      estadoActualS12.totalCuadras = totalCuadrasVal;

      const totalCuadrasEl = modal.querySelector("#s12TotalCuadras");
      if (totalCuadrasEl) totalCuadrasEl.textContent = totalCuadrasVal;

      // 3. Generar SVG Croquis
      const croquisBox = modal.querySelector("#s12CroquisContainer");
      if (croquisBox) {
        croquisBox.innerHTML = window.generarSvgCroquisTerritorio(numTLimpio, 600, 260);
      }

      // 4. URL de Deep Link y Código QR
      const deepUrl = `https://kokevazquez.github.io/TerriPubli/?t=${numTLimpio}`;
      estadoActualS12.deepUrl = deepUrl;
      estadoActualS12.qrImage = null;

      const btnIr = modal.querySelector("#s12BtnIrTerritorio");
      if (btnIr) {
        btnIr.href = deepUrl;
      }

      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=1&data=${encodeURIComponent(deepUrl)}`;
      const qrImg = modal.querySelector("#s12QrImg");
      if (qrImg) {
        qrImg.style.display = "";
        qrImg.src = qrSrc;
        qrImg.onerror = () => { qrImg.style.display = "none"; };
      }

      // Precargar QR limpio por CORS como DataURL para renderizado de imagen/PDF sin taint
      fetch(qrSrc, { mode: "cors" })
        .then(r => (r.ok ? r.blob() : null))
        .then(blob => {
          if (!blob) return;
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              if (estadoActualS12.deepUrl === deepUrl) {
                estadoActualS12.qrImage = img;
              }
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(blob);
        })
        .catch(() => {});

      // 5. Historial de Asignaciones desde LocalStorage
      const reportes = JSON.parse(localStorage.getItem("terrosa_reportes_pendientes") || "[]");
      const repsT = reportes.filter(r => {
        if (!perteneceAVersionActiva(r)) return false;
        const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
        return String(numR) === String(numTLimpio);
      });

      // Ordenar cronológicamente del más reciente a menor
      repsT.sort((a, b) => {
        const fa = parsearFechaReporte(a.fecha).fechaISO || "";
        const fb = parsearFechaReporte(b.fecha).fechaISO || "";
        return fb.localeCompare(fa);
      });

      // Chip de Estado según el periodo activo (año y mes seleccionado)
      const chipEstado = modal.querySelector("#s12ChipEstado");
      if (chipEstado) {
        const repsFiltrados = repsT.filter(r => reporteCumpleFiltroActivo(r));
        const periodoTexto = obtenerTextoPeriodoFiltro();
        if (repsFiltrados.length === 0) {
          estadoActualS12.estadoTexto = `Sin trabajar en ${periodoTexto}`;
          estadoActualS12.estadoBg = "#f1f5f9";
          estadoActualS12.estadoColor = "#475569";
        } else {
          // Contar cuadras trabajadas en el periodo
          const cuadrasHechasSet = new Set();
          repsFiltrados.forEach(r => {
            if (Array.isArray(r.cuadras)) {
              const numR = obtenerNumeroTerritorioLimpio(r.territorioId, r.territorioNumero);
              r.cuadras.forEach(cId => {
                obtenerVariantesIdCuadra(cId, numR).forEach(v => cuadrasHechasSet.add(v));
              });
            }
          });
          let trabajadas = 0;
          poligonos.forEach(p => {
            if (p.esPredicable) {
              const vars = obtenerVariantesIdCuadra(p.id, numTLimpio);
              if (p.label) obtenerVariantesIdCuadra(p.label, numTLimpio).forEach(v => vars.push(v));
              if (vars.some(v => cuadrasHechasSet.has(v))) trabajadas++;
            }
          });
          const totRef = totalPred || poligonos.length || 0;
          const completo = totRef > 0 && trabajadas >= totRef;
          if (completo) {
            estadoActualS12.estadoTexto = "Completado";
            estadoActualS12.estadoBg = "#dcfce7";
            estadoActualS12.estadoColor = "#166534";
          } else {
            estadoActualS12.estadoTexto = `Pendiente (${trabajadas}/${totRef})`;
            estadoActualS12.estadoBg = "#fef3c7";
            estadoActualS12.estadoColor = "#92400e";
          }
        }
        chipEstado.innerHTML = estadoActualS12.estadoTexto;
        chipEstado.style.background = estadoActualS12.estadoBg;
        chipEstado.style.color = estadoActualS12.estadoColor;
      }

      // Calcular ciclos de asignación completos S-12 (idéntico a la hoja oficial S-13)
      const ciclosS12 = calcularCiclosAsignacionS12(numTLimpio, reportes, totalPred);
      const ciclosInvertidos = ciclosS12.slice().reverse();
      estadoActualS12.ciclosInvertidos = ciclosInvertidos;

      // Llenar tabla S-12
      const tbody = modal.querySelector("#s12TableBody");
      if (tbody) {
        let rowsHtml = "";

        ciclosInvertidos.forEach(ciclo => {
          rowsHtml += `
            <tr>
              <td style="font-weight:700; color:#0f172a;">${escaparTextoSeguro(ciclo.capitan || "Capitán")}</td>
              <td>${ciclo.fechaInicio}</td>
              <td style="${ciclo.completo ? '' : 'color:#d97706; font-weight:700;'}">${ciclo.completo ? ciclo.fechaFin : "En progreso"}</td>
            </tr>
          `;
        });

        // Completar con renglones punteados en blanco para escritura manual cuando se imprima
        const filasVacias = Math.max(3, 6 - ciclosInvertidos.length);
        for (let i = 0; i < filasVacias; i++) {
          rowsHtml += `
            <tr class="s12-row-blank">
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
            </tr>
          `;
        }

        tbody.innerHTML = rowsHtml;
      }
    };

    // Cargar territorio seleccionado inicialmente
    actualizarTarjeta(numInicial);

    // Lógica del Selector Desplegable Instantáneo S-12 (sin requerir botón aceptar)
    const triggerSelect = modal.querySelector("#s12SelectTrigger");
    const dropdownSelect = modal.querySelector("#s12SelectDropdown");
    const searchInputSelect = modal.querySelector("#s12SelectSearchInput");
    const optionsListSelect = modal.querySelector("#s12SelectOptionsList");
    const selectLabel = modal.querySelector("#s12SelectLabel");

    const opcionesTerritorios = obtenerOpcionesTerritoriosDisponibles();

    function renderizarOpcionesDropdown(filtro = "") {
      if (!optionsListSelect) return;
      optionsListSelect.innerHTML = "";
      const f = filtro.trim().toLowerCase();
      const filtradas = opcionesTerritorios.filter(op => {
        if (!f) return true;
        return op.label.toLowerCase().includes(f) || op.val.toLowerCase().includes(f);
      });

      if (filtradas.length === 0) {
        const vacio = document.createElement("div");
        vacio.style.cssText = "padding:12px; font-size:12px; color:#94a3b8; text-align:center;";
        vacio.textContent = "No se encontraron territorios";
        optionsListSelect.appendChild(vacio);
        return;
      }

      const valActual = selectTerr ? selectTerr.value : numInicial;

      filtradas.forEach(op => {
        const item = document.createElement("div");
        item.className = `s12-dropdown-item ${String(op.val).toLowerCase() === String(valActual).toLowerCase() ? 'active' : ''}`;
        item.textContent = op.label;
        item.onclick = (e) => {
          e.stopPropagation();
          window.reproducirSonidoClick("tap");
          if (selectLabel) selectLabel.textContent = op.label;
          if (selectTerr) selectTerr.value = op.val;
          dropdownSelect.style.display = "none";
          actualizarTarjeta(op.val);
        };
        optionsListSelect.appendChild(item);
      });
    }

    renderizarOpcionesDropdown();

    if (optionsListSelect) {
      optionsListSelect.addEventListener("touchmove", (e) => {
        e.stopPropagation();
      }, { passive: true });
    }

    if (triggerSelect && dropdownSelect) {
      triggerSelect.onclick = (e) => {
        e.stopPropagation();
        window.reproducirSonidoClick("tap");
        const visible = dropdownSelect.style.display !== "none";
        dropdownSelect.style.display = visible ? "none" : "flex";
        if (!visible && searchInputSelect) {
          searchInputSelect.value = "";
          renderizarOpcionesDropdown();
          const esPantallaTactil = Boolean(window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches);
          if (!esPantallaTactil) {
            setTimeout(() => searchInputSelect.focus(), 60);
          }
        }
      };

      if (searchInputSelect) {
        searchInputSelect.oninput = (e) => {
          renderizarOpcionesDropdown(e.target.value);
        };
        searchInputSelect.onclick = (e) => e.stopPropagation();
      }

      modal.addEventListener("click", (e) => {
        if (!triggerSelect.contains(e.target) && !dropdownSelect.contains(e.target)) {
          dropdownSelect.style.display = "none";
        }
      });
    }

    // Evento selector de territorio nativo (compatibilidad)
    if (selectTerr) {
      selectTerr.onchange = (e) => {
        window.reproducirSonidoClick("tap");
        actualizarTarjeta(e.target.value);
      };
    }

    async function exportarTarjetaS12ComoPdfFallback() {
      const numLimpio = estadoActualS12.numTLimpio || numInicial;
      const nombrePdf = `Tarjeta_S12_Territorio_${numLimpio}.pdf`;
      const canvas = generarCanvasTarjetaS12(estadoActualS12);
      const pdfBlob = generarPdfBlobDesdeCanvas(canvas);

      if (window.TerRosaAndroid && typeof window.TerRosaAndroid.savePdf === "function") {
        const reader = new FileReader();
        reader.onload = () => {
          window.TerRosaAndroid.savePdf(String(reader.result || ""), nombrePdf);
        };
        reader.readAsDataURL(pdfBlob);
        return;
      }

      if (navigator.canShare && typeof File !== "undefined") {
        try {
          const pdfFile = new File([pdfBlob], nombrePdf, { type: "application/pdf" });
          if (navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({
              files: [pdfFile],
              title: `Tarjeta S-12 • Territorio ${numLimpio}`
            });
            return;
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }

      descargarBlobArchivo(pdfBlob, nombrePdf);
      if (/; wv\)/i.test(navigator.userAgent)) {
        mostrarModalPreviewImagenS12(
          canvas.toDataURL("image/png"),
          numLimpio,
          "Tu versión actual de la app no permite abrir el diálogo de impresión. Mantén presionada la imagen para guardarla o abre la web en Chrome."
        );
      } else {
        mostrarToastDiscreto("Archivo PDF descargado");
      }
    }

    // Botón Imprimir / Guardar como PDF (compatible con Android WebView, iOS, PWA y PC)
    if (btnImprimir) {
      btnImprimir.onclick = async () => {
        window.reproducirSonidoClick("tap");
        const numLimpio = estadoActualS12.numTLimpio || numInicial;

        // 1. Bridge nativo Android PrintManager (si la APK está actualizada)
        if (window.TerRosaAndroid && typeof window.TerRosaAndroid.printPage === "function") {
          window.TerRosaAndroid.printPage(`Tarjeta_S12_Territorio_${numLimpio}`);
          return;
        }

        // 2. Android WebView sin bridge actualizado: window.print() no hace nada en WebView
        if (/; wv\)/i.test(navigator.userAgent)) {
          await exportarTarjetaS12ComoPdfFallback();
          return;
        }

        // 3. Navegador / PWA: intentar window.print() y detectar si fue ignorado
        let printInvocado = false;
        const onBeforePrint = () => { printInvocado = true; };
        window.addEventListener("beforeprint", onBeforePrint, { once: true });

        const t0 = Date.now();
        try {
          window.print();
        } catch (err) { }
        const dt = Date.now() - t0;

        setTimeout(async () => {
          window.removeEventListener("beforeprint", onBeforePrint);
          if (!printInvocado && dt < 150) {
            await exportarTarjetaS12ComoPdfFallback();
          }
        }, 450);
      };
    }

    // Botón Compartir: genera la tarjeta S-12 como imagen PNG y la comparte directamente
    if (btnCompartir) {
      btnCompartir.onclick = async () => {
        window.reproducirSonidoClick("tap");
        const spanBtn = btnCompartir.querySelector("span");
        const txtOrig = spanBtn ? spanBtn.textContent : "Compartir";
        btnCompartir.disabled = true;
        if (spanBtn) spanBtn.textContent = "Generando...";

        try {
          const numLimpio = estadoActualS12.numTLimpio || numInicial;
          const nomTerr = estadoActualS12.esNegocios ? "Negocios" : numLimpio;
          const deepUrl = estadoActualS12.deepUrl || `https://kokevazquez.github.io/TerriPubli/?t=${numLimpio}`;
          const textoShare = `Tarjeta S-12: Territorio ${nomTerr} — Congregación Rosario\n${deepUrl}`;
          const nombreImg = `Tarjeta_S12_Territorio_${numLimpio}.png`;

          const canvas = generarCanvasTarjetaS12(estadoActualS12);
          const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
          const dataUrl = canvas.toDataURL("image/png");

          // 1. Bridge nativo Android (Intent.ACTION_SEND con image/png)
          if (window.TerRosaAndroid && typeof window.TerRosaAndroid.shareImage === "function") {
            window.TerRosaAndroid.shareImage(dataUrl, nombreImg, `Tarjeta S-12 • Territorio ${nomTerr}`, textoShare);
            return;
          }

          // 2. Web Share API con archivos (WhatsApp / Android Chrome / iOS Safari)
          if (pngBlob && navigator.canShare && typeof File !== "undefined") {
            const imgFile = new File([pngBlob], nombreImg, { type: "image/png" });
            if (navigator.canShare({ files: [imgFile] })) {
              try {
                await navigator.share({
                  files: [imgFile],
                  title: `Tarjeta S-12 • Territorio ${nomTerr}`,
                  text: textoShare
                });
                return;
              } catch (err) {
                if (err && err.name === "AbortError") return;
              }
            }
          }

          // 3. Fallback: descargar PNG (PC) o mostrar vista previa en WebView antiguo
          if (/; wv\)/i.test(navigator.userAgent)) {
            mostrarModalPreviewImagenS12(
              dataUrl,
              numLimpio,
              "Mantén presionada la imagen para guardarla o compartirla por WhatsApp."
            );
          } else if (pngBlob) {
            descargarBlobArchivo(pngBlob, nombreImg);
            mostrarToastDiscreto("Imagen S-12 descargada");
          }
        } catch (err) {
          console.warn("Error generando imagen S-12:", err);
          mostrarToastDiscreto("No se pudo generar la imagen S-12");
        } finally {
          btnCompartir.disabled = false;
          if (spanBtn) spanBtn.textContent = txtOrig;
        }
      };
    }
  };

  // Sincronizar --vvh con visualViewport para que el teclado de iPhone/Android no tape botones de Guardar
  if (window.visualViewport) {
    const actualizarAlturaViewport = () => {
      const vvh = Math.round(window.visualViewport.height);
      document.documentElement.style.setProperty("--vvh", `${vvh}px`);
      const tecladoAbierto = vvh < window.innerHeight * 0.82;
      document.body.classList.toggle("teclado-abierto", tecladoAbierto);
    };
    window.visualViewport.addEventListener("resize", actualizarAlturaViewport);
    window.visualViewport.addEventListener("scroll", actualizarAlturaViewport);
    actualizarAlturaViewport();
  }

  // Ajustar modales y enfocar inputs automáticamente cuando se abre el teclado virtual en móvil
  document.addEventListener("focusin", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) {
      const card = e.target.closest(".terrosa-modal-card, .s12-modal-container");
      if (card) {
        setTimeout(() => {
          try {
            e.target.scrollIntoView({ behavior: "smooth", block: "nearest" });
          } catch (err) { }
        }, 180);
      }
    }
  });

  // 16. Sonido táctil en barras y selectores principales (evitando duplicar en modales que tienen su propio sonido)
  document.addEventListener("click", (e) => {
    if (e.target.closest(".terrosa-modal-overlay")) return;
    const btn = e.target.closest(".pill-btn, .custom-select .selected, .options li, .filtro-pildora-btn, .filtro-fecha-btn-limpiar, #menuContextual button");
    if (btn && typeof window.reproducirSonidoClick === "function") {
      window.reproducirSonidoClick("tap");
    }
  }, true);

  // Auto-inicialización garantizada de eventos y botones
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (typeof window.inicializarModuloCapitan === "function") {
        window.inicializarModuloCapitan();
      }
    });
  } else {
    if (typeof window.inicializarModuloCapitan === "function") {
      window.inicializarModuloCapitan();
    }
  }

})();



window.abrirModalGestionarCapitanes = function () {
  const prev = document.getElementById("modalGestionarCapitanes");
  if (prev) prev.remove();

  const modal = document.createElement("div");
  modal.id = "modalGestionarCapitanes";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000009";
  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:360px; max-height:82vh; display:flex; flex-direction:column; padding:20px 18px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a;">Capitanes</h3>
        <button id="btnCerrarGestCapX" class="btn-icon-square">✕</button>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:12px;">
        <input type="text" id="inputNuevoCapitanNombre" placeholder="Nombre del capitán..." style="
          flex:1; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 12px; font-size:14px; outline:none; background:#f8fafc;
        "/>
        <button id="btnAgregarNuevoCapitan" style="
          height:38px; padding:0 14px; border:none; border-radius:12px; background:#2563eb; color:#fff; font-weight:800; font-size:13px; cursor:pointer;
        ">Agregar</button>
      </div>
      <div id="listaCapitanesGestion" style="overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:6px;"></div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector("#btnCerrarGestCapX").onclick = () => modal.remove();
  const input = modal.querySelector("#inputNuevoCapitanNombre");
  const cont = modal.querySelector("#listaCapitanesGestion");

  const render = () => {
    const rawExtras = localStorage.getItem("terrosa_capitanes_extra");
    const extras = rawExtras ? JSON.parse(rawExtras) : [];
    const extrasSet = new Set(extras.map(x => String(x).toLowerCase().trim()));
    cont.innerHTML = "";
    const todos = [...extras.slice().reverse()];
    if (todos.length === 0) {
      cont.innerHTML = `<div style="font-size:12.5px; color:#64748b; text-align:center; padding:16px 8px;">Aún no has agregado capitanes extra. También puedes agregarlos directo al escribir su nombre en Reportar Territorios.</div>`;
      return;
    }
    todos.forEach(nom => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid #e2e8f0; border-radius:10px; font-size:13.5px; font-weight:700;";
      row.innerHTML = `<span>${String(nom).replace(/</g, "&lt;")}</span>`;
      if (extrasSet.has(String(nom).toLowerCase().trim())) {
        const del = document.createElement("button");
        del.textContent = "Quitar";
        del.style.cssText = "background:#fee2e2; color:#dc2626; border:none; border-radius:8px; padding:4px 9px; font-size:11.5px; font-weight:700; cursor:pointer;";
        del.onclick = () => {
          window.eliminarCapitanExtra(nom);
          render();
        };
        row.appendChild(del);
      }
      cont.appendChild(row);
    });
  };
  render();

  const agregar = () => {
    const val = (input.value || "").trim();
    if (!val) return;
    window.agregarCapitanLista(val);
    input.value = "";
    render();
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto(`Capitán "${val}" agregado`);
    }
  };
  modal.querySelector("#btnAgregarNuevoCapitan").onclick = agregar;
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") agregar(); });
};
