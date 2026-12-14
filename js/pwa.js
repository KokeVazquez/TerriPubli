// ==============================================================================================================================
// === REGISTRO DE SERVICE WORKER (PWA) Y AVISO DE ACTUALIZACIÓN ===
// ==============================================================================================================================

(function () {
  const APP_VERSION_ACTUAL = "v107";
  const extraerNumVersion = (v) => {
    const m = String(v || "").match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  };

  function mostrarBannerActualizacion(onActualizar) {
    if (document.getElementById("bannerNuevaVersionTerRosa")) return;

    const banner = document.createElement("div");
    banner.id = "bannerNuevaVersionTerRosa";
    banner.style.cssText = `
      position: fixed;
      left: 50%;
      bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 1000015;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 14px;
      border-radius: 14px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.35);
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: calc(100vw - 28px);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    `;
    banner.innerHTML = `
      <span style="font-size:12.5px; font-weight:700; line-height:1.25;">Hay una versión nueva disponible</span>
      <button type="button" id="btnActualizarTerRosaAhora" style="
        background: #2563eb;
        color: #ffffff;
        border: none;
        border-radius: 9px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      ">Actualizar</button>
    `;
    document.body.appendChild(banner);

    const btn = banner.querySelector("#btnActualizarTerRosaAhora");
    if (btn) {
      btn.onclick = async () => {
        btn.disabled = true;
        btn.textContent = "Actualizando...";
        try {
          await onActualizar();
        } catch (e) {
          window.location.reload();
        }
      };
    }
  }

  async function aplicarActualizacionCompleta(swWaiting, versionDestino) {
    if (versionDestino) {
      try { sessionStorage.setItem("terrosa_actualizando_a", versionDestino); } catch (e) {}
    }
    if (swWaiting) {
      try { swWaiting.postMessage({ type: "SKIP_WAITING" }); } catch (e) {}
    }
    if (window.TerRosaAndroid && typeof window.TerRosaAndroid.clearWebCache === "function") {
      try { window.TerRosaAndroid.clearWebCache(); } catch (e) {}
    }
    if ("caches" in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      } catch (e) {}
    }
    window.location.reload();
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      if (!window.location.protocol.startsWith("http")) return;

      navigator.serviceWorker.register("./sw.js")
        .then((registration) => {
          if (registration.waiting) {
            mostrarBannerActualizacion(() => aplicarActualizacionCompleta(registration.waiting));
          }

          registration.addEventListener("updatefound", () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                mostrarBannerActualizacion(() => aplicarActualizacionCompleta(newWorker));
              }
            });
          });

          registration.update().catch(() => {});

          // Comprobar también versión remota en sw.js por si el WebView tiene caché HTTP
          fetch("./sw.js?t=" + Date.now(), { cache: "no-store" })
            .then(r => (r.ok ? r.text() : ""))
            .then(txt => {
              const m = txt.match(/territorios-cache-(v\d+)/);
              if (!m || !m[1]) return;
              const remoteVer = m[1];
              const yaIntentada = sessionStorage.getItem("terrosa_actualizando_a") === remoteVer;
              if (extraerNumVersion(remoteVer) > extraerNumVersion(APP_VERSION_ACTUAL) && !yaIntentada) {
                mostrarBannerActualizacion(() => aplicarActualizacionCompleta(registration.waiting, remoteVer));
              }
            })
            .catch(() => {});
        })
        .catch(() => {});
    });
  }
})();


// --------------------------------------------------------------------------------------
// Descarga de Mapa Offline (Calles OSM + Sincronización de Datos para uso sin internet)
// --------------------------------------------------------------------------------------
window.descargarMapaOffline = async function () {
  if (!navigator.onLine) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Conéctate a internet para descargar el mapa");
    }
    return;
  }
  if (!("caches" in window)) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Tu navegador no soporta descarga sin conexión");
    }
    return;
  }

  const prev = document.getElementById("modalDescargaOffline");
  if (prev) prev.remove();

  let cancelado = false;

  const modal = document.createElement("div");
  modal.id = "modalDescargaOffline";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000010";
  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:345px; padding:22px 20px; text-align:center;">
      <h3 style="margin:0 0 6px 0; font-size:17.5px; font-weight:800; color:#0f172a;">Descargando mapa offline</h3>
      <p id="txtEstadoDescargaOffline" style="font-size:12.5px; color:#64748b; margin:0 0 14px 0;">
        Preparando calles y territorios para usar sin internet...
      </p>
      <div style="width:100%; height:10px; background:#e2e8f0; border-radius:999px; overflow:hidden; margin-bottom:10px;">
        <div id="barraDescargaOffline" style="width:0%; height:100%; background:linear-gradient(90deg,#2563eb,#38bdf8); transition:width 0.15s ease;"></div>
      </div>
      <div id="txtConteoDescargaOffline" style="font-size:12px; font-weight:700; color:#475569; margin-bottom:16px;">0%</div>
      <button id="btnCancelarDescargaOffline" style="
        width:100%; background:#f1f5f9; border:none; border-radius:12px; color:#475569; font-weight:700; padding:10px; font-size:13.5px; cursor:pointer;
      ">Cancelar</button>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector("#btnCancelarDescargaOffline").onclick = () => {
    cancelado = true;
    if (document.body.contains(modal)) modal.remove();
  };

  // 1. Sincronizar datos de nube (revisitas, notas, casas marcadas)
  if (typeof window.sincronizarTodoConNube === "function") {
    try { await window.sincronizarTodoConNube(true); } catch (e) {}
  }

  // 2. Calcular tiles necesarios (z14, z15, z16 del área general + z17 por territorio)
  const lon2tile = (lon, zoom) => Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
  const lat2tile = (lat, zoom) => Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * Math.pow(2, zoom));

  const urlsSet = new Set();
  const subs = ["a", "b", "c"];
  const addBBoxTiles = (south, west, north, east, z) => {
    const xMin = lon2tile(west, z);
    const xMax = lon2tile(east, z);
    const yMin = lat2tile(north, z);
    const yMax = lat2tile(south, z);
    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) {
        const sub = subs[(x + y) % 3];
        urlsSet.add(`https://${sub}.tile.openstreetmap.org/${z}/${x}/${y}.png`);
      }
    }
  };

  const terrs = Array.isArray(window.todosLosTerritorios) ? window.todosLosTerritorios : [];
  let gSouth = 90, gWest = 180, gNorth = -90, gEast = -180;
  terrs.forEach(t => {
    try {
      const b = t.getBounds();
      if (!b || !b.isValid()) return;
      gSouth = Math.min(gSouth, b.getSouth());
      gWest = Math.min(gWest, b.getWest());
      gNorth = Math.max(gNorth, b.getNorth());
      gEast = Math.max(gEast, b.getEast());
      addBBoxTiles(b.getSouth(), b.getWest(), b.getNorth(), b.getEast(), 17);
    } catch (e) {}
  });

  if (gSouth <= gNorth && gWest <= gEast) {
    [14, 15, 16].forEach(z => addBBoxTiles(gSouth, gWest, gNorth, gEast, z));
  } else {
    [14, 15, 16].forEach(z => addBBoxTiles(32.33, -117.10, 32.42, -117.02, z));
  }

  const urls = Array.from(urlsSet);
  const total = urls.length;
  const cache = await caches.open("terrosa-offline-tiles-v1");

  let completados = 0;
  const txtEstado = modal.querySelector("#txtEstadoDescargaOffline");
  const txtConteo = modal.querySelector("#txtConteoDescargaOffline");
  const barra = modal.querySelector("#barraDescargaOffline");

  const actualizarUI = () => {
    const pct = total > 0 ? Math.min(100, Math.round((completados / total) * 100)) : 100;
    if (barra) barra.style.width = pct + "%";
    if (txtConteo) txtConteo.textContent = `${pct}% (${completados} / ${total})`;
  };
  actualizarUI();

  const BATCH_SIZE = 4;
  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    if (cancelado) return;
    const lote = urls.slice(i, i + BATCH_SIZE);
    await Promise.all(lote.map(async (url) => {
      if (cancelado) return;
      try {
        const ya = await cache.match(url, { ignoreSearch: true });
        if (!ya) {
          const resp = await fetch(url, { mode: "cors" });
          if (resp && resp.ok) {
            await cache.put(url, resp);
          }
        }
      } catch (e) {}
      completados++;
    }));
    actualizarUI();
  }

  if (cancelado) return;
  if (txtEstado) txtEstado.textContent = "Mapa listo. Ya puedes usar territorios, calles, notas y GPS sin internet.";
  const btn = modal.querySelector("#btnCancelarDescargaOffline");
  if (btn) {
    btn.textContent = "Listo";
    btn.style.background = "linear-gradient(135deg,#16a34a,#15803d)";
    btn.style.color = "#ffffff";
  }
  if (typeof window.reproducirSonidoClick === "function") {
    window.reproducirSonidoClick("success");
  }
};


// --------------------------------------------------------------------------------------
// Guía / Botón de Instalación PWA (Android 1-toque & iPhone Safari 2 pasos)
// --------------------------------------------------------------------------------------
(function () {
  let deferredPrompt = null;

  function esAppInstalada() {
    return Boolean(
      window.TerRosaAndroid ||
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
  }

  window.abrirGuiaInstalacionApp = async function () {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        const btnMenu = document.getElementById("btnMenuInstalarApp");
        if (btnMenu) btnMenu.style.display = "none";
        return;
      } catch (e) {}
    }

    const prev = document.getElementById("modalGuiaInstalarApp");
    if (prev) prev.remove();

    const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const pasosHtml = esIOS
      ? `
        <div style="text-align:left; font-size:13px; color:#334155; display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 12px;">
            <b>1. Abre en Safari:</b> si abriste el enlace dentro de WhatsApp, toca el ícono de brújula o <i>"Abrir en Safari"</i>.
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 12px;">
            <b>2. Agrega el ícono:</b> toca el botón <b>Compartir</b> (cuadrito con flecha ↑) y elige <b>"Agregar a pantalla de inicio"</b>.
          </div>
        </div>
      `
      : `
        <div style="text-align:left; font-size:13px; color:#334155; display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 12px;">
            <b>1. Abre en Chrome:</b> si estás en el navegador interno de WhatsApp, toca los 3 puntos <b>⋮ → Abrir en Chrome</b>.
          </div>
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 12px;">
            <b>2. Instala la app:</b> toca los 3 puntos <b>⋮ → "Instalar aplicación"</b> (o <i>"Agregar a la pantalla principal"</i>).
          </div>
        </div>
      `;

    const modal = document.createElement("div");
    modal.id = "modalGuiaInstalarApp";
    modal.className = "terrosa-modal-overlay";
    modal.style.zIndex = "1000012";
    modal.innerHTML = `
      <div class="terrosa-modal-card" style="max-width:345px; padding:22px 20px; text-align:center;">
        <h3 style="margin:0 0 8px 0; font-size:17.5px; font-weight:800; color:#0f172a;">Instalar TerRosa</h3>
        <p style="font-size:12.5px; color:#64748b; margin:0 0 12px 0;">
          Ponla en tu pantalla de inicio como aplicación:
        </p>
        ${pasosHtml}
        <button id="btnCerrarGuiaInstalar" style="
          width:100%; background:linear-gradient(135deg,#2563eb,#1d4ed8); border:none; border-radius:12px;
          color:#ffffff; font-weight:800; padding:11px; font-size:13.5px; cursor:pointer;
        ">Entendido</button>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#btnCerrarGuiaInstalar").onclick = () => modal.remove();
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const btnMenu = document.getElementById("btnMenuInstalarApp");
    if (btnMenu) btnMenu.style.display = "block";
  });

  window.addEventListener("load", () => {
    if (esAppInstalada()) return;
    const btnMenu = document.getElementById("btnMenuInstalarApp");
    if (btnMenu) btnMenu.style.display = "block";

    const yaDescartado = localStorage.getItem("terrosa_install_banner_oculto") === "1";
    const esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!esMovil || yaDescartado) return;

    setTimeout(() => {
      if (esAppInstalada() || document.getElementById("bannerInstalarTerRosa")) return;
      const pill = document.createElement("div");
      pill.id = "bannerInstalarTerRosa";
      pill.style.cssText = `
        position: fixed;
        left: 50%;
        bottom: calc(82px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        z-index: 1000001;
        background: #0f172a;
        color: #ffffff;
        padding: 8px 12px;
        border-radius: 999px;
        box-shadow: 0 10px 26px rgba(15, 23, 42, 0.32);
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      `;
      pill.innerHTML = `
        <span style="font-size:12px; font-weight:700; white-space:nowrap;">¿Instalar TerRosa?</span>
        <button type="button" id="btnPillInstalarAhora" style="
          background:#2563eb; color:#fff; border:none; border-radius:999px;
          padding:5px 11px; font-size:11.5px; font-weight:800; cursor:pointer;
        ">Instalar</button>
        <button type="button" id="btnPillInstalarCerrar" style="
          background:#1e293b; color:#cbd5e1; border:none; border-radius:50%;
          width:24px; height:24px; font-weight:800; cursor:pointer;
        ">✕</button>
      `;
      document.body.appendChild(pill);
      pill.querySelector("#btnPillInstalarAhora").onclick = () => {
        pill.remove();
        window.abrirGuiaInstalacionApp();
      };
      pill.querySelector("#btnPillInstalarCerrar").onclick = () => {
        localStorage.setItem("terrosa_install_banner_oculto", "1");
        pill.remove();
      };
    }, 4500);
  });
})();
