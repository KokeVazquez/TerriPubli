// ==============================================================================================================================
// === REGISTRO DE SERVICE WORKER (PWA) Y AVISO DE ACTUALIZACIÓN ===
// ==============================================================================================================================

(function () {
  const APP_VERSION_ACTUAL = "v100";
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
