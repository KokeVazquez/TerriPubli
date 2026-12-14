// ==============================================================================================================================
// === SINCRONIZACIÓN EN LA NUBE (SUPABASE) POR USUARIO + CASAS MARCADAS COMPARTIDAS ===
// ==============================================================================================================================
(function () {
  const SUPABASE_URL = "https://foutolmovtprmnhbsuvg.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t1TvjmzrqGbdbnZ8dOqVtg_hrp9ZtKf";
  const KEY_SYNC_QUEUE = "terrosa_supabase_sync_queue";

  let sincronizando = false;

  window.normalizarUserKeyNube = function (nombre) {
    return String(nombre || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  };

  window.obtenerUsuarioNube = function () {
    const nombrePub = (localStorage.getItem("terrosa_nombre_publicador") || "").trim();
    const nombreCap = (localStorage.getItem("terrosa_capitan_nombre") || "").trim();
    const nombre = nombrePub || nombreCap;
    if (!nombre) return null;
    const userKey = window.normalizarUserKeyNube(nombre);
    if (!userKey) return null;
    return { nombre, userKey };
  };

  async function supaRequest(path, options = {}) {
    const headers = Object.assign({
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json"
    }, options.headers || {});

    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, Object.assign({}, options, { headers }));
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Supabase ${res.status}: ${txt}`);
    }
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      return await res.json();
    }
    return null;
  }

  function leerColaPendiente() {
    try {
      const raw = localStorage.getItem(KEY_SYNC_QUEUE);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function guardarColaPendiente(cola) {
    try {
      localStorage.setItem(KEY_SYNC_QUEUE, JSON.stringify(cola || []));
    } catch (e) {}
  }

  function encolarOperacion(op) {
    const cola = leerColaPendiente();
    cola.push(op);
    guardarColaPendiente(cola);
  }

  async function ejecutarOperacion(op) {
    if (!op || !op.tabla) return;
    await supaRequest(op.tabla, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(op.payload)
    });
  }

  async function procesarColaPendiente() {
    if (!navigator.onLine) return;
    const cola = leerColaPendiente();
    if (cola.length === 0) return;
    const restantes = [];
    for (let i = 0; i < cola.length; i++) {
      try {
        await ejecutarOperacion(cola[i]);
      } catch (e) {
        restantes.push(cola[i]);
      }
    }
    guardarColaPendiente(restantes);
  }

  async function enviarOEncolar(tabla, payload) {
    const op = { tabla, payload };
    if (!navigator.onLine) {
      encolarOperacion(op);
      return;
    }
    try {
      await ejecutarOperacion(op);
    } catch (e) {
      encolarOperacion(op);
    }
  }

  window.registrarUsuarioNube = async function (nombre) {
    const userKey = window.normalizarUserKeyNube(nombre);
    if (!userKey) return;
    await enviarOEncolar("terrosa_usuarios", {
      user_key: userKey,
      nombre_completo: String(nombre).trim(),
      updated_at: new Date().toISOString()
    });
  };

  window.subirRevisitaNube = function (revisita) {
    const u = window.obtenerUsuarioNube();
    if (!u || !revisita || !revisita.id) return;
    enviarOEncolar("terrosa_revisitas", {
      id: revisita.id,
      user_key: u.userKey,
      data: revisita,
      deleted: false,
      updated_at: new Date().toISOString()
    });
  };

  window.eliminarRevisitaNube = function (revisitaId) {
    const u = window.obtenerUsuarioNube();
    if (!u || !revisitaId) return;
    enviarOEncolar("terrosa_revisitas", {
      id: revisitaId,
      user_key: u.userKey,
      data: {},
      deleted: true,
      updated_at: new Date().toISOString()
    });
  };

  window.subirNotasCuadraNube = function (territorioId, notasObj) {
    const u = window.obtenerUsuarioNube();
    if (!u || !territorioId) return;
    enviarOEncolar("terrosa_notas_cuadras", {
      id: `${u.userKey}__${territorioId}`,
      user_key: u.userKey,
      territorio_id: territorioId,
      data: notasObj || {},
      updated_at: new Date().toISOString()
    });
  };

  window.subirCasaMarcadaNube = function (casa) {
    if (!casa || !casa.id) return;
    const u = window.obtenerUsuarioNube();
    enviarOEncolar("terrosa_casas_marcadas", {
      id: casa.id,
      data: casa,
      creado_por: u ? u.nombre : "",
      deleted: false,
      updated_at: new Date().toISOString()
    });
  };

  window.eliminarCasaMarcadaNube = function (casaId) {
    if (!casaId) return;
    const u = window.obtenerUsuarioNube();
    enviarOEncolar("terrosa_casas_marcadas", {
      id: casaId,
      data: {},
      creado_por: u ? u.nombre : "",
      deleted: true,
      updated_at: new Date().toISOString()
    });
  };

  async function syncRevisitas(u) {
    const remotas = await supaRequest(`terrosa_revisitas?user_key=eq.${encodeURIComponent(u.userKey)}&select=id,data,deleted,updated_at`);
    const locales = typeof window.obtenerRevisitasLocales === "function" ? window.obtenerRevisitasLocales() : [];

    const mapaLocal = new Map(locales.map(r => [r.id, r]));
    const mapaRemoto = new Map((remotas || []).map(r => [r.id, r]));
    const fusion = [];

    // 1. Procesar las que existen en la nube
    mapaRemoto.forEach((rem, id) => {
      if (rem.deleted) {
        // Eliminada en la nube: no mantener localmente
        mapaLocal.delete(id);
        return;
      }
      const loc = mapaLocal.get(id);
      if (!loc) {
        if (rem.data && rem.data.id) fusion.push(rem.data);
      } else {
        const locTs = new Date(loc.ultimaActualizacion || loc.fechaCreacion || 0).getTime() || 0;
        const remTs = new Date(rem.updated_at || rem.data?.ultimaActualizacion || 0).getTime() || 0;
        if (locTs > remTs + 1500) {
          fusion.push(loc);
          window.subirRevisitaNube(loc);
        } else {
          fusion.push(rem.data);
        }
        mapaLocal.delete(id);
      }
    });

    // 2. Subir las locales que aún no están en la nube
    mapaLocal.forEach((loc) => {
      if (loc && loc.id) {
        fusion.push(loc);
        window.subirRevisitaNube(loc);
      }
    });

    localStorage.setItem("terrosa_revisitas_data", JSON.stringify(fusion));
  }

  async function syncNotasCuadras(u) {
    const remotas = await supaRequest(`terrosa_notas_cuadras?user_key=eq.${encodeURIComponent(u.userKey)}&select=territorio_id,data`);
    const remotasPorTerr = new Map();
    (remotas || []).forEach(r => {
      if (r && r.territorio_id && r.data) {
        remotasPorTerr.set(r.territorio_id, r.data);
      }
    });

    // Fusionar remotas hacia local
    remotasPorTerr.forEach((remObj, tId) => {
      const key = `${tId}_notas`;
      let locObj = {};
      try { locObj = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) {}

      const merged = Object.assign({}, remObj);
      Object.keys(locObj).forEach(cuadraId => {
        const arrLoc = Array.isArray(locObj[cuadraId]) ? locObj[cuadraId] : [];
        const arrRem = Array.isArray(merged[cuadraId]) ? merged[cuadraId] : [];
        const combinado = [...arrRem];
        arrLoc.forEach(item => {
          const s = typeof item === "string" ? item : JSON.stringify(item);
          if (!combinado.some(x => (typeof x === "string" ? x : JSON.stringify(x)) === s)) {
            combinado.push(item);
          }
        });
        if (combinado.length > 0) merged[cuadraId] = combinado;
      });
      localStorage.setItem(key, JSON.stringify(merged));
    });

    // Subir notas locales de territorios que aún no están en la nube
    Object.keys(localStorage).forEach(k => {
      if (k.endsWith("_notas")) {
        const tId = k.slice(0, -6);
        if (!remotasPorTerr.has(tId)) {
          try {
            const val = JSON.parse(localStorage.getItem(k) || "{}");
            if (val && Object.keys(val).length > 0) {
              window.subirNotasCuadraNube(tId, val);
            }
          } catch (e) {}
        }
      }
    });
  }

  async function syncCasasMarcadas() {
    const remotas = await supaRequest("terrosa_casas_marcadas?select=id,data,deleted");
    const locales = typeof window.obtenerCasasMarcadas === "function" ? window.obtenerCasasMarcadas() : [];

    const mapaLocal = new Map(locales.map(c => [c.id, c]));
    const mapaRemoto = new Map((remotas || []).map(c => [c.id, c]));
    const fusion = [];

    mapaRemoto.forEach((rem, id) => {
      if (rem.deleted) {
        mapaLocal.delete(id);
        return;
      }
      if (rem.data && rem.data.id) {
        fusion.push(rem.data);
      }
      mapaLocal.delete(id);
    });

    mapaLocal.forEach((loc) => {
      if (loc && loc.id) {
        fusion.push(loc);
        window.subirCasaMarcadaNube(loc);
      }
    });

    localStorage.setItem("terrosa_casas_marcadas", JSON.stringify(fusion));
  }

  window.sincronizarTodoConNube = async function (silencioso = true) {
    if (sincronizando || !navigator.onLine) return;
    sincronizando = true;
    try {
      await procesarColaPendiente();
      const u = window.obtenerUsuarioNube();
      if (u) {
        await window.registrarUsuarioNube(u.nombre);
        await syncRevisitas(u);
        await syncNotasCuadras(u);
      }
      await syncCasasMarcadas();

      if (typeof window.refrescarIndicadoresNotas === "function") {
        window.refrescarIndicadoresNotas();
      }
      if (typeof window.verificarAlarmaRevisitasHoy === "function") {
        window.verificarAlarmaRevisitasHoy();
      }
      if (!silencioso && typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto("Datos sincronizados con la nube");
      }
    } catch (e) {
      // Silencioso en caso de fallo de red
    } finally {
      sincronizando = false;
    }
  };

  window.abrirModalCambiarUsuario = function () {
    const prev = document.getElementById("modalCambiarUsuarioNube");
    if (prev) prev.remove();

    const actual = window.obtenerUsuarioNube();
    const modal = document.createElement("div");
    modal.id = "modalCambiarUsuarioNube";
    modal.className = "terrosa-modal-overlay";
    modal.style.zIndex = "1000005";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:345px; padding:22px 20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h3 style="margin:0; font-size:17.5px; font-weight:800; color:#0f172a;">Tu cuenta TerRosa</h3>
          <button id="cerrarModalUsuarioX" class="btn-icon-square">✕</button>
        </div>
        <p style="font-size:12.5px; color:#64748b; margin:0 0 12px 0;">
          Tus revisitas y notas se guardan de forma privada bajo tu nombre completo.
        </p>
        <input type="text" id="inputCambiarUsuarioNombre" value="${actual ? actual.nombre.replace(/"/g, '&quot;') : ''}" placeholder="Nombre completo" autocomplete="name" style="
          width:100%; padding:11px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14.5px; font-weight:700; color:#0f172a; box-sizing:border-box; margin-bottom:14px; outline:none; font-family:inherit;
        "/>
        <div style="display:flex; gap:8px;">
          <button id="btnCancelarCambioUsuario" style="flex:1; background:#f1f5f9; border:none; border-radius:12px; color:#475569; font-weight:700; padding:11px; font-size:13.5px; cursor:pointer;">Cancelar</button>
          <button id="btnGuardarCambioUsuario" style="flex:1; background:linear-gradient(135deg,#1a73e8,#1557b0); border:none; border-radius:12px; color:#fff; font-weight:800; padding:11px; font-size:13.5px; cursor:pointer;">Entrar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const cerrar = () => { if (document.body.contains(modal)) modal.remove(); };
    modal.querySelector("#cerrarModalUsuarioX").onclick = cerrar;
    modal.querySelector("#btnCancelarCambioUsuario").onclick = cerrar;

    const input = modal.querySelector("#inputCambiarUsuarioNombre");
    setTimeout(() => input.focus(), 60);

    const aplicar = async () => {
      const nuevo = (input.value || "").trim();
      if (!nuevo || nuevo.split(/\s+/).length < 2) {
        if (typeof window.mostrarToastDiscreto === "function") {
          window.mostrarToastDiscreto("Escribe tu nombre completo");
        }
        return;
      }
      const nuevoKey = window.normalizarUserKeyNube(nuevo);
      const cambioDeUsuario = !actual || actual.userKey !== nuevoKey;

      if (cambioDeUsuario) {
        // Limpiar datos privados del usuario anterior en este dispositivo (las casas marcadas compartidas se mantienen)
        localStorage.removeItem("terrosa_revisitas_data");
        Object.keys(localStorage).forEach(k => {
          if (k.endsWith("_notas")) localStorage.removeItem(k);
        });
      }

      localStorage.setItem("terrosa_nombre_publicador", nuevo);
      if (typeof window.actualizarLabelUsuarioMenu === "function") window.actualizarLabelUsuarioMenu();
      cerrar();
      await window.sincronizarTodoConNube(false);
    };

    modal.querySelector("#btnGuardarCambioUsuario").onclick = aplicar;
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") aplicar(); });
  };

  window.addEventListener("online", () => {
    window.sincronizarTodoConNube(true);
  });

  window.addEventListener("load", () => {
    setTimeout(() => {
      window.sincronizarTodoConNube(true);
    }, 1800);
  });
})();
