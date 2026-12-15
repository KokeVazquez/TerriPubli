// ==============================================================================================================================
// === GESTIÓN DE REVISITAS Y NOTAS ===
// === Módulo completo de Revisitas personales, historial de visitas, proximidad GPS y notas ===
// ==============================================================================================================================

let notasMostradas = localStorage.getItem("terrosa_notas_visibles") !== "false";
const KEY_REVISITAS = "terrosa_revisitas_data";
const KEY_CASAS_MARCADAS = "terrosa_casas_marcadas";

window.getNotasMostradas = function () {
  return notasMostradas;
};

window.toggleVisibilidadNotasMapa = function () {
  notasMostradas = !notasMostradas;
  localStorage.setItem("terrosa_notas_visibles", notasMostradas);
  if (typeof window.refrescarIndicadoresNotas === "function") {
    window.refrescarIndicadoresNotas();
  }
  if (typeof window.mostrarToastDiscreto === "function") {
    window.mostrarToastDiscreto(notasMostradas ? "Notas visibles en el mapa" : "Notas ocultadas del mapa");
  }
};

window.obtenerCasasMarcadas = function () {
  try {
    const raw = localStorage.getItem(KEY_CASAS_MARCADAS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

function guardarCasasMarcadas(lista) {
  try {
    localStorage.setItem(KEY_CASAS_MARCADAS, JSON.stringify(lista || []));
  } catch (e) {}
}

// --------------------------------------------------------------------------------------
// Sistema Centralizado de Notificaciones Toasts y Modales de Confirmación
// (Sustituye completamente los alerts y confirms nativos de "kokevazquez dice")
// --------------------------------------------------------------------------------------
window.mostrarToastDiscreto = function (mensaje, icono = "", duracion = 2700) {
  const prev = document.getElementById("toastDiscretoGlobal");
  if (prev) prev.remove();

  const limpio = String(mensaje || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}\u{23F0}-\u{23FF}\u{FE0F}]/gu, "").trim();

  const toast = document.createElement("div");
  toast.id = "toastDiscretoGlobal";
  toast.className = "terrosa-toast-discreto";
  toast.innerHTML = `
    <span style="width:7px; height:7px; border-radius:50%; background:#38bdf8; flex-shrink:0;"></span>
    <span style="overflow:hidden; text-overflow:ellipsis;">${escaparTexto(limpio)}</span>
  `;
  document.body.appendChild(toast);

  // Animación de entrada
  setTimeout(() => {
    toast.classList.add("mostrar");
  }, 15);

  // Animación de salida
  setTimeout(() => {
    toast.classList.remove("mostrar");
    setTimeout(() => {
      if (document.body.contains(toast)) document.body.removeChild(toast);
    }, 240);
  }, duracion);
};

window.mostrarConfirmacionModal = function ({
  titulo = "¿Estás seguro?",
  mensaje = "",
  icono = "",
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  peligro = true,
  onConfirm,
  onCancel
}) {
  const prev = document.getElementById("modalConfirmacionGlobal");
  if (prev) prev.remove();

  const modal = document.createElement("div");
  modal.id = "modalConfirmacionGlobal";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000005";

  const svgBadge = peligro
    ? `<div style="width:40px; height:40px; border-radius:50%; background:#fee2e2; color:#dc2626; display:flex; align-items:center; justify-content:center; margin:0 auto 10px;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></div>`
    : `<div style="width:40px; height:40px; border-radius:50%; background:#dbeafe; color:#2563eb; display:flex; align-items:center; justify-content:center; margin:0 auto 10px;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>`;

  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:320px; padding:22px 20px; text-align:center;">
      ${svgBadge}
      <h3 style="margin:0 0 6px 0; font-size:17.5px; font-weight:800; color:#0f172a;">${escaparTexto(titulo)}</h3>
      <p style="margin:0 0 18px 0; font-size:13.5px; color:#64748b; line-height:1.4;">${escaparTexto(mensaje)}</p>
      <div style="display:flex; gap:8px;">
        <button id="btnCancelConfirmModal" style="flex:1; height:42px; border-radius:12px; border:1px solid #cbd5e1; background:#f1f5f9; color:#475569; font-weight:700; font-size:13.5px; cursor:pointer; outline:none;">
          ${escaparTexto(textoCancelar)}
        </button>
        <button id="btnAcceptConfirmModal" style="flex:1; height:42px; border-radius:12px; border:none; background:${peligro ? '#dc2626' : '#2563eb'}; color:#ffffff; font-weight:800; font-size:13.5px; cursor:pointer; outline:none; box-shadow:0 3px 10px ${peligro ? 'rgba(220,38,38,0.25)' : 'rgba(37,99,235,0.25)'};">
          ${escaparTexto(textoConfirmar)}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCancelConfirmModal").onclick = () => {
    cerrar();
    if (onCancel) onCancel();
  };

  modal.querySelector("#btnAcceptConfirmModal").onclick = () => {
    cerrar();
    if (onConfirm) onConfirm();
  };

  modal.onclick = (e) => {
    if (e.target === modal) {
      cerrar();
      if (onCancel) onCancel();
    }
  };
};

// --------------------------------------------------------------------------------------
// Utilidades de Datos de Revisitas (100% locales en el dispositivo del publicador)
// --------------------------------------------------------------------------------------
window.obtenerRevisitasLocales = function () {
  try {
    return JSON.parse(localStorage.getItem(KEY_REVISITAS) || "[]");
  } catch (e) {
    return [];
  }
};

window.guardarRevisitasLocales = function (arr) {
  try {
    localStorage.setItem(KEY_REVISITAS, JSON.stringify(arr));
  } catch (e) {}
  if (typeof window.refrescarIndicadoresNotas === "function") {
    window.refrescarIndicadoresNotas();
  }
  if (typeof window.actualizarBadgeAlarmaRevisitas === "function") {
    window.actualizarBadgeAlarmaRevisitas();
  }
};

function sumarDiasISO(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatearFechaNatural(iso) {
  if (!iso) return "";
  const hoy = obtenerFechaLocalISO();
  const [y1, m1, d1] = hoy.split("-").map(Number);
  const [y2, m2, d2] = iso.split("-").map(Number);
  if (!y2 || !m2 || !d2) return iso;
  const tHoy = new Date(y1, m1 - 1, d1).getTime();
  const tObj = new Date(y2, m2 - 1, d2).getTime();
  const diff = Math.round((tObj - tHoy) / 86400000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff > 1 && diff <= 7) return `En ${diff} días`;
  if (diff === -1) return "Ayer (atrasada)";
  if (diff < -1) return `Hace ${Math.abs(diff)} días (atrasada)`;
  try {
    return new Date(y2, m2 - 1, d2).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  } catch (e) {
    return iso;
  }
}

window.actualizarBadgeAlarmaRevisitas = function () {
  const btn = document.getElementById("btnMostrarTodasNotas");
  if (!btn) return;
  const hoy = obtenerFechaLocalISO();
  const pendientesHoy = (window.obtenerRevisitasLocales() || []).filter(r => r.fechaProxima && r.fechaProxima <= hoy).length;

  let badge = btn.querySelector(".badge-alarma-revisitas");
  if (pendientesHoy > 0) {
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "badge-alarma-revisitas";
      badge.style.cssText = "background:#dc2626; color:#fff; font-size:10px; font-weight:800; border-radius:999px; padding:1px 5px; margin-left:3px; line-height:1.2;";
      btn.appendChild(badge);
    }
    badge.textContent = String(pendientesHoy);
  } else if (badge) {
    badge.remove();
  }
};

window.verificarAlarmaRevisitasHoy = function () {
  window.actualizarBadgeAlarmaRevisitas();
  const hoy = obtenerFechaLocalISO();
  if (localStorage.getItem("terrosa_alarma_rev_fecha") === hoy) return;
  const pendientes = (window.obtenerRevisitasLocales() || []).filter(r => r.fechaProxima && r.fechaProxima <= hoy);
  if (pendientes.length === 0) return;
  localStorage.setItem("terrosa_alarma_rev_fecha", hoy);

  if (document.getElementById("bannerAlarmaRevisitasHoy")) return;
  const banner = document.createElement("div");
  banner.id = "bannerAlarmaRevisitasHoy";
  banner.style.cssText = `
    position: fixed;
    left: 50%;
    bottom: calc(82px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    z-index: 1000003;
    background: #0f172a;
    color: #ffffff;
    padding: 9px 12px;
    border-radius: 999px;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.34);
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: calc(100vw - 24px);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;
  const txt = pendientes.length === 1 ? "Tienes 1 revisita para hoy" : `Tienes ${pendientes.length} revisitas para hoy`;
  banner.innerHTML = `
    <span style="width:8px; height:8px; border-radius:50%; background:#f59e0b; flex-shrink:0;"></span>
    <span style="font-size:12.5px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${txt}</span>
    <button type="button" id="btnVerAlarmaRevHoy" style="
      background:#2563eb; color:#fff; border:none; border-radius:999px;
      padding:5px 11px; font-size:11.5px; font-weight:800; cursor:pointer; white-space:nowrap;
    ">Ver</button>
    <button type="button" id="btnCerrarAlarmaRevHoy" style="
      background:#1e293b; color:#cbd5e1; border:none; border-radius:50%;
      width:24px; height:24px; font-weight:800; cursor:pointer; flex-shrink:0;
    ">✕</button>
  `;
  document.body.appendChild(banner);
  banner.querySelector("#btnVerAlarmaRevHoy").onclick = () => {
    banner.remove();
    abrirModalTodasNotas("hoy");
  };
  banner.querySelector("#btnCerrarAlarmaRevHoy").onclick = () => banner.remove();
};

// --------------------------------------------------------------------------------------
// Indicadores en el Mapa con Clic Interactivo
// (Al picarle al icono muestra la información de esa cuadra)
// --------------------------------------------------------------------------------------
window.refrescarIndicadoresNotas = function () {
  if (window.indicadoresNotas && window.indicadoresNotas.length > 0) {
    window.indicadoresNotas.forEach(m => {
      try { map.removeLayer(m); } catch (e) {}
    });
    window.indicadoresNotas = [];
  }
  if (window.indicadoresCasasMarcadas && window.indicadoresCasasMarcadas.length > 0) {
    window.indicadoresCasasMarcadas.forEach(m => {
      try { map.removeLayer(m); } catch (e) {}
    });
  }
  window.indicadoresCasasMarcadas = [];

  // Casas marcadas (✕) siempre visibles en el mapa para evitar visitarlas
  const casasMarcadas = window.obtenerCasasMarcadas();
  casasMarcadas.forEach(casa => {
    if (typeof casa.lat !== "number" || typeof casa.lng !== "number" || isNaN(casa.lat) || isNaN(casa.lng)) return;
    try {
      const markerX = L.marker([casa.lat, casa.lng], {
        interactive: true,
        zIndexOffset: 650,
        icon: L.divIcon({
          className: "indicador-casa-marcada",
          html: `<div title="Casa marcada" style="background:#fef2f2; border:2px solid #dc2626; border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(220,38,38,0.32); cursor:pointer; color:#dc2626; font-weight:900; font-size:14px; line-height:1;">✕</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(map);

      markerX.on("click", (e) => {
        if (e && e.originalEvent) e.originalEvent.stopPropagation();
        if (typeof window.mostrarDetalleCasaMarcada === "function") {
          window.mostrarDetalleCasaMarcada(casa.id);
        }
      });

      window.indicadoresCasasMarcadas.push(markerX);
    } catch (e) {}
  });

  if (!notasMostradas) return;

  const revisitas = window.obtenerRevisitasLocales();

  window.todosLosTerritorios.forEach(territorio => {
    const notasTerritorio = JSON.parse(localStorage.getItem(territorio._id + "_notas") || "{}");
    territorio.eachLayer(function (pol) {
      const tieneNotas = (notasTerritorio[pol._id] && notasTerritorio[pol._id].length > 0);
      const revsDeCuadra = revisitas.filter(r => r.territorioId === territorio._id && r.cuadraId === pol._id);
      const tieneRevisitas = revsDeCuadra.length > 0;

      if (tieneRevisitas || tieneNotas) {
        try {
          const latlngs = pol.getLatLngs()[0];
          const coords = latlngs.map(ll => [ll.lng, ll.lat]);
          coords.push([coords[0][0], coords[0][1]]);
          const centroide = turf.centroid(turf.polygon([coords]));
          const cLat = centroide.geometry.coordinates[1];
          const cLng = centroide.geometry.coordinates[0];

          const iconSvg = tieneRevisitas
            ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#1d4ed8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
            : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#b45309" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
          const bgBadge = tieneRevisitas ? "#eff6ff" : "#fef3c7";
          const borderBadge = tieneRevisitas ? "#3b82f6" : "#f59e0b";

          // Marcador INTERACTIVO para que al tocarlo abra la información
          const marker = L.marker([cLat, cLng], {
            interactive: true,
            icon: L.divIcon({
              className: "indicador-nota-clickable",
              html: `<div style="background:${bgBadge}; border:1.8px solid ${borderBadge}; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.22); cursor:pointer;">${iconSvg}</div>`,
              iconSize: [26, 26],
              iconAnchor: [13, 13]
            })
          }).addTo(map);

          marker.on("click", (e) => {
            if (e && e.originalEvent) {
              e.originalEvent.stopPropagation();
            }
            if (tieneRevisitas) {
              window.mostrarRevisitasDeCuadra(territorio._id, pol._id, pol);
            } else if (tieneNotas) {
              window.verNotas(pol._id, territorio._id);
            }
          });

          window.indicadoresNotas.push(marker);
        } catch (e) {}
      }
    });
  });
};

// --------------------------------------------------------------------------------------
// Modal Discreto: Ver Revisitas de una Cuadra Específica (al tocar el icono en el mapa)
// --------------------------------------------------------------------------------------
window.mostrarRevisitasDeCuadra = function (territorioId, cuadraId, pol) {
  if (typeof window.reproducirSonidoClick === "function") {
    window.reproducirSonidoClick("tap");
  }

  const prevModal = document.getElementById("modalRevisitasCuadraDetalle");
  if (prevModal) prevModal.remove();

  const todas = window.obtenerRevisitasLocales();
  const revsDeCuadra = todas.filter(r => r.territorioId === territorioId && r.cuadraId === cuadraId);

  // Título legible
  let nombreTerritorio = "Territorio";
  const numMatch = String(territorioId || "").match(/(\d+)/);
  if (numMatch) {
    nombreTerritorio = `Territorio ${numMatch[1]}`;
  } else if (String(territorioId || "").toLowerCase().includes("negocios")) {
    nombreTerritorio = "Negocios";
  }

  const rawLabel = pol && pol._label ? String(pol._label).trim() : "";
  const nombreCuadra = rawLabel
    ? (/^cuadra/i.test(rawLabel) ? rawLabel : `Cuadra ${rawLabel}`)
    : (cuadraId ? String(cuadraId).replace(/^.*?Cuadra/i, "Cuadra ") : "Cuadra");
  const tituloCompleto = `${nombreTerritorio}, ${nombreCuadra}`;

  const modal = document.createElement("div");
  modal.id = "modalRevisitasCuadraDetalle";
  modal.className = "terrosa-modal-overlay";

  modal.innerHTML = `
    <div class="terrosa-modal-card terrosa-modal-large" style="max-height:86vh; display:flex; flex-direction:column; padding:18px 16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-shrink:0;">
        <div>
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#0f172a;">Revisitas (${revsDeCuadra.length})</h3>
          <span style="font-size:12px; font-weight:700; color:#2563eb;">${escaparTexto(tituloCompleto)}</span>
        </div>
        <button id="btnCerrarDetalleCuadra" class="btn-icon-square">✕</button>
      </div>

      <div id="listaRevsCuadraCont" style="overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:10px; padding-right:2px;"></div>

      <div style="margin-top:12px; flex-shrink:0;">
        <button id="btnAgregarOtraRevAqui" style="width:100%; height:40px; border-radius:12px; background:#eff6ff; color:#2563eb; border:1.5px dashed #93c5fd; font-weight:700; font-size:13.5px; cursor:pointer;">
          + Agregar revisita en esta cuadra
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCerrarDetalleCuadra").onclick = cerrar;

  modal.querySelector("#btnAgregarOtraRevAqui").onclick = () => {
    cerrar();
    let cLat = 0, cLng = 0;
    if (pol && pol.getBounds) {
      try {
        const c = pol.getBounds().getCenter();
        cLat = c.lat;
        cLng = c.lng;
      } catch (e) {}
    }
    window.abrirModalCrearRevisita(territorioId, cuadraId, tituloCompleto, cLat, cLng);
  };

  const cont = modal.querySelector("#listaRevsCuadraCont");

  function renderizarRevsCuadra() {
    cont.innerHTML = "";
    const actualizadas = window.obtenerRevisitasLocales().filter(r => r.territorioId === territorioId && r.cuadraId === cuadraId);

    if (actualizadas.length === 0) {
      cont.innerHTML = '<div style="text-align:center; color:#94a3b8; padding:24px 10px; font-size:13.5px;">No hay revisitas registradas en esta cuadra.</div>';
      return;
    }

    actualizadas.forEach(rev => {
      const card = document.createElement("div");
      card.className = "revisita-card";
      const ultVisita = (rev.visitas && rev.visitas.length > 0) ? rev.visitas[0] : { fecha: rev.fechaCreacion, notas: "" };
      const numVisitas = (rev.visitas && rev.visitas.length > 0) ? rev.visitas.length : 1;

      card.innerHTML = `
        <div class="revisita-card-header">
          <div>
            <div class="revisita-persona-titulo">
              <span>${escaparTexto(rev.nombre)}</span>
              <span style="font-size:10.5px; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 7px; border-radius:6px;">${escaparTexto(rev.categoria || "Persona")}</span>
            </div>
            <div class="revisita-direccion-row" style="margin-top:2px;">
              <span>${escaparTexto(rev.direccion || "Sin dirección fija")}</span>
            </div>
          </div>
        </div>

        <div class="revisita-notas-preview">
          <div style="font-size:11px; font-weight:700; color:#64748b; margin-bottom:2px;">Última conversación (${escaparTexto(ultVisita.fecha)}):</div>
          <div>${escaparTexto(ultVisita.notas)}</div>
        </div>

        <div class="revisita-actions-row">
          <button class="btn-revisita-action add btn-add-v">
            + Visita
          </button>
          <button class="btn-revisita-action nav btn-nav-v">
            Cómo llegar
          </button>
          <button class="btn-revisita-action del btn-del-v" style="display:inline-flex; align-items:center; justify-content:center;">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;

      card.querySelector(".btn-add-v").onclick = () => {
        window.abrirModalAgregarVisita(rev.id, () => {
          renderizarRevsCuadra();
        });
      };

      card.querySelector(".btn-nav-v").onclick = () => {
        let destLat = rev.lat;
        let destLng = rev.lng;
        if (!destLat || !destLng) {
          if (pol && pol.getBounds) {
            const c = pol.getBounds().getCenter();
            destLat = c.lat;
            destLng = c.lng;
          }
        }
        if (destLat && destLng && typeof window.comoLlegarACoord === "function") {
          window.comoLlegarACoord(destLat, destLng, rev.nombre);
        } else {
          window.mostrarToastDiscreto("Ubicación no disponible para trazar ruta", "");
        }
      };

      card.querySelector(".btn-del-v").onclick = () => {
        window.mostrarConfirmacionModal({
          titulo: "¿Eliminar revisita?",
          mensaje: `¿Deseas eliminar la revisita de "${rev.nombre}"?`,
          icono: "trash",
          textoConfirmar: "Eliminar",
          peligro: true,
          onConfirm: () => {
            const todasRestantes = window.obtenerRevisitasLocales().filter(r => r.id !== rev.id);
            window.guardarRevisitasLocales(todasRestantes);
            if (typeof window.eliminarRevisitaNube === "function") {
              window.eliminarRevisitaNube(rev.id);
            }
            window.mostrarToastDiscreto(`Revisita de "${rev.nombre}" eliminada`, "");
            renderizarRevsCuadra();
          }
        });
      };

      cont.appendChild(card);
    });
  }

  renderizarRevsCuadra();
};

// --------------------------------------------------------------------------------------
// Función para navegar y enfocar la cuadra exacta con animación de destello
// --------------------------------------------------------------------------------------
let _intervaloDestello = null;

function irACuadra(territorioId, cuadraId) {
  if (typeof window.reproducirSonidoClick === "function") {
    window.reproducirSonidoClick("tap");
  }

  if (_intervaloDestello) {
    clearInterval(_intervaloDestello);
    _intervaloDestello = null;
  }

  if (typeof window.seleccionarTerritorioDirecto === "function") {
    window.seleccionarTerritorioDirecto(territorioId);
  }

  setTimeout(() => {
    const terr = window.todosLosTerritorios.find(t => t._id === territorioId);
    if (!terr) return;

    terr.eachLayer(pol => {
      if (pol._id === cuadraId) {
        try {
          map.flyToBounds(pol.getBounds(), {
            paddingTopLeft: [30, 100],
            paddingBottomRight: [30, 110],
            maxZoom: 18,
            duration: 0.6
          });
          let count = 0;
          _intervaloDestello = setInterval(() => {
            count++;
            if (count % 2 === 1) {
              pol.setStyle({ color: "#2563eb", fillColor: "#60a5fa", fillOpacity: 0.92, weight: 4 });
            } else if (pol._originalStyle) {
              pol.setStyle(pol._originalStyle);
            }
            if (count >= 6) {
              clearInterval(_intervaloDestello);
              _intervaloDestello = null;
              if (typeof window.actualizarColoresCuadrasCapitan === "function") {
                window.actualizarColoresCuadrasCapitan();
              } else if (pol._originalStyle) {
                pol.setStyle(pol._originalStyle);
              }
            }
          }, 240);
        } catch (e) {}
      }
    });
  }, 750);
}

// --------------------------------------------------------------------------------------
// Función auxiliar para fecha local (evita desfase UTC después de las 6:00 PM)
// --------------------------------------------------------------------------------------
function obtenerFechaLocalISO() {
  const d = new Date();
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}
window.obtenerFechaLocalISO = obtenerFechaLocalISO;

// Geocodificación inversa con OpenStreetMap (Nominatim) para obtener nombre real de calle
async function obtenerDireccionDesdeCoordenadas(lat, lng) {
  if (!lat || !lng) return null;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "Accept": "application/json" }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data.address || {};
    let partes = [];
    if (addr.road) {
      let calle = addr.road;
      if (addr.house_number) calle += " #" + addr.house_number;
      partes.push(calle);
    }
    const barrio = addr.neighbourhood || addr.suburb || addr.residential;
    if (barrio) {
      partes.push(barrio.replace(/^Colonia\s+/i, "Col. "));
    }
    if (partes.length > 0) return partes.join(", ");
    if (data.display_name) return data.display_name.split(",").slice(0, 2).join(",").trim();
    return null;
  } catch (e) {
    return null;
  }
}

// --------------------------------------------------------------------------------------
// Modal: Crear Nueva Revisita
// --------------------------------------------------------------------------------------
window.abrirModalCrearRevisita = function (territorioId, cuadraId, tituloCuadra, lat, lng, onGuardadoCb) {
  if (typeof window.reproducirSonidoClick === "function") {
    window.reproducirSonidoClick("tap");
  }

  const prevModal = document.getElementById("modalCrearRevisita");
  if (prevModal) prevModal.remove();

  const fechaHoy = obtenerFechaLocalISO();
  const modoLibre = !territorioId || !cuadraId;

  // Preparar selector de territorio y cuadra cuando se abre desde "+ Nueva"
  let selectoresUbicacionHtml = "";
  if (modoLibre) {
    const uInfo = window.userCurrentLocation && window.userCurrentLocation.info;
    const defT = (uInfo && uInfo.territorioId) || "";
    const defC = (uInfo && uInfo.cuadraId) || "";
    const terrs = Array.isArray(window.todosLosTerritorios) ? window.todosLosTerritorios : [];
    const optsT = terrs.map(t => {
      const n = String(t._id || "").replace(/^territorio/i, "Territorio ");
      return `<option value="${escaparTexto(t._id)}" ${t._id === defT ? "selected" : ""}>${escaparTexto(n)}</option>`;
    }).join("");
    selectoresUbicacionHtml = `
      <div style="display:flex; gap:8px;">
        <div style="flex:1;">
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">Territorio *</label>
          <select id="revSelectTerritorioLibre" style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 10px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;">
            <option value="">Elige territorio...</option>
            ${optsT}
          </select>
        </div>
        <div style="flex:1;">
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">Cuadra *</label>
          <select id="revSelectCuadraLibre" data-def="${escaparTexto(defC)}" style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 10px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;">
            <option value="">Cuadra...</option>
          </select>
        </div>
      </div>
    `;
  }

  const modal = document.createElement("div");
  modal.id = "modalCrearRevisita";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000004";

  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:365px; max-height:calc(var(--vvh, 100dvh) - 24px); display:flex; flex-direction:column; padding:20px 18px; box-sizing:border-box;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-shrink:0;">
        <div>
          <h3 style="margin:0; font-size:17.5px; font-weight:800; color:#0f172a;">Nueva Revisita</h3>
          <span style="font-size:12px; font-weight:700; color:#2563eb;">${modoLibre ? "Elige ubicación o usa tu GPS" : escaparTexto(tituloCuadra || "Cuadra")}</span>
        </div>
        <button id="btnCerrarCrearRevisita" class="btn-icon-square">✕</button>
      </div>

      <div style="display:flex; flex-direction:column; gap:11px; flex:1; min-height:0; overflow-y:auto; padding-right:2px; -webkit-overflow-scrolling:touch;">
        ${selectoresUbicacionHtml}

        <!-- Nombre de la persona -->
        <div>
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">¿A quién visitaste? *</label>
          <input type="text" id="revNombrePersona" placeholder="Nombre de la persona o familia..." style="width:100%; height:40px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 12px; font-size:15px; box-sizing:border-box; outline:none; background:#f8fafc;" />
        </div>

        <!-- Categoría / Tipo de persona -->
        <div>
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">¿Quién es?</label>
          <div class="chips-categoria-container" id="revChipsCategoria">
            <button type="button" class="chip-categoria seleccionado" data-cat="Hombre">Hombre</button>
            <button type="button" class="chip-categoria" data-cat="Mujer">Mujer</button>
            <button type="button" class="chip-categoria" data-cat="Joven">Joven</button>
            <button type="button" class="chip-categoria" data-cat="Adulto Mayor">Adulto Mayor</button>
            <button type="button" class="chip-categoria" data-cat="Familia">Familia</button>
          </div>
        </div>

        <!-- Calle y Número de casa -->
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <label style="font-size:12px; font-weight:700; color:#475569;">Calle y número de casa</label>
            <button type="button" id="btnAutollenarGpsRev" style="background:none; border:none; color:#2563eb; font-size:11.5px; font-weight:700; cursor:pointer; padding:0;">Detectar con GPS</button>
          </div>
          <div style="display:flex; gap:8px;">
            <input type="text" id="revDireccion" placeholder="Nombre de la calle..." style="flex:2; height:40px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 12px; font-size:14.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
            <input type="text" id="revNumeroCasa" placeholder="# Casa" style="flex:1; min-width:80px; height:40px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 10px; font-size:14.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
          </div>
        </div>

        <!-- Tema platicado -->
        <div>
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">¿De qué hablaron?</label>
          <textarea id="revNotasConversacion" rows="3" placeholder="Tema, publicación o pregunta pendiente..." style="width:100%; padding:10px 12px; border-radius:12px; border:1.5px solid #cbd5e1; font-size:14.5px; box-sizing:border-box; outline:none; background:#f8fafc; resize:none; font-family:inherit;"></textarea>
        </div>

        <!-- Programar cuándo regresar -->
        <div>
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:5px;">¿Cuándo quieres regresar?</label>
          <div style="display:flex; gap:6px; margin-bottom:7px; flex-wrap:wrap;" id="revChipsProxima">
            <button type="button" class="chip-categoria" data-dias="1">Mañana</button>
            <button type="button" class="chip-categoria" data-dias="3">En 3 días</button>
            <button type="button" class="chip-categoria" data-dias="7">En 7 días</button>
          </div>
          <div style="display:flex; gap:8px;">
            <div style="flex:1;">
              <label style="font-size:11px; font-weight:600; color:#64748b; display:block; margin-bottom:2px;">Visitado hoy</label>
              <input type="date" id="revFechaVisita" value="${fechaHoy}" style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 8px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
            </div>
            <div style="flex:1;">
              <label style="font-size:11px; font-weight:600; color:#64748b; display:block; margin-bottom:2px;">Regresar el día</label>
              <input type="hidden" id="revFechaProxima" value="" />
              <button type="button" id="btnAbrirCalendarioRevProxima" style="
                width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1;
                padding:0 10px; font-size:13px; font-weight:700; box-sizing:border-box;
                background:#f8fafc; color:#475569; text-align:left; cursor:pointer;
                display:flex; align-items:center; justify-content:space-between; gap:6px;
              ">
                <span id="txtFechaProximaSeleccionada" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Elegir fecha...</span>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Botón Guardar siempre visible -->
      <div style="margin-top:10px; flex-shrink:0;">
        <button id="btnGuardarNuevaRevisita" style="width:100%; height:44px; border-radius:14px; background:#2563eb; color:#ffffff; font-size:15px; font-weight:800; border:none; cursor:pointer; box-shadow:0 4px 12px rgba(37,99,235,0.25);">
          Guardar Revisita
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCerrarCrearRevisita").onclick = cerrar;

  // Selección de chip de categoría
  let categoriaSeleccionada = "Hombre";
  modal.querySelectorAll("#revChipsCategoria .chip-categoria").forEach(chip => {
    chip.onclick = () => {
      modal.querySelectorAll("#revChipsCategoria .chip-categoria").forEach(c => c.classList.remove("seleccionado"));
      chip.classList.add("seleccionado");
      categoriaSeleccionada = chip.getAttribute("data-cat");
    };
  });

  // Chips rápidos de próxima visita y selector de calendario visual
  const inputProx = modal.querySelector("#revFechaProxima");
  const txtProx = modal.querySelector("#txtFechaProximaSeleccionada");
  const btnCalProx = modal.querySelector("#btnAbrirCalendarioRevProxima");
  const actualizarFechaProximaUI = (iso) => {
    if (inputProx) inputProx.value = iso || "";
    if (txtProx) {
      txtProx.textContent = iso ? `${formatearFechaNatural(iso)} (${iso})` : "Elegir fecha...";
      txtProx.style.color = iso ? "#2563eb" : "#475569";
    }
  };
  modal.querySelectorAll("#revChipsProxima .chip-categoria").forEach(chip => {
    chip.onclick = () => {
      modal.querySelectorAll("#revChipsProxima .chip-categoria").forEach(c => c.classList.remove("seleccionado"));
      chip.classList.add("seleccionado");
      const dias = parseInt(chip.getAttribute("data-dias") || "1", 10);
      actualizarFechaProximaUI(sumarDiasISO(dias));
    };
  });
  if (btnCalProx) {
    btnCalProx.onclick = () => {
      window.abrirCalendarioVisual(inputProx ? inputProx.value : "", (iso) => {
        modal.querySelectorAll("#revChipsProxima .chip-categoria").forEach(c => c.classList.remove("seleccionado"));
        actualizarFechaProximaUI(iso);
      });
    };
  }

  // Poblar cuadras en modo libre
  if (modoLibre) {
    const selT = modal.querySelector("#revSelectTerritorioLibre");
    const selC = modal.querySelector("#revSelectCuadraLibre");
    const poblarCuadras = (tId) => {
      if (!selC) return;
      const defC = selC.getAttribute("data-def") || "";
      selC.innerHTML = `<option value="">Cuadra...</option>`;
      const terrs = Array.isArray(window.todosLosTerritorios) ? window.todosLosTerritorios : [];
      const grp = terrs.find(t => t._id === tId);
      if (grp) {
        grp.eachLayer(pol => {
          const lbl = pol._label ? `Cuadra ${pol._label}` : (pol._id || "Cuadra");
          const opt = document.createElement("option");
          opt.value = pol._id;
          opt.textContent = lbl;
          if (pol._id === defC) opt.selected = true;
          selC.appendChild(opt);
        });
      }
    };
    if (selT) {
      if (selT.value) poblarCuadras(selT.value);
      selT.onchange = () => poblarCuadras(selT.value);
    }
  }

  // Usar GPS si está disponible
  let revLat = lat || (window.userCurrentLocation ? window.userCurrentLocation.lat : null);
  let revLng = lng || (window.userCurrentLocation ? window.userCurrentLocation.lon : null);

  const btnGps = modal.querySelector("#btnAutollenarGpsRev");
  btnGps.onclick = async () => {
    const inputDir = modal.querySelector("#revDireccion");

    const resolverDireccion = async (cLat, cLng) => {
      revLat = cLat;
      revLng = cLng;
      btnGps.textContent = "Detectando calle...";
      btnGps.style.pointerEvents = "none";

      const dirDetectada = await obtenerDireccionDesdeCoordenadas(cLat, cLng);
      btnGps.textContent = "Usar mi GPS";
      btnGps.style.pointerEvents = "auto";

      if (dirDetectada) {
        inputDir.value = dirDetectada;
        window.mostrarToastDiscreto("Calle detectada: " + dirDetectada, "", 3000);
      } else {
        if (!inputDir.value.trim()) {
          inputDir.value = "Ubicación GPS fijada";
        }
        window.mostrarToastDiscreto("Ubicación GPS fijada para esta revisita", "");
      }
    };

    if (window.userCurrentLocation && window.userCurrentLocation.lat) {
      await resolverDireccion(window.userCurrentLocation.lat, window.userCurrentLocation.lon);
    } else if (navigator.geolocation) {
      btnGps.textContent = "Obteniendo GPS...";
      btnGps.style.pointerEvents = "none";
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await resolverDireccion(pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          btnGps.textContent = "Usar mi GPS";
          btnGps.style.pointerEvents = "auto";
          window.mostrarToastDiscreto("No se pudo obtener la señal GPS", "");
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      window.mostrarToastDiscreto("Tu dispositivo no soporta GPS", "");
    }
  };

  // Guardar revisita
  modal.querySelector("#btnGuardarNuevaRevisita").onclick = () => {
    const nombre = modal.querySelector("#revNombrePersona").value.trim();
    if (!nombre) {
      window.mostrarToastDiscreto("Escribe el nombre de la persona o familia", "");
      modal.querySelector("#revNombrePersona").focus();
      return;
    }

    let tFinal = territorioId;
    let cFinal = cuadraId;
    let titFinal = tituloCuadra;
    let latFinal = revLat;
    let lngFinal = revLng;

    if (modoLibre) {
      const selT = modal.querySelector("#revSelectTerritorioLibre");
      const selC = modal.querySelector("#revSelectCuadraLibre");
      tFinal = selT ? selT.value : "";
      cFinal = selC ? selC.value : "";
      if (!tFinal || !cFinal) {
        window.mostrarToastDiscreto("Selecciona el territorio y la cuadra");
        return;
      }
      const tNom = String(tFinal).replace(/^territorio/i, "Territorio ");
      const cNom = selC && selC.selectedOptions[0] ? selC.selectedOptions[0].textContent : cFinal;
      titFinal = `${tNom}, ${cNom}`;
      if (!latFinal || !lngFinal) {
        const grp = (window.todosLosTerritorios || []).find(t => t._id === tFinal);
        if (grp) {
          grp.eachLayer(pol => {
            if (pol._id === cFinal && pol.getBounds) {
              const ctr = pol.getBounds().getCenter();
              latFinal = ctr.lat;
              lngFinal = ctr.lng;
            }
          });
        }
      }
    }

    const calle = modal.querySelector("#revDireccion").value.trim();
    const numCasa = (modal.querySelector("#revNumeroCasa") && modal.querySelector("#revNumeroCasa").value.trim()) || "";
    const direccion = numCasa ? (calle ? `${calle} #${numCasa}` : `#${numCasa}`) : calle;
    const fecha = modal.querySelector("#revFechaVisita").value || fechaHoy;
    const fechaProxima = (modal.querySelector("#revFechaProxima") && modal.querySelector("#revFechaProxima").value) || "";
    const notas = modal.querySelector("#revNotasConversacion").value.trim();

    const nuevaRevisita = {
      id: "rev_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      territorioId: tFinal,
      cuadraId: cFinal,
      tituloCuadra: titFinal,
      nombre: nombre,
      categoria: categoriaSeleccionada,
      calle: calle,
      numCasa: numCasa,
      direccion: direccion,
      lat: latFinal,
      lng: lngFinal,
      fechaCreacion: fecha,
      fechaProxima: fechaProxima,
      visitas: [
        {
          fecha: fecha,
          notas: notas || "Primera conversación."
        }
      ]
    };

    const lista = window.obtenerRevisitasLocales();
    lista.unshift(nuevaRevisita);
    window.guardarRevisitasLocales(lista);
    if (typeof window.subirRevisitaNube === "function") {
      window.subirRevisitaNube(nuevaRevisita);
    }

    if (typeof window.reproducirSonidoClick === "function") {
      window.reproducirSonidoClick("success");
    }

    cerrar();
    window.mostrarToastDiscreto(`Revisita de "${nombre}" guardada con éxito`, "");
    if (typeof onGuardadoCb === "function") onGuardadoCb();
  };
};

// --------------------------------------------------------------------------------------
// Modal: Agregar Nueva Visita a una Revisita Existente
// --------------------------------------------------------------------------------------
window.abrirModalAgregarVisita = function (revisitaId, onGuardado) {
  const lista = window.obtenerRevisitasLocales();
  const rev = lista.find(r => r.id === revisitaId);
  if (!rev) return;

  const fechaHoy = obtenerFechaLocalISO();

  const modal = document.createElement("div");
  modal.id = "modalAgregarVisita";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000002";

  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:340px; padding:20px 18px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <div>
          <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a;">Registrar Visita</h3>
          <span style="font-size:12.5px; font-weight:700; color:#2563eb;">${escaparTexto(rev.nombre)}</span>
        </div>
        <button id="btnCerrarVisitaX" class="btn-icon-square">✕</button>
      </div>

      <div style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; gap:8px;">
          <div style="flex:1;">
            <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">Fecha</label>
            <input type="date" id="inputFechaNuevaVisita" value="${fechaHoy}" style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 10px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
          </div>
          <div style="flex:1;">
            <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">Próxima (opc.)</label>
            <input type="date" id="inputFechaProximaVisita" value="${escaparTexto(rev.fechaProxima || "")}" style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 10px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
          </div>
        </div>

        <div>
          <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">Notas de la visita / Publicación dejada</label>
          <textarea id="inputNotasNuevaVisita" rows="4" placeholder="Escribe aquí..." style="width:100%; padding:10px 12px; border-radius:12px; border:1.5px solid #cbd5e1; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc; resize:none; font-family:inherit;"></textarea>
        </div>

        <button id="btnGuardarVisitaItem" style="width:100%; height:42px; border-radius:14px; background:#2563eb; color:#ffffff; font-size:14.5px; font-weight:800; border:none; cursor:pointer; margin-top:4px;">
          Guardar Visita
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCerrarVisitaX").onclick = cerrar;

  modal.querySelector("#btnGuardarVisitaItem").onclick = () => {
    const fecha = modal.querySelector("#inputFechaNuevaVisita").value || fechaHoy;
    const fechaProxima = (modal.querySelector("#inputFechaProximaVisita") && modal.querySelector("#inputFechaProximaVisita").value) || "";
    const notas = modal.querySelector("#inputNotasNuevaVisita").value.trim();

    if (!notas) {
      window.mostrarToastDiscreto("Escribe las notas de la visita", "");
      modal.querySelector("#inputNotasNuevaVisita").focus();
      return;
    }

    if (!Array.isArray(rev.visitas)) rev.visitas = [];
    rev.visitas.unshift({ fecha, notas });
    rev.fechaProxima = fechaProxima;
    rev.ultimaActualizacion = new Date().toISOString();

    window.guardarRevisitasLocales(lista);
    if (typeof window.subirRevisitaNube === "function") {
      window.subirRevisitaNube(rev);
    }

    if (typeof window.reproducirSonidoClick === "function") {
      window.reproducirSonidoClick("success");
    }

    cerrar();
    window.mostrarToastDiscreto("Visita registrada con éxito", "");
    if (onGuardado) onGuardado();
  };
};

// --------------------------------------------------------------------------------------
// Modal: Respaldar / Compartir o Restaurar Revisitas (WhatsApp y JSON)
// --------------------------------------------------------------------------------------
window.abrirModalRespaldarRevisitas = function (onRestaurado) {
  if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("tap");
  const prev = document.getElementById("modalRespaldarRevisitas");
  if (prev) prev.remove();

  const revisitas = window.obtenerRevisitasLocales();

  const modal = document.createElement("div");
  modal.id = "modalRespaldarRevisitas";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000008";

  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:350px; padding:22px 18px; text-align:center;">
      <h3 style="margin:0 0 4px 0; font-size:18px; font-weight:800; color:#0f172a;">Respaldar Revisitas</h3>
      <p style="margin:0 0 16px 0; font-size:12.5px; color:#64748b; line-height:1.4;">
        Tienes <b>${revisitas.length} revisita${revisitas.length === 1 ? '' : 's'}</b> en este dispositivo. Puedes compartirlas o guardar una copia:
      </p>

      <div style="display:flex; flex-direction:column; gap:9px; text-align:left;">
        <!-- Botón 1: WhatsApp -->
        <button id="btnCompartirWhatsAppRev" style="
          display:flex; align-items:center; gap:10px; width:100%; padding:11px 14px; border-radius:14px; border:1.5px solid #22c55e; background:#f0fdf4; color:#15803d; font-size:13.5px; font-weight:700; cursor:pointer; outline:none; box-sizing:border-box;
        ">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          <div>
            <div style="font-weight:800; color:#15803d;">Enviar a mi WhatsApp</div>
            <div style="font-size:11px; color:#16a34a;">Lista de texto limpia con nombres y notas</div>
          </div>
        </button>

        <!-- Botón 2: Descargar JSON -->
        <button id="btnDescargarRespaldoRev" style="
          display:flex; align-items:center; gap:10px; width:100%; padding:11px 14px; border-radius:14px; border:1.5px solid #3b82f6; background:#eff6ff; color:#1d4ed8; font-size:13.5px; font-weight:700; cursor:pointer; outline:none; box-sizing:border-box;
        ">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <div>
            <div style="font-weight:800; color:#1d4ed8;">Guardar archivo de copia</div>
            <div style="font-size:11px; color:#2563eb;">Descarga un archivo .json de seguridad</div>
          </div>
        </button>

        <!-- Botón 3: Restaurar JSON -->
        <button id="btnRestaurarArchivoRev" style="
          display:flex; align-items:center; gap:10px; width:100%; padding:11px 14px; border-radius:14px; border:1.5px solid #94a3b8; background:#f8fafc; color:#334155; font-size:13.5px; font-weight:700; cursor:pointer; outline:none; box-sizing:border-box;
        ">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <div>
            <div style="font-weight:800; color:#0f172a;">Restaurar desde archivo</div>
            <div style="font-size:11px; color:#64748b;">Cargar copia guardada previamente</div>
          </div>
        </button>
        <input type="file" id="fileInputRestaurarRev" accept=".json" style="display:none;" />
      </div>

      <button id="btnCerrarModalRespaldo" style="
        width:100%; height:40px; border-radius:12px; border:1px solid #cbd5e1; background:#f1f5f9; color:#475569; font-weight:700; font-size:13px; margin-top:14px; cursor:pointer; outline:none;
      ">Cerrar</button>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCerrarModalRespaldo").onclick = cerrar;

  // Compartir en WhatsApp
  modal.querySelector("#btnCompartirWhatsAppRev").onclick = () => {
    if (revisitas.length === 0) {
      window.mostrarToastDiscreto("No tienes revisitas registradas aún", "");
      return;
    }
    let texto = `*MIS REVISITAS - TERROSA*\nTotal: ${revisitas.length} personas\nFecha: ${obtenerFechaLocalISO()}\n\n`;
    revisitas.forEach((r, idx) => {
      const cat = r.categoria || "Persona";
      const nom = r.nombre || "Sin nombre";
      const dir = r.direccion ? `Dirección: ${r.direccion}` : "";
      const terr = (r.tituloCuadra || r.territorioId) ? `Territorio: ${r.tituloCuadra || r.territorioId}` : "";
      let ultNotas = "";
      if (r.visitas && r.visitas.length > 0) {
        const v = r.visitas[0];
        ultNotas = `Fecha: ${v.fecha || ""}${v.notas ? " — " + v.notas : ""}`;
      } else if (r.notasIniciales) {
        ultNotas = `Nota: ${r.notasIniciales}`;
      }
      texto += `*${idx + 1}. ${nom}* (${cat})\n`;
      if (dir) texto += `   ${dir}\n`;
      if (terr) texto += `   ${terr}\n`;
      if (ultNotas) texto += `   ${ultNotas}\n`;
      texto += `\n`;
    });
    const urlWa = `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;
    window.open(urlWa, "_blank");
  };

  // Descargar JSON
  modal.querySelector("#btnDescargarRespaldoRev").onclick = () => {
    if (revisitas.length === 0) {
      window.mostrarToastDiscreto("No tienes revisitas registradas para guardar", "");
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(revisitas, null, 2));
    const dlAnchor = document.createElement("a");
    const fecha = obtenerFechaLocalISO();
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `terrosa_revisitas_respaldo_${fecha}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
    window.mostrarToastDiscreto("Copia de seguridad descargada", "");
  };

  // Restaurar desde JSON
  const fileInput = modal.querySelector("#fileInputRestaurarRev");
  modal.querySelector("#btnRestaurarArchivoRev").onclick = () => {
    fileInput.click();
  };

  fileInput.onchange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importadas = JSON.parse(event.target.result);
        if (!Array.isArray(importadas)) {
          window.mostrarToastDiscreto("El archivo no tiene el formato correcto", "");
          return;
        }
        const actuales = window.obtenerRevisitasLocales();
        const mapaActuales = new Map(actuales.map(r => [r.id, r]));
        let nuevasCount = 0;
        importadas.forEach(imp => {
          if (imp && imp.id) {
            if (!mapaActuales.has(imp.id)) nuevasCount++;
            mapaActuales.set(imp.id, imp);
          }
        });
        const listaFinal = Array.from(mapaActuales.values());
        localStorage.setItem("terrosa_revisitas_data", JSON.stringify(listaFinal));
        if (typeof window.refrescarIndicadoresNotas === "function") {
          window.refrescarIndicadoresNotas();
        }
        if (onRestaurado) onRestaurado();
        cerrar();
        window.mostrarToastDiscreto(`Restaurado: ${listaFinal.length} revisitas listas (${nuevasCount} nuevas)`, "", 3500);
      } catch (err) {
        window.mostrarToastDiscreto("Error al leer el archivo de respaldo", "");
      }
    };
    reader.readAsText(file);
  };
};

// --------------------------------------------------------------------------------------
// Modal Principal: "Mis Revisitas y Notas" (con Pestañas, Búsqueda y Proximidad GPS)
// --------------------------------------------------------------------------------------
function abrirModalTodasNotas(filtroInicial = "todas") {
  if (typeof window.reproducirSonidoClick === "function") {
    window.reproducirSonidoClick("tap");
  }

  if (document.getElementById("modalGlobalTodasNotas")) return;

  let pestanaActiva = "revisitas";
  let busquedaTexto = "";

  const modal = document.createElement("div");
  modal.id = "modalGlobalTodasNotas";
  modal.className = "terrosa-modal-overlay";

  modal.innerHTML = `
    <div class="terrosa-modal-card terrosa-modal-large" style="max-height:88vh; display:flex; flex-direction:column; padding:18px 16px;">
      <!-- Header Superior con Tabs, + Nueva y Respaldar -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-shrink:0;">
        <div style="display:flex; gap:8px;">
          <button id="tabBtnRevisitas" class="filtro-pildora-btn" style="background:#2563eb; color:#ffffff; border-color:#2563eb; font-size:13px; height:34px; padding:0 14px;">
            Revisitas
          </button>
          <button id="tabBtnNotas" class="filtro-pildora-btn" style="background:#f1f5f9; color:#475569; border-color:#cbd5e1; font-size:13px; height:34px; padding:0 14px;">
            Notas
          </button>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button id="btnNuevaRevisitaDirecta" style="height:34px; padding:0 11px; border-radius:10px; border:none; background:#16a34a; color:#fff; font-size:12px; font-weight:800; cursor:pointer;">+ Nueva</button>
          <button id="btnRespaldarRevisitas" class="btn-icon-square" title="Respaldar, compartir o restaurar revisitas" style="width:34px; height:34px;"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg></button>
          <button id="btnCerrarModalNotasGen" class="btn-icon-square" style="width:34px; height:34px;">✕</button>
        </div>
      </div>

      <!-- Buscador rápido -->
      <div style="margin-bottom:12px; flex-shrink:0;">
        <input type="text" id="inputBuscarRevisitas" placeholder="Escribe aquí..." style="width:100%; height:38px; border-radius:12px; border:1.5px solid #cbd5e1; padding:0 12px; font-size:13.5px; box-sizing:border-box; outline:none; background:#f8fafc;" />
      </div>

      <!-- Contenedor scrolleable de lista -->
      <div id="contenedorListaNotas" style="overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:10px; padding-right:2px;"></div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrar = () => {
    if (document.body.contains(modal)) document.body.removeChild(modal);
  };

  modal.querySelector("#btnCerrarModalNotasGen").onclick = cerrar;

  const btnRespaldar = modal.querySelector("#btnRespaldarRevisitas");
  if (btnRespaldar) {
    btnRespaldar.onclick = () => {
      window.abrirModalRespaldarRevisitas(renderizarContenido);
    };
  }
  const btnNuevaRevDir = modal.querySelector("#btnNuevaRevisitaDirecta");
  if (btnNuevaRevDir) {
    btnNuevaRevDir.onclick = () => {
      window.abrirModalCrearRevisita(null, null, null, null, null, () => {
        renderizarContenido();
      });
    };
  }

  const tabRev = modal.querySelector("#tabBtnRevisitas");
  const tabNot = modal.querySelector("#tabBtnNotas");
  const inputBusqueda = modal.querySelector("#inputBuscarRevisitas");
  const cont = modal.querySelector("#contenedorListaNotas");

  tabRev.onclick = () => {
    pestanaActiva = "revisitas";
    tabRev.style.background = "#2563eb";
    tabRev.style.color = "#ffffff";
    tabRev.style.borderColor = "#2563eb";
    tabNot.style.background = "#f1f5f9";
    tabNot.style.color = "#475569";
    tabNot.style.borderColor = "#cbd5e1";
    inputBusqueda.placeholder = "Escribe aquí...";
    renderizarContenido();
  };

  tabNot.onclick = () => {
    pestanaActiva = "notas";
    tabNot.style.background = "#2563eb";
    tabNot.style.color = "#ffffff";
    tabNot.style.borderColor = "#2563eb";
    tabRev.style.background = "#f1f5f9";
    tabRev.style.color = "#475569";
    tabRev.style.borderColor = "#cbd5e1";
    inputBusqueda.placeholder = "Escribe aquí...";
    renderizarContenido();
  };

  inputBusqueda.oninput = (e) => {
    busquedaTexto = e.target.value.toLowerCase().trim();
    renderizarContenido();
  };

  window.actualizarDistanciasEnRevisitas = function () {
    if (pestanaActiva === "revisitas" && document.getElementById("modalGlobalTodasNotas")) {
      renderizarContenido();
    }
  };

  let filtroAgendaRevisitas = filtroInicial || "todas"; // "todas" | "hoy" | "semana" | "cerca"

  function renderizarContenido() {
    cont.innerHTML = "";

    if (pestanaActiva === "revisitas") {
      const hoyISO = obtenerFechaLocalISO();
      const dSem = new Date();
      dSem.setDate(dSem.getDate() + 7);
      const semanaISO = `${dSem.getFullYear()}-${String(dSem.getMonth() + 1).padStart(2, "0")}-${String(dSem.getDate()).padStart(2, "0")}`;
      const todasRev = window.obtenerRevisitasLocales();
      const conteoHoy = todasRev.filter(r => r.fechaProxima && r.fechaProxima <= hoyISO).length;

      const barraAgenda = document.createElement("div");
      barraAgenda.style.cssText = "display:flex; gap:6px; margin-bottom:8px; flex-wrap:wrap;";
      [
        ["todas", "Todas"],
        ["hoy", conteoHoy > 0 ? `Para hoy (${conteoHoy})` : "Para hoy"],
        ["semana", "Esta semana"],
        ["cerca", "Cerca de mí"]
      ].forEach(([val, lbl]) => {
        const activo = filtroAgendaRevisitas === val;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = lbl;
        b.style.cssText = `
          border:1px solid ${activo ? "#2563eb" : "#cbd5e1"};
          background:${activo ? "#2563eb" : "transparent"};
          color:${activo ? "#ffffff" : "#475569"};
          border-radius:999px; padding:4px 11px; font-size:11.5px; font-weight:700; cursor:pointer;
        `;
        b.onclick = () => {
          filtroAgendaRevisitas = val;
          renderizarContenido();
        };
        barraAgenda.appendChild(b);
      });
      cont.appendChild(barraAgenda);

      let revisitas = todasRev;

      if (filtroAgendaRevisitas === "hoy") {
        revisitas = revisitas.filter(r => r.fechaProxima && r.fechaProxima <= hoyISO);
      } else if (filtroAgendaRevisitas === "semana") {
        revisitas = revisitas.filter(r => r.fechaProxima && r.fechaProxima <= semanaISO);
      } else if (filtroAgendaRevisitas === "cerca") {
        if (window.userCurrentLocation && window.userCurrentLocation.lat && typeof turf !== "undefined") {
          revisitas = revisitas.filter(r => {
            if (!r.lat || !r.lng) return false;
            const dKm = turf.distance(
              turf.point([window.userCurrentLocation.lon, window.userCurrentLocation.lat]),
              turf.point([r.lng, r.lat])
            );
            return dKm <= 0.6;
          });
        } else {
          window.mostrarToastDiscreto("Activa tu ubicación GPS para ver revisitas cercanas");
        }
      }

      if (busquedaTexto) {
        revisitas = revisitas.filter(r => {
          const nom = (r.nombre || "").toLowerCase();
          const dir = (r.direccion || "").toLowerCase();
          const terr = (r.territorioId || "").toLowerCase();
          const tit = (r.tituloCuadra || "").toLowerCase();
          return nom.includes(busquedaTexto) || dir.includes(busquedaTexto) || terr.includes(busquedaTexto) || tit.includes(busquedaTexto);
        });
      }

      if (window.userCurrentLocation && window.userCurrentLocation.lat) {
        revisitas.sort((a, b) => {
          const distA = (a.lat && a.lng) ? turf.distance(turf.point([window.userCurrentLocation.lon, window.userCurrentLocation.lat]), turf.point([a.lng, a.lat])) : 9999;
          const distB = (b.lat && b.lng) ? turf.distance(turf.point([window.userCurrentLocation.lon, window.userCurrentLocation.lat]), turf.point([b.lng, b.lat])) : 9999;
          return distA - distB;
        });
      }

      if (revisitas.length === 0) {
        cont.innerHTML = `
          <div style="text-align:center; color:#94a3b8; padding:36px 16px;">
            <div style="font-size:14px; font-weight:700; color:#64748b;">No tienes revisitas registradas aún.</div>
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">Mantén presionada una cuadra en el mapa y selecciona <b>"Agregar revisita"</b>.</div>
          </div>
        `;
        return;
      }

      revisitas.forEach(rev => {
        const card = document.createElement("div");
        card.className = "revisita-card";

        let distanciaBadge = "";
        if (rev.lat && rev.lng && typeof window.calcularDistanciaAUsuario === "function") {
          const distStr = window.calcularDistanciaAUsuario(rev.lat, rev.lng);
          if (distStr) {
            distanciaBadge = `<span class="revisita-badge-distancia">a ${distStr}</span>`;
          }
        }

        const ultVisita = (rev.visitas && rev.visitas.length > 0) ? rev.visitas[0] : { fecha: rev.fechaCreacion, notas: "" };
        const numVisitas = (rev.visitas && rev.visitas.length > 0) ? rev.visitas.length : 1;

        card.innerHTML = `
          <div class="revisita-card-header">
            <div style="min-width:0; flex:1;">
              <div class="revisita-persona-titulo">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escaparTexto(rev.nombre)}</span>
                <span style="font-size:10.5px; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 7px; border-radius:6px; flex-shrink:0;">${escaparTexto(rev.categoria || "Persona")}</span>
              </div>
              <div class="revisita-direccion-row" style="margin-top:2px;">
                <span>${escaparTexto(rev.direccion || "Sin dirección fijada")}</span>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0;">
              <span class="revisita-badge-territorio">${escaparTexto(rev.tituloCuadra || rev.territorioId)}</span>
              ${rev.fechaProxima ? `<span style="font-size:10.5px; font-weight:700; padding:2px 7px; border-radius:6px; background:${rev.fechaProxima <= hoyISO ? '#fee2e2' : '#dbeafe'}; color:${rev.fechaProxima <= hoyISO ? '#dc2626' : '#1d4ed8'};">Regresar: ${escaparTexto(formatearFechaNatural(rev.fechaProxima))}</span>` : ""}
              ${distanciaBadge}
            </div>
          </div>

          <div class="revisita-notas-preview">
            <div style="font-size:11px; font-weight:700; color:#64748b; margin-bottom:2px;">Última conversación (${escaparTexto(ultVisita.fecha)}):</div>
            <div>${escaparTexto(ultVisita.notas)}</div>
          </div>

          <div id="historialVisitas_${rev.id}" style="display:none;" class="revisita-historial-visitas">
            ${(rev.visitas || []).slice(1).map(v => `
              <div class="revisita-item-visita">
                <div class="revisita-item-fecha">${escaparTexto(v.fecha)}</div>
                <div>${escaparTexto(v.notas)}</div>
              </div>
            `).join("")}
          </div>

          <div class="revisita-actions-row">
            <button class="btn-revisita-action add btn-agregar-visita-accion" title="Registrar que volviste a visitar">
              + Visita
            </button>
            ${numVisitas > 1 ? `
              <button class="btn-revisita-action map btn-toggle-historial" title="Ver visitas anteriores">
                Historial (${numVisitas})
              </button>
            ` : ''}
            <button class="btn-revisita-action map btn-ir-revisita" title="Ver en el mapa">
              Ir
            </button>
            <button class="btn-revisita-action nav btn-como-llegar-revisita" title="Abrir ruta paso a paso">
              Cómo llegar
            </button>
            <button class="btn-revisita-action del btn-borrar-revisita" title="Eliminar revisita" style="display:inline-flex; align-items:center; justify-content:center;">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        card.querySelector(".btn-agregar-visita-accion").onclick = () => {
          window.abrirModalAgregarVisita(rev.id, () => {
            renderizarContenido();
          });
        };

        const btnHistorial = card.querySelector(".btn-toggle-historial");
        if (btnHistorial) {
          btnHistorial.onclick = () => {
            const histDiv = card.querySelector(`#historialVisitas_${rev.id}`);
            if (histDiv) {
              const visible = histDiv.style.display !== "none";
              histDiv.style.display = visible ? "none" : "flex";
              btnHistorial.textContent = visible ? `Historial (${numVisitas})` : `Ocultar (${numVisitas})`;
            }
          };
        }

        card.querySelector(".btn-ir-revisita").onclick = () => {
          cerrar();
          irACuadra(rev.territorioId, rev.cuadraId);
        };

        card.querySelector(".btn-como-llegar-revisita").onclick = () => {
          let destLat = rev.lat;
          let destLng = rev.lng;

          if (!destLat || !destLng) {
            const terr = window.todosLosTerritorios.find(t => t._id === rev.territorioId);
            if (terr) {
              terr.eachLayer(pol => {
                if (pol._id === rev.cuadraId && pol.getBounds) {
                  const c = pol.getBounds().getCenter();
                  destLat = c.lat;
                  destLng = c.lng;
                }
              });
            }
          }

          if (destLat && destLng && typeof window.comoLlegarACoord === "function") {
            window.comoLlegarACoord(destLat, destLng, rev.nombre);
          } else {
            window.mostrarToastDiscreto("Ubicación geográfica no disponible", "");
          }
        };

        card.querySelector(".btn-borrar-revisita").onclick = () => {
          window.mostrarConfirmacionModal({
            titulo: "¿Eliminar revisita?",
            mensaje: `¿Estás seguro de eliminar la revisita de "${rev.nombre}" y todo su historial de visitas?`,
            icono: "trash",
            textoConfirmar: "Eliminar",
            peligro: true,
            onConfirm: () => {
              const todas = window.obtenerRevisitasLocales().filter(r => r.id !== rev.id);
              window.guardarRevisitasLocales(todas);
              if (typeof window.eliminarRevisitaNube === "function") {
                window.eliminarRevisitaNube(rev.id);
              }
              if (typeof window.reproducirSonidoClick === "function") {
                window.reproducirSonidoClick("delete");
              }
              window.mostrarToastDiscreto(`Revisita de "${rev.nombre}" eliminada`, "");
              renderizarContenido();
            }
          });
        };

        cont.appendChild(card);
      });
      return;
    }

    // ----------------------------------------------------
    // Pestaña: "Notas de Cuadra" (Notas de cuadras generales)
    // ----------------------------------------------------
    let todasNotas = [];
    window.todosLosTerritorios.forEach(territorio => {
      const notasTerritorio = JSON.parse(localStorage.getItem(territorio._id + "_notas") || "{}");
      territorio.eachLayer(function (pol) {
        const notasPol = notasTerritorio[pol._id];
        if (notasPol && notasPol.length > 0) {
          notasPol.forEach((nota, index) => {
            const txt = typeof nota === "string" ? nota : nota.texto || JSON.stringify(nota);
            if (!txt.startsWith("Trabajado por:")) {
              const rawLbl = pol._label ? String(pol._label).trim() : "";
              const cuadraClean = rawLbl || String(pol._id).replace(/^.*?Cuadra/i, "").replace(/^[a-zA-Z0-9]+_c/i, "");
              todasNotas.push({
                territorioId: territorio._id,
                territorioNum: territorio._id.replace(/\D/g, "") || "Neg",
                cuadraId: pol._id,
                cuadraNum: cuadraClean,
                texto: txt,
                index: index
              });
            }
          });
        }
      });
    });

    if (busquedaTexto) {
      todasNotas = todasNotas.filter(n => n.texto.toLowerCase().includes(busquedaTexto) || String(n.territorioNum).includes(busquedaTexto));
    }

    if (todasNotas.length === 0) {
      cont.innerHTML = '<div style="text-align:center; color:#94a3b8; padding:36px 16px; font-size:14px; font-weight:600;">No tienes notas guardadas en este momento.</div>';
      return;
    }

    todasNotas.forEach(n => {
      const card = document.createElement("div");
      card.className = "card-historial-minimal";
      const etiquetaCuadra = /^cuadra/i.test(String(n.cuadraNum)) ? n.cuadraNum : `Cuadra ${n.cuadraNum}`;

      card.innerHTML = `
        <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
          <div style="background:#fef3c7; color:#b45309; font-weight:800; font-size:13.5px; border-radius:12px; padding:6px 10px; min-width:38px; text-align:center; flex-shrink:0;">
            T-${n.territorioNum}
          </div>
          <div style="min-width:0; flex:1;">
            <div style="font-weight:700; color:#1e293b; font-size:14px; line-height:1.35; word-break:break-word;">
              ${escaparTexto(n.texto)}
            </div>
            <div style="font-size:11.5px; color:#64748b; margin-top:2px;">
              ${escaparTexto(etiquetaCuadra)}
            </div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
          <button class="btn-action-square btn-ir-nota" title="Ir a la cuadra en el mapa" style="background:#eff6ff; color:#2563eb; font-weight:700; font-size:12.5px; padding:0 10px; width:auto; height:34px; border-radius:10px;">
            <span>Ir</span>
          </button>
          <button class="btn-action-square btn-eliminar-nota" title="Eliminar nota" style="background:#fee2e2; color:#dc2626; width:34px; height:34px; border-radius:10px; display:inline-flex; align-items:center; justify-content:center;">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;

      card.querySelector(".btn-ir-nota").onclick = () => {
        cerrar();
        irACuadra(n.territorioId, n.cuadraId);
      };

      card.querySelector(".btn-eliminar-nota").onclick = () => {
        window.mostrarConfirmacionModal({
          titulo: "¿Eliminar nota?",
          mensaje: "¿Deseas eliminar esta nota de la cuadra?",
          icono: "trash",
          textoConfirmar: "Eliminar",
          peligro: true,
          onConfirm: () => {
            const notasTerr = JSON.parse(localStorage.getItem(n.territorioId + "_notas") || "{}");
            if (notasTerr[n.cuadraId]) {
              notasTerr[n.cuadraId].splice(n.index, 1);
              if (notasTerr[n.cuadraId].length === 0) delete notasTerr[n.cuadraId];
              localStorage.setItem(n.territorioId + "_notas", JSON.stringify(notasTerr));
            }
            if (typeof window.reproducirSonidoClick === "function") {
              window.reproducirSonidoClick("delete");
            }
            window.mostrarToastDiscreto("Nota eliminada", "");
            window.refrescarIndicadoresNotas();
            renderizarContenido();
          }
        });
      };

      cont.appendChild(card);
    });
  }

  renderizarContenido();
}

function escaparTexto(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --------------------------------------------------------------------------------------
// Vinculación de eventos al botón de Revisitas (en barra inferior)
// --------------------------------------------------------------------------------------
function inicializarEventosNotas() {
  const btnNotas = document.getElementById("btnMostrarTodasNotas");
  if (!btnNotas) return;

  btnNotas.addEventListener("click", (e) => {
    e.preventDefault();
    abrirModalTodasNotas();
  });

  btnNotas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    abrirModalTodasNotas();
  });

  setTimeout(() => {
    window.refrescarIndicadoresNotas();
  }, 1000);
}


// --------------------------------------------------------------------------------------
// Respaldo y Restauración Completa de Notas (Revisitas + Notas de Cuadras)
// --------------------------------------------------------------------------------------
window.descargarCopiaCompletaNotas = function () {
  const revisitas = window.obtenerRevisitasLocales() || [];
  const casasMarcadas = window.obtenerCasasMarcadas() || [];
  const cuadrasNotas = {};
  let totalNotasCuadras = 0;

  Object.keys(localStorage).forEach(k => {
    if (k.endsWith("_notas")) {
      try {
        const val = JSON.parse(localStorage.getItem(k));
        if (val && Object.keys(val).length > 0) {
          cuadrasNotas[k] = val;
          totalNotasCuadras += Object.keys(val).length;
        }
      } catch (e) {}
    }
  });

  if (revisitas.length === 0 && totalNotasCuadras === 0 && casasMarcadas.length === 0) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("No tienes notas ni revisitas guardadas para respaldar");
    }
    return;
  }

  const paquete = {
    app: "TerRosa",
    version: 3,
    fecha: new Date().toISOString(),
    revisitas: revisitas,
    cuadrasNotas: cuadrasNotas,
    casasMarcadas: casasMarcadas
  };

  const ahora = new Date();
  const fStr = `${ahora.getFullYear()}-${String(ahora.getMonth()+1).padStart(2,'0')}-${String(ahora.getDate()).padStart(2,'0')}`;
  const nombreArch = `terrosa_respaldo_notas_${fStr}.json`;
  const jsonContenido = JSON.stringify(paquete, null, 2);

  if (window.TerRosaAndroid && typeof window.TerRosaAndroid.saveTextFile === "function") {
    window.TerRosaAndroid.saveTextFile(jsonContenido, nombreArch, "application/json");
  } else {
    const str = "data:text/json;charset=utf-8," + encodeURIComponent(jsonContenido);
    const dl = document.createElement("a");
    dl.setAttribute("href", str);
    dl.setAttribute("download", nombreArch);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
  }

  if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("success");
  if (typeof window.mostrarToastDiscreto === "function") {
    window.mostrarToastDiscreto("Copia de seguridad descargada con éxito");
  }
};

window.restaurarCopiaCompletaNotas = function (file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const data = JSON.parse(e.target.result);
      let countRev = 0;
      let countCuadras = 0;

      // 1. Restaurar revisitas
      let listaRev = [];
      if (Array.isArray(data)) {
        listaRev = data;
      } else if (data && Array.isArray(data.revisitas)) {
        listaRev = data.revisitas;
      }

      if (listaRev.length > 0) {
        const actuales = window.obtenerRevisitasLocales() || [];
        const mapa = new Map(actuales.map(r => [r.id, r]));
        listaRev.forEach(r => {
          if (r && r.id) {
            mapa.set(r.id, r);
            countRev++;
          }
        });
        localStorage.setItem("terrosa_revisitas_data", JSON.stringify(Array.from(mapa.values())));
      }

      // 2. Restaurar notas de cuadras
      if (data && data.cuadrasNotas && typeof data.cuadrasNotas === "object") {
        Object.keys(data.cuadrasNotas).forEach(k => {
          if (k.endsWith("_notas")) {
            localStorage.setItem(k, JSON.stringify(data.cuadrasNotas[k]));
            countCuadras++;
          }
        });
      }

      // 3. Restaurar casas marcadas
      if (data && Array.isArray(data.casasMarcadas) && data.casasMarcadas.length > 0) {
        const actualesCm = window.obtenerCasasMarcadas() || [];
        const mapaCm = new Map(actualesCm.map(c => [c.id, c]));
        data.casasMarcadas.forEach(c => {
          if (c && c.id) mapaCm.set(c.id, c);
        });
        guardarCasasMarcadas(Array.from(mapaCm.values()));
      }

      if (typeof window.refrescarIndicadoresNotas === "function") {
        window.refrescarIndicadoresNotas();
      }
      if (typeof window.reproducirSonidoClick === "function") {
        window.reproducirSonidoClick("success");
      }
      if (typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto(`Restauradas ${countRev} revisitas y notas de ${countCuadras} territorios`);
      }
    } catch (err) {
      if (typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto("Error al leer el archivo de copia de notas");
      }
    }
  };
  reader.readAsText(file);
};


// --------------------------------------------------------------------------------------
// Casas Marcadas (No volver a visitar) - Marcador ✕ en el mapa
// --------------------------------------------------------------------------------------
window.abrirModalCasaMarcadaMenu = function () {
  const menu = document.getElementById("menuContextual");
  const tId = menu ? (menu.getAttribute("data-territorio-id") || "") : "";
  const cId = menu ? (menu.getAttribute("data-cuadra-id") || "") : "";
  const titulo = menu ? (menu.getAttribute("data-titulo") || "Cuadra") : "Cuadra";
  const lat = parseFloat(menu ? (menu.getAttribute("data-tap-lat") || menu.getAttribute("data-lat") || "0") : "0");
  const lng = parseFloat(menu ? (menu.getAttribute("data-tap-lng") || menu.getAttribute("data-lng") || "0") : "0");
  if (typeof window.ocultarMenu === "function") window.ocultarMenu(true);
  window.abrirModalCasaMarcada(tId, cId, titulo, lat, lng);
};

window.abrirModalCasaMarcada = function (territorioId, cuadraId, titulo, lat, lng) {
  const prev = document.getElementById("modalCasaMarcada");
  if (prev) prev.remove();

  const modalFondo = document.createElement("div");
  modalFondo.id = "modalCasaMarcada";
  modalFondo.className = "terrosa-modal-overlay";
  modalFondo.style.zIndex = "1000004";

  modalFondo.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:345px; padding:22px 20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="width:24px; height:24px; border-radius:50%; background:#fef2f2; border:2px solid #dc2626; color:#dc2626; font-weight:900; font-size:13px; display:inline-flex; align-items:center; justify-content:center;">✕</span>
          <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a;">Casa marcada</h3>
        </div>
        <button id="cerrarModalCasaMarcadaX" class="btn-icon-square">✕</button>
      </div>
      <div style="font-size:12.5px; color:#64748b; margin-bottom:10px; font-weight:600;">${escaparTexto(titulo)}</div>
      <textarea id="inputCasaMarcadaDetalle" rows="3" placeholder="Ej. Casa azul #123, pidió no volver..." style="
        width: 100%;
        padding: 11px 14px;
        border-radius: 14px;
        border: 1.5px solid #cbd5e1;
        background: #f8fafc;
        color: #0f172a;
        font-family: inherit;
        font-size: 14px;
        margin-bottom: 14px;
        resize: none;
        box-sizing: border-box;
        outline: none;
      "></textarea>
      <div style="display:flex; gap:8px;">
        <button id="cancelarCasaMarcada" style="
          flex:1;
          background: #f1f5f9;
          border: none;
          border-radius: 12px;
          color: #475569;
          font-weight: 700;
          padding: 11px 15px;
          font-size: 13.5px;
          cursor: pointer;
        ">Cancelar</button>
        <button id="guardarCasaMarcada" style="
          flex:1;
          background: linear-gradient(135deg, #dc2626, #b91c1c);
          border: none;
          border-radius: 12px;
          color: white;
          font-weight: 800;
          padding: 11px 15px;
          font-size: 13.5px;
          cursor: pointer;
          box-shadow: 0 3px 10px rgba(220,38,38,0.3);
        ">Marcar (✕)</button>
      </div>
    </div>
  `;

  document.body.appendChild(modalFondo);

  const cerrar = () => {
    if (document.body.contains(modalFondo)) document.body.removeChild(modalFondo);
  };

  modalFondo.querySelector("#cancelarCasaMarcada").onclick = cerrar;
  modalFondo.querySelector("#cerrarModalCasaMarcadaX").onclick = cerrar;

  const input = modalFondo.querySelector("#inputCasaMarcadaDetalle");
  setTimeout(() => input.focus(), 80);

  modalFondo.querySelector("#guardarCasaMarcada").onclick = () => {
    const detalle = input.value.trim() || "No visitar";
    const lista = window.obtenerCasasMarcadas();
    const nuevaCasa = {
      id: "cm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      territorioId: territorioId || "",
      cuadraId: cuadraId || "",
      titulo: titulo || "Casa marcada",
      lat: Number(lat) || 0,
      lng: Number(lng) || 0,
      detalle: detalle,
      fecha: new Date().toISOString()
    };
    lista.push(nuevaCasa);
    guardarCasasMarcadas(lista);
    if (typeof window.subirCasaMarcadaNube === "function") {
      window.subirCasaMarcadaNube(nuevaCasa);
    }
    cerrar();
    if (typeof window.refrescarIndicadoresNotas === "function") {
      window.refrescarIndicadoresNotas();
    }
    if (typeof window.reproducirSonidoClick === "function") {
      window.reproducirSonidoClick("success");
    }
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Casa marcada en el mapa");
    }
  };
};

window.mostrarDetalleCasaMarcada = function (casaId) {
  const lista = window.obtenerCasasMarcadas();
  const casa = lista.find(c => c.id === casaId);
  if (!casa) return;

  const prev = document.getElementById("modalDetalleCasaMarcada");
  if (prev) prev.remove();

  let fechaTexto = "";
  try {
    const f = new Date(casa.fecha);
    if (!isNaN(f.getTime())) {
      fechaTexto = f.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
    }
  } catch (e) {}

  const modalFondo = document.createElement("div");
  modalFondo.id = "modalDetalleCasaMarcada";
  modalFondo.className = "terrosa-modal-overlay";
  modalFondo.style.zIndex = "1000004";

  modalFondo.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:340px; padding:20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="width:24px; height:24px; border-radius:50%; background:#fef2f2; border:2px solid #dc2626; color:#dc2626; font-weight:900; font-size:13px; display:inline-flex; align-items:center; justify-content:center;">✕</span>
          <h3 style="margin:0; font-size:16.5px; font-weight:800; color:#dc2626;">Casa marcada</h3>
        </div>
        <button id="cerrarDetalleCasaMarcadaX" class="btn-icon-square">✕</button>
      </div>
      <div style="font-size:12.5px; color:#64748b; font-weight:600; margin-bottom:8px;">
        ${escaparTexto(casa.titulo || "")}${fechaTexto ? ` · ${escaparTexto(fechaTexto)}` : ""}
      </div>
      <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:12px; padding:12px; color:#7f1d1d; font-size:14px; font-weight:600; margin-bottom:14px; word-break:break-word;">
        ${escaparTexto(casa.detalle || "No visitar")}
      </div>
      <div style="display:flex; gap:8px;">
        ${(typeof window.getModoActual === "function" && window.getModoActual() === "capitan") ? `<button id="btnQuitarCasaMarcada" style="
          flex:1;
          background:#fee2e2;
          border:none;
          border-radius:12px;
          color:#dc2626;
          font-weight:700;
          padding:11px 14px;
          font-size:13.5px;
          cursor:pointer;
        ">Quitar marca</button>` : ""}
        <button id="btnCerrarDetalleCasaMarcada" style="
          flex:1;
          background:#f1f5f9;
          border:none;
          border-radius:12px;
          color:#334155;
          font-weight:700;
          padding:11px 14px;
          font-size:13.5px;
          cursor:pointer;
        ">Cerrar</button>
      </div>
    </div>
  `;

  document.body.appendChild(modalFondo);

  const cerrar = () => {
    if (document.body.contains(modalFondo)) document.body.removeChild(modalFondo);
  };

  modalFondo.querySelector("#cerrarDetalleCasaMarcadaX").onclick = cerrar;
  modalFondo.querySelector("#btnCerrarDetalleCasaMarcada").onclick = cerrar;
  const btnQuitarCm = modalFondo.querySelector("#btnQuitarCasaMarcada");
  if (btnQuitarCm) btnQuitarCm.onclick = () => {
    const nueva = window.obtenerCasasMarcadas().filter(c => c.id !== casaId);
    guardarCasasMarcadas(nueva);
    if (typeof window.eliminarCasaMarcadaNube === "function") {
      window.eliminarCasaMarcadaNube(casaId);
    }
    cerrar();
    if (typeof window.refrescarIndicadoresNotas === "function") {
      window.refrescarIndicadoresNotas();
    }
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Casa marcada eliminada");
    }
  };
};


window.addEventListener("load", () => {
  setTimeout(() => {
    if (typeof window.verificarAlarmaRevisitasHoy === "function") {
      window.verificarAlarmaRevisitasHoy();
    }
  }, 2400);
});


window.abrirCalendarioVisual = function (fechaInicialISO, onSeleccionar) {
  const prev = document.getElementById("modalCalendarioVisualRev");
  if (prev) prev.remove();

  const hoyISO = obtenerFechaLocalISO();
  let refDate = new Date();
  if (fechaInicialISO && /^\d{4}-\d{2}-\d{2}$/.test(fechaInicialISO)) {
    const [yy, mm, dd] = fechaInicialISO.split("-").map(Number);
    refDate = new Date(yy, mm - 1, dd);
  }
  let viewYear = refDate.getFullYear();
  let viewMonth = refDate.getMonth();

  const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const diasSem = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];

  const modal = document.createElement("div");
  modal.id = "modalCalendarioVisualRev";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000015";
  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:330px; padding:18px 16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <button type="button" id="calPrevMes" class="btn-icon-square" style="width:32px; height:32px;">‹</button>
        <div id="calTituloMes" style="font-size:15.5px; font-weight:800; color:#0f172a;"></div>
        <button type="button" id="calNextMes" class="btn-icon-square" style="width:32px; height:32px;">›</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(7,1fr); gap:4px; text-align:center; font-size:11px; font-weight:700; color:#64748b; margin-bottom:6px;">
        ${diasSem.map(d => `<div>${d}</div>`).join("")}
      </div>
      <div id="calGridDias" style="display:grid; grid-template-columns:repeat(7,1fr); gap:4px; margin-bottom:14px;"></div>
      <div style="display:flex; gap:8px;">
        <button type="button" id="calBtnLimpiar" style="flex:1; background:#f1f5f9; border:none; border-radius:10px; padding:9px; font-size:12.5px; font-weight:700; color:#475569; cursor:pointer;">Quitar fecha</button>
        <button type="button" id="calBtnCerrar" style="flex:1; background:#e2e8f0; border:none; border-radius:10px; padding:9px; font-size:12.5px; font-weight:700; color:#334155; cursor:pointer;">Cancelar</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const renderMes = () => {
    const titulo = modal.querySelector("#calTituloMes");
    const grid = modal.querySelector("#calGridDias");
    if (titulo) titulo.textContent = `${meses[viewMonth]} ${viewYear}`;
    if (!grid) return;
    grid.innerHTML = "";

    const primerDia = new Date(viewYear, viewMonth, 1).getDay();
    const diasEnMes = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (let i = 0; i < primerDia; i++) {
      grid.appendChild(document.createElement("div"));
    }

    for (let d = 1; d <= diasEnMes; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const esHoy = iso === hoyISO;
      const esSel = iso === fechaInicialISO;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(d);
      btn.style.cssText = `
        height:36px; border-radius:10px; border:${esHoy && !esSel ? "1.5px solid #2563eb" : "none"};
        background:${esSel ? "#2563eb" : (esHoy ? "#eff6ff" : "transparent")};
        color:${esSel ? "#ffffff" : (esHoy ? "#1d4ed8" : "#0f172a")};
        font-weight:${esSel || esHoy ? "800" : "600"}; font-size:13.5px; cursor:pointer;
      `;
      btn.onclick = () => {
        modal.remove();
        if (typeof onSeleccionar === "function") onSeleccionar(iso);
      };
      grid.appendChild(btn);
    }
  };

  renderMes();
  modal.querySelector("#calPrevMes").onclick = () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderMes();
  };
  modal.querySelector("#calNextMes").onclick = () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderMes();
  };
  modal.querySelector("#calBtnLimpiar").onclick = () => {
    modal.remove();
    if (typeof onSeleccionar === "function") onSeleccionar("");
  };
  modal.querySelector("#calBtnCerrar").onclick = () => modal.remove();
};
