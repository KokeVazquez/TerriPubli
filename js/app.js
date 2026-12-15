// ==============================================================================================================================
// === APP PRINCIPAL: TERRITORIOS ROSARIO ===
// ==============================================================================================================================

// ==============================================================================================================================
// 1. Inicialización del Mapa
// ==============================================================================================================================
const TOTAL_CUADRAS = 389; // número total de polígonos/cuadras

// Renderer SVG con padding extendido para evitar recortes al arrastrar o hacer zoom
var myRenderer = L.svg({ padding: 1.5 });

var map = L.map("map", {
  renderer: myRenderer,
  tap: false,               // Desactiva emulación antigua de tap en iOS para permitir toques nativos precisos
  dragging: true,           // Arrastre fluido nativo con 1 dedo
  touchZoom: true,          // Zoom táctil nativo con 2 dedos
  maxZoom: 22,
  minZoom: 10,
  zoomControl: false,
  doubleClickZoom: false,
  zoomSnap: 0,              // Zoom fluido y continuo como una foto (sin saltos)
  zoomDelta: 0.25,          // Pasos finos
  wheelPxPerZoomLevel: 100, // Suavidad en rueda de ratón o gestos
  fadeAnimation: true,
  zoomAnimation: true
});

// Prevenir pull-to-refresh del navegador pero PERMITIR scroll libre en cualquier menú, lista, dropdown o modal
document.addEventListener('touchmove', function (e) {
  // 1. Si el toque ocurre en cualquier lista o contenedor scrolleable (dropdowns, S-12, historial, selectores, modales)
  if (e.target.closest('.s12-select-options-list, .s12-select-dropdown, .s12-modal-scroll, .s12-modal-container, .options, .custom-select, #listaResultadosCalles, .modal-buscar-calle-card, .menu-panel, .info-cuadra-modal, .modal-contenedor, .filtro-historial-body, .lista-items-historial, .panel-semaforo-hoy, .lista-scroll, select, option')) {
    return; // Dejar scrollear libremente con el dedo
  }

  // 2. Si cualquier elemento ancestro tiene scroll disponible
  let node = e.target;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.id === "map" || (node.classList && node.classList.contains("leaflet-container"))) {
      break;
    }
    if (node.scrollHeight > node.clientHeight && node.clientHeight > 0) {
      const oy = window.getComputedStyle(node).overflowY;
      if (oy === "auto" || oy === "scroll") {
        return; // Permitir scroll libre
      }
    }
    node = node.parentElement;
  }

  // 3. En el mapa o fondo fijo: bloquear scroll nativo para permitir arrastre fluido del mapa
  if (e.cancelable) {
    e.preventDefault();
  }
}, { passive: false });

// Función global para cerrar el menú hamburguesa desde cualquier parte
window.cerrarMenuHamburguesa = function () {
  const menuPanel = document.getElementById("menu-panel");
  if (menuPanel && menuPanel.classList.contains("show")) {
    menuPanel.classList.remove("show");
  }
};

// Centro y zoom equilibrados para vista general de Área Grande
var CENTRO_AREA_GRANDE = [28.6107, -106.0699];
var ZOOM_AREA_GRANDE = 14.5;
var boundsIniciales = L.latLngBounds([[28.601, -106.088], [28.620, -106.052]]);

map.setView(CENTRO_AREA_GRANDE, ZOOM_AREA_GRANDE);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap",
  maxZoom: 22,
  maxNativeZoom: 19,
  subdomains: ["a", "b", "c"],
  keepBuffer: 10,
  updateWhenIdle: false,
  updateWhenZooming: true
}).addTo(map);

// ==============================================================================================================================
// 2. Variables Globales de Estado
// ==============================================================================================================================
let territorioActivo = null;
let etiquetasActivas = [];
window.indicadoresNotas = window.indicadoresNotas || [];
var overlayGris = null;

// ==============================================================================================================================
// 3. Indicador de Carga (Loader)
// ==============================================================================================================================
function mostrarLoader() {
  const loader = document.getElementById("loader");
  if (loader) loader.style.display = "flex";
}

function ocultarLoader() {
  const loader = document.getElementById("loader");
  if (loader) loader.style.display = "none";
}

function flyWithLoader(bounds, callback) {
  mostrarLoader();
  let finalizado = false;

  function concluir() {
    if (finalizado) return;
    finalizado = true;
    ocultarLoader();
    if (callback) callback();
  }

  // Fallback de seguridad por si el mapa ya está en esos mismos límites y Leaflet no emite 'moveend'
  const timerSeguridad = setTimeout(concluir, 850);

  map.once("moveend", function () {
    clearTimeout(timerSeguridad);
    concluir();
  });

  // Encuadrar respetando el espacio de la cabecera superior y la barra inferior
  map.flyToBounds(bounds, {
    paddingTopLeft: [20, 92],
    paddingBottomRight: [20, 98],
    duration: 0.7
  });
}

// ==============================================================================================================================
// 4. Menú Contextual en Mapa
// ==============================================================================================================================
// Se utiliza la función protegida ocultarMenu() definida en territoriobase.js
map.on("click", function () {
  if (typeof window.cerrarMenuHamburguesa === "function") {
    window.cerrarMenuHamburguesa();
  }
  if (typeof ocultarMenu === "function") {
    ocultarMenu(false);
  }
});

map.on("movestart", function () {
  if (typeof window.cerrarMenuHamburguesa === "function") {
    window.cerrarMenuHamburguesa();
  }
});

// ==============================================================================================================================
// 5. Enfocar Territorio y Etiquetas
// ==============================================================================================================================
function enfocarTerritorio(grupo) {
  territorioActivo = grupo;
  window.territorioActivo = grupo;

  // Actualizar URL en barra del navegador con deep link (?t=X) sin recargar la página
  try {
    if (grupo && grupo._id && window.history && window.history.replaceState) {
      const numMatch = String(grupo._id).match(/(\d+)/);
      const paramVal = numMatch ? numMatch[1] : (String(grupo._id).toLowerCase().includes("negocios") ? "negocios" : grupo._id);
      const url = new URL(window.location);
      url.searchParams.set("t", paramVal);
      url.searchParams.delete("c");
      window.history.replaceState(null, "", url.toString());
    }
  } catch (e) {}

  // Asegurar que los colores correspondan al modo activo (colorido en Publicador, grises en Capitán)
  if (typeof window.ejecutarFiltroFecha === "function" && window.hayFiltroFechaActivo && window.hayFiltroFechaActivo()) {
    window.ejecutarFiltroFecha();
  } else if (typeof window.actualizarColoresCuadrasCapitan === "function") {
    window.actualizarColoresCuadrasCapitan();
  } else {
    window.todosLosTerritorios.forEach(t => {
      t.eachLayer(pol => {
        if (pol._originalStyle) pol.setStyle(pol._originalStyle);
      });
    });
  }

  if (overlayGris) map.removeLayer(overlayGris);

  var mundo = [[85, -179.9], [85, 179.9], [-85, 179.9], [-85, -179.9]];
  var huecos = [];
  territorioActivo.eachLayer(pol => {
    if (pol.getLatLngs) huecos.push(pol.getLatLngs()[0].map(ll => [ll.lat, ll.lng]));
  });

  overlayGris = L.polygon([mundo, ...huecos], {
    color: "#000",
    fillColor: "#000",
    fillOpacity: 0.6,
    stroke: false,
    interactive: false
  }).addTo(map);

  // Traer los polígonos del territorio enfocado AL FRENTE del mapa SVG
  if (territorioActivo && territorioActivo.bringToFront) {
    territorioActivo.bringToFront();
  }

  mostrarEtiquetas();

  // En Modo Capitán: mostrar cintillo informativo con estado del territorio
  if (typeof window.mostrarTarjetaInfoCapitan === "function") {
    window.mostrarTarjetaInfoCapitan(grupo);
  }
}

function mostrarEtiquetas() {
  etiquetasActivas.forEach(m => map.removeLayer(m));
  etiquetasActivas = [];

  if (!territorioActivo) return;

  territorioActivo.eachLayer(function (pol) {
    if (pol._label) {
      let latlngs = pol.getLatLngs()[0];
      let coords = latlngs.map(ll => [ll.lng, ll.lat]);
      coords.push([coords[0][0], coords[0][1]]);
      let centroide = turf.centroid(turf.polygon([coords]));
      let cLat = centroide.geometry.coordinates[1];
      let cLng = centroide.geometry.coordinates[0];

      let marker = L.marker([cLat, cLng], {
        interactive: false,
        icon: L.divIcon({
          className: "etiqueta-poligono",
          html: pol._label,
          iconSize: null,
          iconAnchor: [0, 0]
        })
      }).addTo(map);

      etiquetasActivas.push(marker);
    }
  });
}

// Selección directa de territorio desde cualquier cuadra
window.seleccionarTerritorioDirecto = function (territorioId, callbackOnEnfocado) {
  if (!territorioId) return;

  const match = territorioId.match(/^territorio(\d+)$/);
  let grupo = null;
  let nombreVisible = "";

  if (match) {
    grupo = window["territorio" + match[1]];
    nombreVisible = "Territorio " + match[1];
  } else if (territorioId === "territorionegocios") {
    grupo = window.territorionegocios;
    nombreVisible = "Territorio Negocios";
  }

  if (!grupo || grupo.getLayers().length === 0) return;

  const selector = document.getElementById("selectorTerritorios");
  if (selector) selector.value = territorioId;

  const customSelect = document.getElementById("customSelectorTerritorios");
  if (customSelect) {
    const selected = customSelect.querySelector(".selected");
    if (selected) {
      const opt = customSelect.querySelector(`li[data-value="${territorioId}"]`);
      selected.textContent = opt ? opt.textContent : nombreVisible;
    }
  }

  if (typeof window.cerrarMenuHamburguesa === "function") {
    window.cerrarMenuHamburguesa();
  }

  if (typeof ocultarMenu === "function") {
    ocultarMenu(true);
  }

  flyWithLoader(grupo.getBounds(), function () {
    enfocarTerritorio(grupo);
    if (typeof callbackOnEnfocado === "function") {
      callbackOnEnfocado();
    }
  });
};

function cambiarTerritorio() {
  if (typeof window.cerrarMenuHamburguesa === "function") window.cerrarMenuHamburguesa();
  map.closePopup();
  var selector = document.getElementById("selectorTerritorios");
  var valor = selector.value;
  selector.blur();

  if (typeof ocultarMenu === "function") ocultarMenu(true);
  etiquetasActivas.forEach(m => map.removeLayer(m));
  etiquetasActivas = [];

  if (valor === "areaGrande" || valor === "" || !valor) {
    document.querySelectorAll(".s12-modal-overlay").forEach(m => m.remove());
    territorioActivo = null;
    window.territorioActivo = null;
    if (typeof window.ocultarTarjetaInfoCapitan === "function") {
      window.ocultarTarjetaInfoCapitan();
    }
    const tarjetaFlotante = document.getElementById("tarjetaInfoCapitan");
    if (tarjetaFlotante) {
      tarjetaFlotante.classList.remove("visible");
      tarjetaFlotante.style.display = "none";
    }
    const btnArea = document.getElementById("btnAreaGrande");
    if (btnArea) btnArea.click();
    return;
  }

  // Soporte tanto para 'territorioX' como para 'territorionegocios'
  const match = valor.match(/^territorio(\d+)$/);
  let grupo = null;
  if (match) {
    grupo = window["territorio" + match[1]];
  } else if (valor === "territorionegocios") {
    grupo = window.territorionegocios;
  }

  if (grupo && grupo.getLayers().length > 0) {
    flyWithLoader(grupo.getBounds(), function () {
      enfocarTerritorio(grupo);
    });
  }
}

// ==============================================================================================================================
// 7.5 Enlaces Directos / Deep Links y Compartir Territorio (WhatsApp / Web Share)
// ==============================================================================================================================

// Compartir enlace directo a un territorio (o al territorio actualmente enfocado)
window.compartirTerritorioLink = async function (territorioId, cuadraLabel) {
  let targetId = territorioId;
  if (!targetId && window.territorioActivo) {
    targetId = window.territorioActivo._id;
  }

  const loc = window.location;
  const baseUrl = loc.protocol + "//" + loc.host + loc.pathname;

  let link = baseUrl;
  let nomVisible = "Territorios Rosario";
  let textoCuadra = "";

  if (targetId) {
    const numMatch = String(targetId).match(/(\d+)/);
    const numT = numMatch ? numMatch[1] : (String(targetId).toLowerCase().includes("negocios") ? "negocios" : targetId);
    nomVisible = formatearNombreTerritorioCorto(targetId);
    link = `${baseUrl}?t=${numT}`;

    if (cuadraLabel) {
      link += `&c=${encodeURIComponent(cuadraLabel)}`;
      textoCuadra = ` • Cuadra ${cuadraLabel}`;
    }
  }

  const mensajeTexto = `*${nomVisible}${textoCuadra}* (Congregación Rosario)\n\nAbre el mapa directamente aquí:\n${link}`;

  // Intentar compartir con Web Share API nativo o puente nativo Android
  if (window.TerRosaAndroid && typeof window.TerRosaAndroid.shareText === "function") {
    window.TerRosaAndroid.shareText(`${nomVisible} - Territorios Rosario`, mensajeTexto);
    return;
  }

  if (navigator.share) {
    try {
      await navigator.share({
        title: `${nomVisible} - Territorios Rosario`,
        text: mensajeTexto,
        url: link
      });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  // Fallback 1: Copiar enlace al portapapeles
  let copiado = false;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(link);
      copiado = true;
    } catch (e) {}
  }

  if (copiado) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Enlace copiado al portapapeles");
    }
  } else {
    // Fallback 2: Abrir WhatsApp Web con el texto preparado
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(mensajeTexto)}`;
    window.open(waUrl, "_blank");
  }
};

// Enfocar una cuadra específica dentro de un territorio por su letra o número (?c=B o ?c=2)
function enfocarCuadraEspecifica(territorioId, cuadraQuery) {
  if (!window.todosLosTerritorios || !cuadraQuery) return;
  const tGrupo = window.todosLosTerritorios.find(t => t._id === territorioId);
  if (!tGrupo) return;

  const q = String(cuadraQuery).trim().toLowerCase();
  let polEncontrado = null;

  tGrupo.eachLayer(pol => {
    if (polEncontrado) return;
    const label = pol._label ? String(pol._label).trim().toLowerCase() : "";
    const id = pol._id ? String(pol._id).trim().toLowerCase() : "";
    if (label === q || id.endsWith(q) || id === q || id.includes("cuadra" + q)) {
      polEncontrado = pol;
    }
  });

  if (polEncontrado && polEncontrado.getBounds) {
    map.flyToBounds(polEncontrado.getBounds(), { maxZoom: 18.5, duration: 0.8 });
    try {
      const origStyle = polEncontrado._originalStyle || { weight: 2, dashArray: null, color: polEncontrado.options.color };
      polEncontrado.setStyle({ weight: 4, dashArray: "6, 4", color: "#2563eb", opacity: 1 });
      const el = (polEncontrado.getElement && polEncontrado.getElement()) || polEncontrado._path;
      if (el) el.classList.add("gps-cuadra-activa");
      setTimeout(() => {
        polEncontrado.setStyle(origStyle);
        if (el) el.classList.remove("gps-cuadra-activa");
      }, 5000);
    } catch (e) {}
  }
}

// Analizar parámetros de URL al abrir la app (?t=24 o ?t=negocios &c=B)
function procesarDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    let tParam = params.get('terr') || params.get('t') || params.get('territorio');
    let cuadraParam = params.get('c') || params.get('cuadra');

    // Soporte para formato de hash (#t=24 o #t=24&c=1 o #terr=40,21)
    if (!tParam && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#\??/, ''));
      tParam = hashParams.get('terr') || hashParams.get('t') || hashParams.get('territorio');
      if (!cuadraParam) cuadraParam = hashParams.get('c') || hashParams.get('cuadra');
    }

    if (!tParam) return;

    // Si contiene múltiples territorios separados por coma (ej. ?terr=40,21,37)
    if (tParam.includes(',')) {
      const nums = tParam.split(',').map(s => s.trim().replace(/\D/g, '')).filter(Boolean);
      if (nums.length > 0) {
        setTimeout(() => {
          if (typeof window.enfocarMultiplesTerritorios === 'function') {
            window.enfocarMultiplesTerritorios(nums);
          }
        }, 550);
        return;
      }
    }

    tParam = tParam.trim().toLowerCase();
    let targetTerritorioId = "";
    if (tParam === "negocios" || tParam === "territorionegocios") {
      targetTerritorioId = "territorionegocios";
    } else {
      const numMatch = tParam.match(/(\d+)/);
      if (numMatch) {
        targetTerritorioId = "territorio" + numMatch[1];
      }
    }

    if (!targetTerritorioId) return;

    // Dar tiempo al mapa para inicializar antes de enfocar el territorio
    setTimeout(() => {
      if (typeof window.seleccionarTerritorioDirecto === "function") {
        window.seleccionarTerritorioDirecto(targetTerritorioId, function () {
          if (cuadraParam) {
            enfocarCuadraEspecifica(targetTerritorioId, cuadraParam);
          }
        });

        const nomVisible = formatearNombreTerritorioCorto(targetTerritorioId);
        if (typeof window.mostrarToastDiscreto === "function") {
          window.mostrarToastDiscreto(`Mostrando ${nomVisible}${cuadraParam ? ' (Cuadra ' + cuadraParam + ')' : ''}`);
        }
      }
    }, 450);
  } catch (e) {
    console.error("Error al procesar deep link:", e);
  }
}

// ==============================================================================================================================
// 8. Botón Área Grande
// ==============================================================================================================================
function inicializarAreaGrande() {
  const btnArea = document.getElementById("btnAreaGrande");
  if (!btnArea) return;

  btnArea.addEventListener("click", function () {
    // 1. Cerrar cualquier modal S-12 abierto
    document.querySelectorAll(".s12-modal-overlay").forEach(m => m.remove());

    // 2. Anular territorio activo INMEDIATAMENTE para que ejecutarFiltroFecha no lo vuelva a abrir
    territorioActivo = null;
    window.territorioActivo = null;

    // 3. Ocultar popups y tarjeta informativa flotante de capitán
    map.closePopup();
    if (typeof window.ocultarTarjetaInfoCapitan === "function") {
      window.ocultarTarjetaInfoCapitan();
    }
    const tarjetaFlotante = document.getElementById("tarjetaInfoCapitan");
    if (tarjetaFlotante) {
      tarjetaFlotante.classList.remove("visible");
      tarjetaFlotante.style.display = "none";
    }

    const selTerr = document.getElementById("selectorTerritorios");
    if (selTerr) selTerr.value = "";
    if (typeof ocultarMenu === "function") ocultarMenu(true);

    if (overlayGris) {
      map.removeLayer(overlayGris);
      overlayGris = null;
    }

    etiquetasActivas.forEach(m => map.removeLayer(m));
    etiquetasActivas = [];

    // Mantener colores según el modo activo
    if (typeof window.ejecutarFiltroFecha === "function" && window.hayFiltroFechaActivo && window.hayFiltroFechaActivo()) {
      window.ejecutarFiltroFecha();
    } else if (typeof window.actualizarColoresCuadrasCapitan === "function") {
      window.actualizarColoresCuadrasCapitan();
    } else {
      window.todosLosTerritorios.forEach(territorio => {
        territorio.eachLayer(pol => {
          if (pol._originalStyle) pol.setStyle(pol._originalStyle);
        });
      });
    }

    // Limpiar parámetro ?t= de la URL al volver a Área Grande
    try {
      if (window.history && window.history.replaceState) {
        const url = new URL(window.location);
        url.searchParams.delete("t");
        url.searchParams.delete("c");
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
      }
    } catch (e) {}

    // Volar suavemente al centro del área grande con fallback contra bloqueo del loader
    mostrarLoader();
    let movConcluido = false;
    function finVueloArea() {
      if (movConcluido) return;
      movConcluido = true;
      ocultarLoader();
    }
    const timerSeg = setTimeout(finVueloArea, 850);
    map.once("moveend", function () {
      clearTimeout(timerSeg);
      finVueloArea();
    });
    map.flyTo(CENTRO_AREA_GRANDE, ZOOM_AREA_GRANDE, { duration: 0.7 });

    const customSelectTerr = document.getElementById("customSelectorTerritorios");
    if (customSelectTerr) {
      const selectedTerr = customSelectTerr.querySelector(".selected");
      if (selectedTerr) selectedTerr.textContent = "Territorio";
      customSelectTerr.classList.remove("active");
    }
  });
}

// ==============================================================================================================================
// 9. Custom Selects
// ==============================================================================================================================
function initCustomSelect(customId, originalId, callback) {
  const customSelect = document.getElementById(customId);
  if (!customSelect) return;

  const selected = customSelect.querySelector(".selected");
  const options = customSelect.querySelectorAll(".options li");
  const originalSelect = document.getElementById(originalId);

  selected.addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllCustomSelects(customSelect);
    customSelect.classList.toggle("active");
  });

  options.forEach(opt => {
    opt.addEventListener("click", (e) => {
      e.stopPropagation();
      const value = opt.dataset.value;
      selected.textContent = opt.textContent;
      if (originalSelect) originalSelect.value = value;
      customSelect.classList.remove("active");
      if (callback) callback(value);
    });
  });

  const optionsContainer = customSelect.querySelector(".options");
  if (optionsContainer) {
    optionsContainer.addEventListener("touchmove", (e) => {
      e.stopPropagation();
    }, { passive: false });
  }
}

function closeAllCustomSelects(exception = null) {
  document.querySelectorAll(".custom-select").forEach(sel => {
    if (sel !== exception) sel.classList.remove("active");
  });
}

["click", "touchstart"].forEach(evt =>
  document.addEventListener(evt, (e) => {
    if (!e.target.closest(".custom-select")) closeAllCustomSelects();
  })
);

// ==============================================================================================================================
// 10. Geolocalización en Tiempo Real y "¿Dónde estoy parado?"
// ==============================================================================================================================
let marcadorUbicacion = null;
let circuloPrecision = null;
let seguimientoActivo = false;
const ahorroBateriaGps = true;
let watchId = null;
window.userCurrentLocation = null;

let cuadraResaltadaPorGps = null;
let ultimaNotificacionTerritorio = null;
let ultimoTiempoNotificacion = 0;

function limpiarResaltadoCuadraGps() {
  if (cuadraResaltadaPorGps) {
    try {
      if (cuadraResaltadaPorGps._originalStyle) {
        cuadraResaltadaPorGps.setStyle(cuadraResaltadaPorGps._originalStyle);
      } else {
        cuadraResaltadaPorGps.setStyle({ weight: 2, dashArray: null });
      }
      const el = cuadraResaltadaPorGps.getElement ? cuadraResaltadaPorGps.getElement() : null;
      if (el) el.classList.remove("gps-cuadra-activa");
    } catch (e) {}
    cuadraResaltadaPorGps = null;
  }
}

// Formateador amigable de nombres de territorio
function formatearNombreTerritorioCorto(territorioId) {
  if (!territorioId) return "Territorio";
  const numMatch = String(territorioId).match(/(\d+)/);
  if (numMatch) return `Territorio ${numMatch[1]}`;
  if (String(territorioId).toLowerCase().includes("negocios")) return "Territorio Negocios";
  return String(territorioId);
}

// Determinar en qué territorio y cuadra se encuentra un punto GPS
window.obtenerUbicacionEnTerritorios = function (lat, lon) {
  if (!window.todosLosTerritorios || !Array.isArray(window.todosLosTerritorios)) return null;
  try {
    const pt = turf.point([lon, lat]);
    for (let i = 0; i < window.todosLosTerritorios.length; i++) {
      const grupo = window.todosLosTerritorios[i];
      let match = null;
      grupo.eachLayer(pol => {
        if (match) return;
        try {
          if (!pol.getLatLngs) return;
          let latlngs = pol.getLatLngs();
          while (Array.isArray(latlngs) && Array.isArray(latlngs[0])) {
            latlngs = latlngs[0];
          }
          if (!latlngs || latlngs.length < 3) return;
          const coords = latlngs.map(ll => [ll.lng, ll.lat]);
          const first = coords[0];
          const last = coords[coords.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            coords.push([first[0], first[1]]);
          }
          if (coords.length < 4) return;
          const poly = turf.polygon([coords]);
          if (turf.booleanPointInPolygon(pt, poly)) {
            match = {
              territorioId: grupo._id,
              cuadraId: pol._id,
              label: pol._label || pol._id,
              poligono: pol
            };
          }
        } catch (e) {}
      });
      if (match) return match;
    }
  } catch (e) {}
  return null;
};

// Buscar territorio correspondiente (exacto o el más cercano dentro de 350m para calles/intersecciones)
window.encontrarTerritorioDeCoordenada = function (lat, lon) {
  const exacto = window.obtenerUbicacionEnTerritorios(lat, lon);
  if (exacto) return exacto;

  if (!window.todosLosTerritorios || !Array.isArray(window.todosLosTerritorios) || typeof turf === "undefined") return null;
  let masCercano = null;
  let minDist = 350; // metros

  try {
    const pt = turf.point([lon, lat]);
    for (let i = 0; i < window.todosLosTerritorios.length; i++) {
      const grupo = window.todosLosTerritorios[i];
      grupo.eachLayer(pol => {
        try {
          if (!pol.getBounds) return;
          const centro = pol.getBounds().getCenter();
          const distKm = turf.distance(pt, turf.point([centro.lng, centro.lat]));
          const distM = distKm * 1000;
          if (distM < minDist) {
            minDist = distM;
            masCercano = {
              territorioId: grupo._id,
              cuadraId: pol._id,
              label: pol._label || pol._id,
              poligono: pol,
              distanciaMetros: Math.round(distM)
            };
          }
        } catch (e) {}
      });
    }
  } catch (e) {}

  return masCercano;
};

// Formateador amigable de nombres (ej: "Territorio 3 • Cuadra 1")
function formatearUbicacionBanner(info) {
  if (!info) return "Estás fuera de los territorios";
  const tNom = formatearNombreTerritorioCorto(info.territorioId);
  const rawLbl = info.label ? String(info.label).trim() : "";
  const cNom = rawLbl
    ? (/^cuadra/i.test(rawLbl) ? rawLbl : `Cuadra ${rawLbl}`)
    : (info.cuadraId ? String(info.cuadraId).replace(/^.*?Cuadra/i, "Cuadra ") : "Cuadra");

  return `${tNom} • ${cNom}`;
}

// Enfocar el territorio donde está parado el usuario y centrar la vista
window.enfocarTerritorioActualUsuario = function () {
  if (window.userCurrentLocation && window.userCurrentLocation.info && window.userCurrentLocation.info.territorioId) {
    const tId = window.userCurrentLocation.info.territorioId;
    if (typeof window.seleccionarTerritorioDirecto === 'function') {
      window.seleccionarTerritorioDirecto(tId);
    }
    if (window.userCurrentLocation.lat && window.userCurrentLocation.lon) {
      setTimeout(() => {
        map.flyTo([window.userCurrentLocation.lat, window.userCurrentLocation.lon], 18, { duration: 0.6 });
      }, 350);
    }
  } else if (window.userCurrentLocation && window.userCurrentLocation.lat) {
    map.flyTo([window.userCurrentLocation.lat, window.userCurrentLocation.lon], 18, { duration: 0.6 });
  }
};

// Navegación / Cómo llegar (Ruta en el mapa dentro de la app + opción de abrir Maps externo)
let capaRutaHalo = null;
let capaRutaLinea = null;
let marcadorDestinoRuta = null;
let marcadorVehiculoRuta = null;
let watchRutaId = null;
let ultimoRecalculoRutaTs = 0;
let ultimoRecalculoCoord = null;
let rutaActivaConfig = null;
let bannerRutaPos = null;

window.limpiarRutaMapa = function () {
  [capaRutaHalo, capaRutaLinea, marcadorDestinoRuta, marcadorVehiculoRuta].forEach(c => {
    if (c) {
      try { map.removeLayer(c); } catch (e) {}
    }
  });
  capaRutaHalo = null;
  capaRutaLinea = null;
  marcadorDestinoRuta = null;
  marcadorVehiculoRuta = null;
  rutaActivaConfig = null;
  ultimoRecalculoCoord = null;
  if (watchRutaId !== null && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(watchRutaId); } catch (e) {}
    watchRutaId = null;
  }
  const banner = document.getElementById("bannerRutaMapa");
  if (banner) banner.remove();
};

function calcularRumboGrados(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function crearIconoVehiculoRuta(perfil, anguloDeg) {
  const esPie = perfil === "foot";
  const svg = esPie
    ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M9 20l2-6 3 3v3"/><path d="M6 12l4-2 3 2 4-1"/></svg>`
    : `<svg viewBox="0 0 24 24" width="18" height="18" fill="#ffffff"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/></svg>`;
  const rot = esPie ? 0 : (anguloDeg || 0);
  return L.divIcon({
    className: "icono-vehiculo-ruta",
    html: `<div style="
      width:32px; height:32px; border-radius:50%; background:#2563eb; border:2.5px solid #ffffff;
      box-shadow:0 4px 12px rgba(37,99,235,0.48); display:flex; align-items:center; justify-content:center;
      transform:rotate(${rot}deg); transition:transform 0.35s ease;
      animation: pulseVehiculoRuta 1.6s ease-in-out infinite;
    ">${svg}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
}

window.abrirMapsExterno = function (destLat, destLng, titulo) {
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const esWebViewAndroid = /; wv\)/i.test(navigator.userAgent) || Boolean(window.TerRosaAndroid);

  let url = "";
  if (esIOS) {
    url = `maps://?daddr=${destLat},${destLng}&dirflg=w`;
  } else if (esWebViewAndroid) {
    const lbl = titulo ? `(${encodeURIComponent(titulo)})` : "";
    url = `geo:${destLat},${destLng}?q=${destLat},${destLng}${lbl}`;
  } else {
    url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=walking`;
  }

  try {
    const a = document.createElement("a");
    a.href = url;
    if (!esWebViewAndroid && !esIOS) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 500);
  } catch (e) {
    window.open(url, "_blank");
  }
};

function mostrarBannerRutaMapa(destLat, destLng, titulo, distTexto, durTexto, perfilActual, esOffline) {
  const prev = document.getElementById("bannerRutaMapa");
  if (prev) prev.remove();

  const oscuro = document.body.classList.contains("modo-oscuro");
  const bg = oscuro ? "rgba(15, 23, 42, 0.96)" : "rgba(255, 255, 255, 0.97)";
  const fg = oscuro ? "#f8fafc" : "#0f172a";
  const bdr = oscuro ? "#334155" : "#e2e8f0";

  const banner = document.createElement("div");
  banner.id = "bannerRutaMapa";
  const posStyle = bannerRutaPos
    ? `left:${bannerRutaPos.left}px; top:${bannerRutaPos.top}px; transform:none;`
    : `left:50%; bottom:calc(82px + env(safe-area-inset-bottom, 0px)); transform:translateX(-50%);`;
  banner.style.cssText = `
    position: fixed;
    ${posStyle}
    z-index: 1000002;
    width: max-content;
    max-width: calc(100vw - 20px);
    background: ${bg};
    color: ${fg};
    border: 1.5px solid ${bdr};
    border-radius: 999px;
    padding: 7px 10px 7px 14px;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.28);
    backdrop-filter: blur(10px);
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: grab;
    touch-action: none;
    user-select: none;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  const resumen = esOffline ? `${distTexto}` : `${durTexto} · ${distTexto}`;
  const siguientePerfil = perfilActual === "driving" ? "foot" : "driving";
  const labelPerfil = perfilActual === "driving" ? "Auto" : "A pie";

  banner.innerHTML = `
    <span style="font-size:13.5px; font-weight:800; white-space:nowrap;">${resumen}</span>
    <button type="button" id="btnTogglePerfilRuta" style="
      border:none; border-radius:999px; padding:5px 10px; font-size:11.5px; font-weight:700; cursor:pointer;
      background:#2563eb; color:#ffffff; white-space:nowrap;
    ">${labelPerfil}</button>
    <button type="button" id="btnRutaAbrirMaps" style="
      border:1px solid ${bdr}; background:transparent; color:${fg}; border-radius:999px;
      padding:5px 10px; font-size:11.5px; font-weight:700; cursor:pointer; white-space:nowrap;
    ">Maps</button>
    <button type="button" id="btnCerrarRutaMapa" style="
      background:${oscuro ? "#1e293b" : "#f1f5f9"}; color:${fg}; border:none; border-radius:50%;
      width:26px; height:26px; font-weight:800; cursor:pointer; flex-shrink:0; display:inline-flex; align-items:center; justify-content:center;
    ">✕</button>
  `;

  document.body.appendChild(banner);

  banner.querySelector("#btnCerrarRutaMapa").onclick = () => window.limpiarRutaMapa();
  banner.querySelector("#btnTogglePerfilRuta").onclick = () => window.comoLlegarACoord(destLat, destLng, titulo, siguientePerfil, false);
  banner.querySelector("#btnRutaAbrirMaps").onclick = () => window.abrirMapsExterno(destLat, destLng, titulo);

  // Permitir arrastrar el pop-up a cualquier lugar de la pantalla (táctil o mouse)
  let arrastrando = false;
  let inicioX = 0, inicioY = 0, origLeft = 0, origTop = 0;

  const iniciarArrastre = (cx, cy, target) => {
    if (target && target.closest && target.closest("button")) return;
    const rect = banner.getBoundingClientRect();
    arrastrando = true;
    inicioX = cx;
    inicioY = cy;
    origLeft = rect.left;
    origTop = rect.top;
    banner.style.left = origLeft + "px";
    banner.style.top = origTop + "px";
    banner.style.bottom = "auto";
    banner.style.transform = "none";
    banner.style.cursor = "grabbing";
  };

  const moverArrastre = (cx, cy) => {
    if (!arrastrando) return;
    const w = banner.offsetWidth || 220;
    const h = banner.offsetHeight || 42;
    const maxL = Math.max(8, window.innerWidth - w - 8);
    const maxT = Math.max(8, window.innerHeight - h - 8);
    const nl = Math.min(maxL, Math.max(8, origLeft + (cx - inicioX)));
    const nt = Math.min(maxT, Math.max(8, origTop + (cy - inicioY)));
    banner.style.left = nl + "px";
    banner.style.top = nt + "px";
    bannerRutaPos = { left: nl, top: nt };
  };

  const finArrastre = () => {
    if (!arrastrando) return;
    arrastrando = false;
    banner.style.cursor = "grab";
  };

  banner.addEventListener("mousedown", (e) => iniciarArrastre(e.clientX, e.clientY, e.target));
  window.addEventListener("mousemove", (e) => moverArrastre(e.clientX, e.clientY));
  window.addEventListener("mouseup", finArrastre);

  banner.addEventListener("touchstart", (e) => {
    if (e.touches && e.touches[0]) {
      iniciarArrastre(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }
  }, { passive: true });
  banner.addEventListener("touchmove", (e) => {
    if (arrastrando && e.touches && e.touches[0]) {
      e.preventDefault();
      moverArrastre(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: false });
  banner.addEventListener("touchend", finArrastre);
}

function iniciarSeguimientoRutaEnVivo() {
  if (!navigator.geolocation || watchRutaId !== null) return;
  watchRutaId = navigator.geolocation.watchPosition((pos) => {
    if (!rutaActivaConfig) return;
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    window.userCurrentLocation = { lat, lon };

    if (marcadorVehiculoRuta) {
      let ang = 0;
      if (ultimoRecalculoCoord) {
        ang = calcularRumboGrados(ultimoRecalculoCoord.lat, ultimoRecalculoCoord.lon, lat, lon);
      }
      marcadorVehiculoRuta.setLatLng([lat, lon]);
      marcadorVehiculoRuta.setIcon(crearIconoVehiculoRuta(rutaActivaConfig.perfil, ang));
    }

    const ahora = Date.now();
    let distMovida = 999;
    if (ultimoRecalculoCoord && typeof turf !== "undefined") {
      try {
        distMovida = turf.distance(
          turf.point([ultimoRecalculoCoord.lon, ultimoRecalculoCoord.lat]),
          turf.point([lon, lat]),
          { units: "kilometers" }
        ) * 1000;
      } catch (e) {}
    }

    if (distMovida >= 35 && (ahora - ultimoRecalculoRutaTs) >= 8000) {
      window.comoLlegarACoord(
        rutaActivaConfig.destLat,
        rutaActivaConfig.destLng,
        rutaActivaConfig.titulo,
        rutaActivaConfig.perfil,
        true
      );
    }
  }, () => {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 });
}

window.comoLlegarACoord = async function (destLat, destLng, titulo, perfil = "driving", esRecalculoVivo = false) {
  destLat = Number(destLat);
  destLng = Number(destLng);
  if (!destLat || !destLng || isNaN(destLat) || isNaN(destLng)) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Coordenadas no disponibles para trazar ruta");
    }
    return;
  }

  let origLat = window.userCurrentLocation && window.userCurrentLocation.lat;
  let origLon = window.userCurrentLocation && window.userCurrentLocation.lon;

  if (!origLat || !origLon) {
    if (navigator.geolocation) {
      if (typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto("Obteniendo tu ubicación para trazar la ruta...");
      }
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 7000,
            maximumAge: 30000
          });
        });
        origLat = pos.coords.latitude;
        origLon = pos.coords.longitude;
        window.userCurrentLocation = { lat: origLat, lon: origLon };
      } catch (e) {
        window.abrirMapsExterno(destLat, destLng, titulo);
        return;
      }
    } else {
      window.abrirMapsExterno(destLat, destLng, titulo);
      return;
    }
  }

  [capaRutaHalo, capaRutaLinea].forEach(c => { if (c) { try { map.removeLayer(c); } catch (e) {} } });
  capaRutaHalo = null;
  capaRutaLinea = null;

  rutaActivaConfig = { destLat, destLng, titulo, perfil };
  ultimoRecalculoRutaTs = Date.now();
  ultimoRecalculoCoord = { lat: origLat, lon: origLon };

  if (!marcadorDestinoRuta) {
    marcadorDestinoRuta = L.marker([destLat, destLng], {
      icon: L.divIcon({
        className: "pin-destino-ruta",
        html: `<div style="width:18px; height:18px; border-radius:50%; background:#dc2626; border:3px solid #ffffff; box-shadow:0 3px 10px rgba(220,38,38,0.5);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      })
    }).addTo(map);
  }

  const anguloInicial = calcularRumboGrados(origLat, origLon, destLat, destLng);
  if (!marcadorVehiculoRuta) {
    marcadorVehiculoRuta = L.marker([origLat, origLon], {
      zIndexOffset: 900,
      icon: crearIconoVehiculoRuta(perfil, anguloInicial)
    }).addTo(map);
  } else {
    marcadorVehiculoRuta.setLatLng([origLat, origLon]);
    marcadorVehiculoRuta.setIcon(crearIconoVehiculoRuta(perfil, anguloInicial));
  }

  const formatearDist = (m) => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
  const formatearTiempo = (seg) => {
    const mins = Math.max(1, Math.round(seg / 60));
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const r = mins % 60;
    return r > 0 ? `${h} h ${r} min` : `${h} h`;
  };

  try {
    if (!navigator.onLine) throw new Error("offline");
    const url = `https://router.project-osrm.org/route/v1/${perfil}/${origLon},${origLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("osrm_error");
    const data = await res.json();
    if (!data || !data.routes || !data.routes[0] || !data.routes[0].geometry) {
      throw new Error("no_route");
    }

    const ruta = data.routes[0];
    const latlngs = ruta.geometry.coordinates.map(c => [c[1], c[0]]);

    if (latlngs.length >= 2 && marcadorVehiculoRuta) {
      const ang = calcularRumboGrados(latlngs[0][0], latlngs[0][1], latlngs[1][0], latlngs[1][1]);
      marcadorVehiculoRuta.setIcon(crearIconoVehiculoRuta(perfil, ang));
    }

    capaRutaHalo = L.polyline(latlngs, {
      color: "#1e40af",
      weight: 9,
      opacity: 0.35,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(map);

    capaRutaLinea = L.polyline(latlngs, {
      color: "#2563eb",
      weight: 5.5,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round",
      dashArray: perfil === "foot" ? "8, 8" : null
    }).addTo(map);

    if (!esRecalculoVivo) {
      map.fitBounds(capaRutaLinea.getBounds(), { padding: [65, 95] });
    }

    const durSeg = perfil === "foot" ? (ruta.distance / 1.35) : ruta.duration;
    mostrarBannerRutaMapa(
      destLat,
      destLng,
      titulo,
      formatearDist(ruta.distance),
      formatearTiempo(durSeg),
      perfil,
      false
    );
  } catch (err) {
    const latlngs = [[origLat, origLon], [destLat, destLng]];
    capaRutaLinea = L.polyline(latlngs, {
      color: "#2563eb",
      weight: 4.5,
      opacity: 0.85,
      dashArray: "8, 8"
    }).addTo(map);

    if (!esRecalculoVivo) {
      map.fitBounds(capaRutaLinea.getBounds(), { padding: [65, 95] });
    }

    let distM = 0;
    try {
      distM = turf.distance(turf.point([origLon, origLat]), turf.point([destLng, destLat]), { units: "kilometers" }) * 1000;
    } catch (e) {}
    mostrarBannerRutaMapa(destLat, destLng, titulo, formatearDist(distM), "", perfil, true);
  }

  iniciarSeguimientoRutaEnVivo();
};

// Calcular distancia relativa desde el usuario hasta un punto
window.calcularDistanciaAUsuario = function (targetLat, targetLng) {
  if (!window.userCurrentLocation || !window.userCurrentLocation.lat || !targetLat || !targetLng) return null;
  try {
    const from = turf.point([window.userCurrentLocation.lon, window.userCurrentLocation.lat]);
    const to = turf.point([targetLng, targetLat]);
    const distKm = turf.distance(from, to, { units: 'kilometers' });
    if (distKm < 1) {
      return Math.round(distKm * 1000) + " m";
    }
    return distKm.toFixed(1) + " km";
  } catch (e) {
    return null;
  }
};

// Enfocar y resaltar múltiples territorios simultáneamente (Deep link de WhatsApp)
window.enfocarMultiplesTerritorios = function (nums) {
  if (!nums || !Array.isArray(nums) || nums.length === 0) return;
  if (!window.todosLosTerritorios) return;

  const latlngsTodos = [];
  const encontrados = [];

  // Restaurar polígonos
  window.todosLosTerritorios.forEach(g => {
    g.eachLayer(pol => {
      if (pol._originalStyle) pol.setStyle(pol._originalStyle);
    });
  });

  nums.forEach(num => {
    const tId = "territorio" + num;
    const grupo = window.todosLosTerritorios.find(g => g._id === tId);
    if (grupo) {
      encontrados.push(num);
      grupo.eachLayer(pol => {
        pol.setStyle({
          color: "#1d4ed8",
          fillColor: "#3b82f6",
          fillOpacity: 0.72,
          weight: 3.5
        });
        if (pol.getLatLngs) {
          const lls = pol.getLatLngs();
          const flat = Array.isArray(lls[0]) ? lls.flat(Infinity) : lls;
          flat.forEach(ll => {
            if (ll && ll.lat && ll.lng) latlngsTodos.push([ll.lat, ll.lng]);
          });
        }
      });
    }
  });

  if (latlngsTodos.length > 0) {
    const bounds = L.latLngBounds(latlngsTodos);
    map.fitBounds(bounds, { padding: [35, 35], maxZoom: 17 });
  }

  if (typeof window.mostrarToastDiscreto === "function") {
    window.mostrarToastDiscreto("Territorio para hoy: " + encontrados.join(", "));
  }
};

// Buscador Preciso de Calles, Cruces y Números en la Zona de Territorios
let _marcadorBusquedaCalle = null;

window.abrirBuscadorCalle = function () {
  const prev = document.getElementById("modalBuscarCalleGlobal");
  if (prev) prev.remove();

  const modal = document.createElement("div");
  modal.id = "modalBuscarCalleGlobal";
  modal.className = "modal-buscar-calle";
  modal.innerHTML = `
    <div class="modal-buscar-calle-card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="margin:0; font-size:16px; font-weight:800; color:#0f172a;">Buscar calle o esquina</h3>
        <button id="btnCerrarBuscadorCalle" class="btn-icon-square-mini" title="Cerrar">✕</button>
      </div>

      <div style="position:relative;">
        <input type="text" id="inputBuscarCalleNombre" placeholder="Ej: Méndez y 46, Méndez 5009, Ochoa..." autocomplete="off" style="
          width:100%; padding:10px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:14px; font-weight:600; outline:none; box-sizing:border-box; font-family:inherit; background:#ffffff; color:#0f172a;
        " />
      </div>

      <div id="listaResultadosCalles" class="lista-resultados-scroll" style="overflow-y:auto; max-height:55vh; display:flex; flex-direction:column; gap:6px;">
        <div style="text-align:center; color:#94a3b8; font-size:12.5px; padding:20px 8px;">
          Escribe una calle, cruce (ej. <b>Méndez y 46</b>) o número (ej. <b>Méndez 5009</b>)
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const input = modal.querySelector("#inputBuscarCalleNombre");
  const lista = modal.querySelector("#listaResultadosCalles");
  const cerrar = () => { if (document.body.contains(modal)) modal.remove(); };

  modal.querySelector("#btnCerrarBuscadorCalle").onclick = cerrar;
  modal.onclick = (e) => { if (e.target === modal) cerrar(); };

  function normTexto(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function quitarPrefijoVia(str) {
    return normTexto(str).replace(/^(?:calle|c\.|avenida|av\.?|ave\.?|privada|priv\.?|pda\.?|prolongacion|prol\.?|periferico|blvd\.?|bulevar)\s+/i, "").trim();
  }

  function buscarCallesLocales(query) {
    const data = window.TERROSA_CALLES_DATA;
    if (!data || !data.streets) return [];
    const qNorm = normTexto(query);
    const qBase = quitarPrefijoVia(query);
    if (!qNorm) return [];

    const esSoloNumero = /^\d+$/.test(qBase);
    const matches = [];

    Object.keys(data.streets).forEach(nombre => {
      const nNorm = normTexto(nombre);
      const nBase = quitarPrefijoVia(nombre);
      const esPrivada = /^privada|^pda|^priv\b/i.test(nNorm);

      let score = 999;
      if (nNorm === qNorm || nNorm === `calle ${qBase}` || nNorm === `avenida ${qBase}`) {
        score = 1;
      } else if (nBase === qBase) {
        score = esPrivada ? 3 : 2;
      } else if (!esSoloNumero && nBase.startsWith(qBase)) {
        score = esPrivada ? 5 : 4;
      } else if (!esSoloNumero && nBase.split(/\s+/).some(w => w.startsWith(qBase))) {
        score = esPrivada ? 7 : 6;
      } else if (esSoloNumero && (nBase === `${qBase}a` || nBase.startsWith(`${qBase} `))) {
        score = 6;
      } else if (!esSoloNumero && nNorm.includes(qNorm)) {
        score = 8;
      }

      if (score < 999) {
        matches.push({ nombre, segs: data.streets[nombre], score });
      }
    });

    matches.sort((a, b) => a.score - b.score || a.nombre.localeCompare(b.nombre));
    return matches;
  }

  function puntoMedioSegmento(pts) {
    if (!pts || pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    const midIdx = Math.floor(pts.length / 2);
    if (pts.length === 2) {
      return [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
    }
    return pts[midIdx];
  }

  function distMetros(lat1, lon1, lat2, lon2) {
    if (typeof turf !== "undefined") {
      return turf.distance(turf.point([lon1, lat1]), turf.point([lon2, lat2])) * 1000;
    }
    const dLat = (lat2 - lat1) * 111000;
    const dLon = (lon2 - lon1) * 111000 * Math.cos(lat1 * Math.PI / 180);
    return Math.hypot(dLat, dLon);
  }

  function calcularInterseccionCalles(segsA, segsB) {
    const cruces = [];
    let minAprox = { dist: 99999, lat: 0, lon: 0 };

    for (let i = 0; i < segsA.length; i++) {
      const ptsA = segsA[i];
      if (!ptsA || ptsA.length < 2) continue;
      for (let j = 0; j < segsB.length; j++) {
        const ptsB = segsB[j];
        if (!ptsB || ptsB.length < 2) continue;

        if (typeof turf !== "undefined") {
          try {
            const lineA = turf.lineString(ptsA.map(p => [p[1], p[0]]));
            const lineB = turf.lineString(ptsB.map(p => [p[1], p[0]]));
            const inter = turf.lineIntersect(lineA, lineB);
            if (inter && inter.features && inter.features.length > 0) {
              inter.features.forEach(f => {
                cruces.push({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], exacto: true });
              });
              continue;
            }
          } catch (e) {}
        }

        // Respaldo: punto más cercano entre vértices (para intersecciones en T con ligero gap)
        for (let a = 0; a < ptsA.length; a++) {
          for (let b = 0; b < ptsB.length; b++) {
            const d = distMetros(ptsA[a][0], ptsA[a][1], ptsB[b][0], ptsB[b][1]);
            if (d < minAprox.dist) {
              minAprox = { dist: d, lat: (ptsA[a][0] + ptsB[b][0]) / 2, lon: (ptsA[a][1] + ptsB[b][1]) / 2 };
            }
          }
        }
      }
    }

    if (cruces.length > 0) return cruces;
    if (minAprox.dist <= 65) return [{ lat: minAprox.lat, lon: minAprox.lon, exacto: false }];
    return [];
  }

  async function consultarArcGisZona(queryStr) {
    if (!queryStr) return [];
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(queryStr + ", Chihuahua")}&searchExtent=-106.092,28.598,-106.048,28.624&location=-106.0700,28.6107&maxLocations=5&f=json`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      return (data && Array.isArray(data.candidates) ? data.candidates : []).filter(c => {
        if (!c.location || c.score < 82) return false;
        const { x: lon, y: lat } = c.location;
        return lat >= 28.597 && lat <= 28.625 && lon >= -106.093 && lon <= -106.047;
      });
    } catch (e) {
      return [];
    }
  }

  async function consultarPhotonZona(termino) {
    if (!termino) return [];
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(termino)}&bbox=-106.092,28.598,-106.048,28.624&lat=28.6107&lon=-106.0700&limit=10`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      return (data && data.features ? data.features : []).filter(f => {
        const c = f.geometry && f.geometry.coordinates;
        if (!c) return false;
        const [lon, lat] = c;
        return lat >= 28.597 && lat <= 28.625 && lon >= -106.093 && lon <= -106.047;
      });
    } catch (e) {
      return [];
    }
  }

  let timerBusqueda = null;
  input.oninput = (e) => {
    clearTimeout(timerBusqueda);
    const qRaw = e.target.value.trim();
    if (qRaw.length < 2) {
      lista.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:12.5px; padding:20px 8px;">Escribe al menos 2 caracteres...</div>';
      return;
    }

    lista.innerHTML = '<div style="text-align:center; color:#64748b; font-size:12.5px; padding:20px 8px;">Buscando...</div>';

    timerBusqueda = setTimeout(async () => {
      try {
        let resultados = [];
        const matchInterseccion = qRaw.match(/^(.+?)\s+(?:y|con|e|esq\.?|esquina|\/|&)\s+(.+)$/i);
        const matchNumero = qRaw.match(/^(.+?)\s+#?(\d{1,5})$/i) || qRaw.match(/^#?(\d{1,5})\s+(.+)$/i);

        if (matchInterseccion) {
          // --- CASO 1: ESQUINA / CRUCE EXACTO ---
          const qA = matchInterseccion[1].trim();
          const qB = matchInterseccion[2].trim();
          const callesA = buscarCallesLocales(qA).slice(0, 6);
          const callesB = buscarCallesLocales(qB).slice(0, 6);

          callesA.forEach(cA => {
            callesB.forEach(cB => {
              if (cA.nombre === cB.nombre) return;
              const cruces = calcularInterseccionCalles(cA.segs, cB.segs);
              cruces.forEach(pt => {
                resultados.push({
                  lat: pt.lat,
                  lon: pt.lon,
                  nombre: `${cA.nombre} y ${cB.nombre}`,
                  subtexto: pt.exacto ? "Esquina exacta" : "Cruce cercano",
                  prioridad: cA.score + cB.score + (pt.exacto ? 0 : 3)
                });
              });
            });
          });
        } else if (matchNumero) {
          // --- CASO 2: CALLE CON NÚMERO EXTERIOR ---
          const strCalle = isNaN(Number(matchNumero[1])) ? matchNumero[1].trim() : matchNumero[2].trim();
          const numStr = isNaN(Number(matchNumero[1])) ? matchNumero[2].trim() : matchNumero[1].trim();
          const numInt = parseInt(numStr, 10);

          // 2A. Buscar en direcciones locales exactas
          const dataLocal = window.TERROSA_CALLES_DATA;
          if (dataLocal && Array.isArray(dataLocal.addrs)) {
            const qBase = quitarPrefijoVia(strCalle);
            dataLocal.addrs.forEach(addr => {
              if (quitarPrefijoVia(addr.s).includes(qBase) && String(addr.n).startsWith(numStr)) {
                resultados.push({
                  lat: addr.c[0],
                  lon: addr.c[1],
                  nombre: `${addr.s} #${addr.n}`,
                  subtexto: "Dirección exacta",
                  prioridad: 0
                });
              }
            });
          }

          // 2B. Buscar número exacto con ArcGIS (interpolación exacta de números en Chihuahua) y Photon
          const [arcCands, featsNum] = await Promise.all([
            consultarArcGisZona(`${strCalle} ${numInt}`),
            consultarPhotonZona(`${strCalle} ${numInt}`)
          ]);

          arcCands.forEach(c => {
            resultados.push({
              lat: c.location.y,
              lon: c.location.x,
              nombre: `${c.address.split(",")[0]}`,
              subtexto: "Dirección exacta",
              prioridad: 0
            });
          });

          featsNum.forEach(f => {
            const p = f.properties || {};
            const c = f.geometry.coordinates;
            if (p.housenumber && String(p.housenumber).startsWith(numStr)) {
              resultados.push({
                lat: c[1],
                lon: c[0],
                nombre: `${p.street || p.name || strCalle} #${p.housenumber}`,
                subtexto: "Ubicación OSM",
                prioridad: 1
              });
            }
          });

          // 2C. Cruce por centenas de Chihuahua usando geometría real local (ej. Méndez 5009 -> Calle 50)
          const callesPrincipales = buscarCallesLocales(strCalle).slice(0, 4);
          if (numInt >= 100 && callesPrincipales.length > 0) {
            const centena = Math.floor(numInt / 100);
            const candidatosTrans = [String(centena)];
            if (centena % 2 !== 0) {
              candidatosTrans.push(String(centena - 1), String(centena + 1));
            }
            for (const cNum of candidatosTrans) {
              const callesCross = buscarCallesLocales(`Calle ${cNum}`).slice(0, 3);
              let encontroExacto = false;
              callesPrincipales.forEach(cA => {
                callesCross.forEach(cB => {
                  const cruces = calcularInterseccionCalles(cA.segs, cB.segs);
                  cruces.forEach(pt => {
                    encontroExacto = true;
                    resultados.push({
                      lat: pt.lat,
                      lon: pt.lon,
                      nombre: `${cA.nombre} #${numInt}`,
                      subtexto: `Aprox. a la altura de ${cB.nombre}`,
                      prioridad: cNum === String(centena) ? 2 : 4
                    });
                  });
                });
              });
              if (encontroExacto) break;
            }
          }

          // 2D. Tramos de la calle en territorio
          callesPrincipales.forEach(cA => {
            cA.segs.forEach(seg => {
              const mid = puntoMedioSegmento(seg);
              if (mid) {
                resultados.push({
                  lat: mid[0],
                  lon: mid[1],
                  nombre: `${cA.nombre} (#${numInt})`,
                  subtexto: "Tramo de la calle en la zona",
                  prioridad: cA.score + 10
                });
              }
            });
          });
        } else {
          // --- CASO 3: CALLE DIRECTA (LOCAL 100% EN LA ZONA) ---
          const callesLoc = buscarCallesLocales(qRaw).slice(0, 8);
          callesLoc.forEach(cA => {
            cA.segs.forEach(seg => {
              const mid = puntoMedioSegmento(seg);
              if (mid) {
                resultados.push({
                  lat: mid[0],
                  lon: mid[1],
                  nombre: cA.nombre,
                  subtexto: "Calle en la zona",
                  prioridad: cA.score
                });
              }
            });
          });

          // Si no hubo coincidencias de calle local (ej. un lugar/parque/tienda), buscar en Photon en la zona
          if (resultados.length === 0) {
            const feats = await consultarPhotonZona(qRaw);
            feats.forEach(f => {
              const c = f.geometry.coordinates;
              const p = f.properties || {};
              resultados.push({
                lat: c[1],
                lon: c[0],
                nombre: p.name || p.street || qRaw,
                subtexto: p.street || p.district || "Zona Rosario",
                prioridad: 10
              });
            });
          }
        }

        lista.innerHTML = "";
        if (!resultados || resultados.length === 0) {
          lista.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:12.5px; padding:20px 8px;">No se encontraron resultados para esa dirección en los territorios.</div>';
          return;
        }

        // Enriquecer con territorio/cuadra y priorizar resultados dentro del territorio
        const enriquecidos = resultados
          .filter(it => !isNaN(it.lat) && !isNaN(it.lon))
          .map(it => {
            const match = window.encontrarTerritorioDeCoordenada(it.lat, it.lon);
            const tId = match ? match.territorioId : null;
            return { ...it, match, tId };
          })
          .sort((a, b) => {
            const aIn = a.tId ? 0 : 1;
            const bIn = b.tId ? 0 : 1;
            if (aIn !== bIn) return aIn - bIn;
            return (a.prioridad || 0) - (b.prioridad || 0);
          });

        let encontradas = 0;
        const vistos = new Set();

        enriquecidos.forEach(item => {
          if (encontradas >= 12) return;
          const { lat, lon, match, tId } = item;
          const claveUnica = `${normTexto(item.nombre)}_${tId || 'sin_t'}`;
          if (vistos.has(claveUnica)) return;
          vistos.add(claveUnica);

          const nombreVisible = item.nombre;
          const cuadraTxt = (match && match.label) ? ` • Cuadra ${match.label}` : '';
          const subVisible = item.subtexto;

          const card = document.createElement("div");
          card.className = "item-calle-resultado";
          card.innerHTML = `
            <div style="flex:1; min-width:0;">
              <div style="font-weight:800; font-size:13.5px; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${nombreVisible}</div>
              <div style="font-size:11.5px; color:#64748b;">${subVisible}</div>
            </div>
            ${tId ? `
              <span style="font-size:11.5px; font-weight:800; background:#eff6ff; color:#1d4ed8; padding:3px 8px; border-radius:6px; border:1px solid #bfdbfe; white-space:nowrap; flex-shrink:0;">
                ${formatearNombreTerritorioCorto(tId)}${cuadraTxt}
              </span>
            ` : '<span style="font-size:11px; color:#94a3b8; flex-shrink:0;">Cerca de zona</span>'}
          `;

          card.onclick = () => {
            cerrar();
            if (typeof window.cerrarMenuHamburguesa === "function") window.cerrarMenuHamburguesa();

            if (_marcadorBusquedaCalle) {
              try { map.removeLayer(_marcadorBusquedaCalle); } catch (err) {}
            }
            _marcadorBusquedaCalle = L.marker([lat, lon]).addTo(map)
              .bindPopup(`<b>${nombreVisible}</b>${tId ? `<br>${formatearNombreTerritorioCorto(tId)}${cuadraTxt}` : ""}`)
              .openPopup();

            if (tId && typeof window.seleccionarTerritorioDirecto === 'function') {
              window.seleccionarTerritorioDirecto(tId, function () {
                map.flyTo([lat, lon], 18.5, { duration: 0.7 });
                if (match && match.label && typeof enfocarCuadraEspecifica === 'function') {
                  enfocarCuadraEspecifica(tId, match.label);
                }
              });
            } else {
              map.flyTo([lat, lon], 18.5, { duration: 0.7 });
            }

            if (typeof window.mostrarToastDiscreto === "function") {
              const terrTxt = tId ? ' en ' + formatearNombreTerritorioCorto(tId) + cuadraTxt : '';
              window.mostrarToastDiscreto(`${nombreVisible}${terrTxt}`);
            }
          };

          lista.appendChild(card);
          encontradas++;
        });

        if (encontradas === 0) {
          lista.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:12.5px; padding:20px 8px;">No se encontraron resultados dentro del territorio.</div>';
        }
      } catch (err) {
        lista.innerHTML = '<div style="text-align:center; color:#ef4444; font-size:12.5px; padding:20px 8px;">Error al buscar la dirección.</div>';
      }
    }, 220);
  };

  setTimeout(() => input.focus(), 80);
};

function activarUbicacion() {
  const menuPanel = document.getElementById("menu-panel");
  const btnUbicacion = document.getElementById("btnUbicacion");
  const btnFloatingGps = document.getElementById("btnFloatingGps");
  const bannerTop = document.getElementById("gpsBannerTop");
  const bannerText = document.getElementById("gpsBannerText");

  if (!navigator.geolocation) {
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Tu dispositivo no soporta geolocalización");
    }
    return;
  }

  if (seguimientoActivo) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
    seguimientoActivo = false;
    window.userCurrentLocation = null;
    limpiarResaltadoCuadraGps();
    ultimaNotificacionTerritorio = null;
    if (marcadorUbicacion) {
      map.removeLayer(marcadorUbicacion);
      marcadorUbicacion = null;
    }
    if (circuloPrecision) {
      map.removeLayer(circuloPrecision);
      circuloPrecision = null;
    }
    if (btnUbicacion) btnUbicacion.textContent = "Mi Ubicación";
    if (btnFloatingGps) btnFloatingGps.classList.remove("activo");
    if (bannerTop) bannerTop.style.display = "none";
    if (menuPanel && menuPanel.classList.contains("show")) {
      menuPanel.classList.remove("show");
    }
    return;
  }

  const prevLoader = document.getElementById("loaderUbicacion");
  if (prevLoader) prevLoader.remove();

  let loader = document.createElement("div");
  loader.id = "loaderUbicacion";
  loader.innerHTML = `
    <div style="
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; height: 100dvh;
      background: rgba(0,0,0,0.45); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center;
      z-index: 99999;
    ">
      <div style="
        background: white; padding: 20px 26px; border-radius: 18px; display: flex; flex-direction: column; align-items: center; gap: 10px; box-shadow: 0 10px 30px rgba(0,0,0,0.2);
      ">
        <div style="
          width: 42px; height: 42px; border: 4px solid #e2e8f0; border-top: 4px solid #1a73e8;
          border-radius: 50%; animation: spinLoader 0.9s linear infinite;
        "></div>
        <span style="font-size:13px; font-weight:700; color:#1e293b;">Obteniendo ubicación GPS...</span>
      </div>
    </div>
  `;
  document.body.appendChild(loader);

  seguimientoActivo = true;
  if (btnUbicacion) btnUbicacion.textContent = "Detener Ubicación";
  if (btnFloatingGps) btnFloatingGps.classList.add("activo");
  if (bannerTop) {
    bannerTop.style.display = "flex";
    if (bannerText) bannerText.textContent = "Obteniendo señal GPS...";
  }

  const iconoGps = L.divIcon({
    className: "marcador-gps-usuario",
    html: `<div style="width:18px; height:18px; background:#1a73e8; border:3px solid #ffffff; border-radius:50%; box-shadow:0 0 0 6px rgba(26,115,232,0.28), 0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

  watchId = navigator.geolocation.watchPosition(
    function (pos) {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const accuracy = pos.coords.accuracy || 20;

      // Detectar cuadra y territorio exactos
      const ubicacionTerritorial = window.obtenerUbicacionEnTerritorios(lat, lon);
      window.userCurrentLocation = {
        lat: lat,
        lon: lon,
        accuracy: accuracy,
        info: ubicacionTerritorial
      };

      // Actualizar marcador y círculo de precisión
      if (marcadorUbicacion) {
        marcadorUbicacion.setLatLng([lat, lon]);
      } else {
        marcadorUbicacion = L.marker([lat, lon], { icon: iconoGps, interactive: false }).addTo(map);
        map.flyTo([lat, lon], 17.5, { duration: 0.7 });
      }

      if (circuloPrecision) {
        circuloPrecision.setLatLng([lat, lon]);
        circuloPrecision.setRadius(accuracy);
      } else {
        circuloPrecision = L.circle([lat, lon], {
          radius: accuracy,
          color: "#38bdf8",
          fillColor: "#38bdf8",
          fillOpacity: 0.12,
          weight: 1,
          interactive: false
        }).addTo(map);
      }

      // Actualizar banner discreto superior y botón de acción directa
      if (bannerTop && bannerText) {
        bannerTop.style.display = "flex";
        bannerText.textContent = formatearUbicacionBanner(ubicacionTerritorial);

        const btnVerTerr = document.getElementById("btnGpsVerTerritorio");
        const pulseDot = document.getElementById("gpsPulseDot");

        if (ubicacionTerritorial && ubicacionTerritorial.territorioId) {
          if (pulseDot) pulseDot.className = "gps-pulse-dot activo-territorio";

          const terrActivoId = window.territorioActivo ? window.territorioActivo._id : "";
          if (btnVerTerr) {
            btnVerTerr.style.display = "inline-flex";
            if (terrActivoId === ubicacionTerritorial.territorioId) {
              btnVerTerr.textContent = "Enfocado";
              btnVerTerr.title = "Ya estás viendo este territorio";
              btnVerTerr.style.opacity = "0.75";
            } else {
              btnVerTerr.textContent = "Ver territorio";
              btnVerTerr.title = "Enfocar este territorio en el mapa";
              btnVerTerr.style.opacity = "1";
            }
          }
        } else {
          if (pulseDot) pulseDot.className = "gps-pulse-dot fuera";
          if (btnVerTerr) btnVerTerr.style.display = "none";
        }
      }

      // Resaltado visual en el mapa de la cuadra donde está caminando el usuario
      if (ubicacionTerritorial && ubicacionTerritorial.poligono) {
        if (cuadraResaltadaPorGps !== ubicacionTerritorial.poligono) {
          limpiarResaltadoCuadraGps();
          cuadraResaltadaPorGps = ubicacionTerritorial.poligono;
          try {
            cuadraResaltadaPorGps.setStyle({
              weight: 4,
              dashArray: "6, 4",
              color: "#2563eb",
              opacity: 1
            });
            const el = cuadraResaltadaPorGps.getElement ? cuadraResaltadaPorGps.getElement() : null;
            if (el) el.classList.add("gps-cuadra-activa");
          } catch (e) {}
        }
      } else {
        limpiarResaltadoCuadraGps();
      }

      // Notificación toast discreta al entrar a un territorio o cambiar de territorio
      const ahora = Date.now();
      if (ubicacionTerritorial && ubicacionTerritorial.territorioId) {
        if (ultimaNotificacionTerritorio !== ubicacionTerritorial.territorioId && (ahora - ultimoTiempoNotificacion > 10000)) {
          ultimaNotificacionTerritorio = ubicacionTerritorial.territorioId;
          ultimoTiempoNotificacion = ahora;
          const nomT = formatearNombreTerritorioCorto(ubicacionTerritorial.territorioId);
          const rawLbl = ubicacionTerritorial.label ? String(ubicacionTerritorial.label).trim() : "";
          const lblC = rawLbl ? (/^cuadra/i.test(rawLbl) ? rawLbl : `Cuadra ${rawLbl}`) : "";
          if (typeof window.mostrarToastDiscreto === "function") {
            window.mostrarToastDiscreto(`${nomT}${lblC ? ' • ' + lblC : ''}`);
          }
        }
      } else {
        ultimaNotificacionTerritorio = null;
      }

      // Refrescar distancias en revisitas si el modal está abierto
      if (typeof window.actualizarDistanciasEnRevisitas === "function") {
        window.actualizarDistanciasEnRevisitas();
      }

      const loaderActivo = document.getElementById("loaderUbicacion");
      if (loaderActivo) loaderActivo.remove();
    },
    function (err) {
      if (typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto("No se pudo obtener la ubicación GPS");
      }
      seguimientoActivo = false;
      limpiarResaltadoCuadraGps();
      ultimaNotificacionTerritorio = null;
      if (btnUbicacion) btnUbicacion.textContent = "Mi Ubicación";
      if (btnFloatingGps) btnFloatingGps.classList.remove("activo");
      if (bannerTop) bannerTop.style.display = "none";
      const loaderActivo = document.getElementById("loaderUbicacion");
      if (loaderActivo) loaderActivo.remove();
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 4000 }
  );
}

// ==============================================================================================================================
// 11. Menú Hamburguesa e Inicialización en DOMContentLoaded
// ==============================================================================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Inicializar todos los territorios unificados
  inicializarTerritorios();

  // Inicializar eventos de módulos
  inicializarAreaGrande();
  inicializarEventosNotas();
  if (typeof inicializarModuloCapitan === "function") inicializarModuloCapitan();

  // Selects personalizados
  initCustomSelect("customSelectorTerritorios", "selectorTerritorios", cambiarTerritorio);

  // Menú hamburguesa
  const hamburgerBtn = document.getElementById('hamburger-btn');
  const menuPanel = document.getElementById('menu-panel');
  const btnUbicacionMenu = document.getElementById('btnUbicacion');

  // Fijar exclusivamente a numeración original (viejita)
  localStorage.setItem("territorios_version", "anterior");
  window.TERRITORIO_VERSION_ACTIVA = "anterior";

  // Inicializar Control de Tema (Claro, Auto, Oscuro)
  inicializarSelectorTema();

  // Procesar enlace directo / Deep Link al abrir la aplicación (?t=24 o ?t=negocios &c=B)
  procesarDeepLink();

  if (hamburgerBtn && menuPanel) {
    hamburgerBtn.addEventListener('click', (e) => {
      const btnShareMenu = document.getElementById('btnMenuCompartirApp');
      if (btnShareMenu) {
        if (window.territorioActivo && window.territorioActivo._id) {
          const nom = formatearNombreTerritorioCorto(window.territorioActivo._id);
          btnShareMenu.textContent = `Compartir ${nom}`;
        } else {
          btnShareMenu.textContent = "Compartir enlace";
        }
      }
      menuPanel.classList.toggle('show');
      e.stopPropagation();
    });

    function cerrarMenu() {
      if (menuPanel.classList.contains('show')) menuPanel.classList.remove('show');
    }

    if (btnUbicacionMenu) {
      btnUbicacionMenu.addEventListener('click', (e) => {
        cerrarMenu();
        activarUbicacion();
        e.stopPropagation();
      });
    }

    const btnS12Menu = document.getElementById('btnMenuTarjetaS12');
    if (btnS12Menu) {
      btnS12Menu.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.abrirModalTarjetaS12 === 'function') window.abrirModalTarjetaS12();
        e.stopPropagation();
      });
    }

    const btnShareLink = document.getElementById('btnMenuCompartirApp');
    if (btnShareLink) {
      btnShareLink.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.compartirTerritorioLink === 'function') window.compartirTerritorioLink();
        e.stopPropagation();
      });
    }

    const btnResetMenu = document.getElementById('btnMenuLimpiarDatos');
    if (btnResetMenu) {
      btnResetMenu.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.confirmarResetLocal === 'function') window.confirmarResetLocal();
        e.stopPropagation();
      });
    }

    window.actualizarLabelUsuarioMenu = () => {
      const txtUsuario = document.getElementById('txtUsuarioCuentaMenu');
      if (!txtUsuario) return;
      const u = typeof window.obtenerUsuarioNube === 'function' ? window.obtenerUsuarioNube() : null;
      txtUsuario.textContent = u ? u.nombre : "Entrar";
    };
    window.actualizarLabelUsuarioMenu();

    const btnUsuarioCuenta = document.getElementById('btnMenuUsuarioCuenta');
    if (btnUsuarioCuenta) {
      btnUsuarioCuenta.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.abrirModalCambiarUsuario === 'function') {
          window.abrirModalCambiarUsuario();
        }
        e.stopPropagation();
      });
    }

    const btnToggleNotas = document.getElementById('btnMenuToggleNotas');
    const txtNotasMapa = document.getElementById('txtEstadoNotasMapa');
    const actualizarLabelNotasMapa = () => {
      if (!txtNotasMapa) return;
      const visibles = typeof window.getNotasMostradas === 'function' ? window.getNotasMostradas() : true;
      txtNotasMapa.textContent = visibles ? "Visibles" : "Ocultas";
      txtNotasMapa.style.color = visibles ? "#16a34a" : "#64748b";
    };
    actualizarLabelNotasMapa();
    if (btnToggleNotas) {
      btnToggleNotas.addEventListener('click', (e) => {
        if (typeof window.toggleVisibilidadNotasMapa === 'function') {
          window.toggleVisibilidadNotasMapa();
        }
        actualizarLabelNotasMapa();
        e.stopPropagation();
      });
    }

    const btnDescargarNotas = document.getElementById('btnMenuDescargarNotas');
    const btnMapaOffline = document.getElementById('btnMenuMapaOffline');
    if (btnMapaOffline) {
      btnMapaOffline.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.descargarMapaOffline === 'function') {
          window.descargarMapaOffline();
        }
        e.stopPropagation();
      });
    }

    const btnEditarTextoEnvio = document.getElementById('btnMenuEditarTextoEnvio');
    document.querySelectorAll('#menu-panel .menu-cat').forEach(det => {
      det.addEventListener('toggle', () => {
        if (det.open) {
          document.querySelectorAll('#menu-panel .menu-cat').forEach(other => {
            if (other !== det) other.removeAttribute('open');
          });
        }
      });
    });

    const btnGestionarCapitanes = document.getElementById('btnMenuGestionarCapitanes');
    if (btnGestionarCapitanes) {
      btnGestionarCapitanes.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.abrirModalGestionarCapitanes === 'function') {
          window.abrirModalGestionarCapitanes();
        }
        e.stopPropagation();
      });
    }
    if (btnEditarTextoEnvio) {
      btnEditarTextoEnvio.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.abrirModalEditarTextoEnvio === 'function') {
          window.abrirModalEditarTextoEnvio();
        }
        e.stopPropagation();
      });
    }

    const btnInstalarAppMenu = document.getElementById('btnMenuInstalarApp');
    if (btnInstalarAppMenu) {
      btnInstalarAppMenu.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.abrirGuiaInstalacionApp === 'function') {
          window.abrirGuiaInstalacionApp();
        }
        e.stopPropagation();
      });
    }
    if (btnDescargarNotas) {
      btnDescargarNotas.addEventListener('click', (e) => {
        cerrarMenu();
        if (typeof window.descargarCopiaCompletaNotas === 'function') {
          window.descargarCopiaCompletaNotas();
        }
        e.stopPropagation();
      });
    }

    const btnRestaurarNotas = document.getElementById('btnMenuRestaurarNotas');
    const inputRestaurar = document.getElementById('inputArchivoRestaurarNotas');
    if (btnRestaurarNotas && inputRestaurar) {
      btnRestaurarNotas.addEventListener('click', (e) => {
        cerrarMenu();
        inputRestaurar.click();
        e.stopPropagation();
      });
      inputRestaurar.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (file && typeof window.restaurarCopiaCompletaNotas === 'function') {
          window.restaurarCopiaCompletaNotas(file);
        }
        inputRestaurar.value = "";
      };
    }

    ["click", "pointerdown", "touchstart"].forEach(evt => {
      document.addEventListener(evt, (e) => {
        if (!menuPanel.contains(e.target) && !hamburgerBtn.contains(e.target)) {
          cerrarMenu();
        }
      }, { passive: true });
    });
  }

  // Botón flotante GPS directo en el mapa
  const btnFloatingGps = document.getElementById('btnFloatingGps');
  if (btnFloatingGps) {
    btnFloatingGps.addEventListener('click', (e) => {
      e.stopPropagation();
      activarUbicacion();
    });
  }

  // Centrar o enfocar territorio desde el banner superior de GPS
  const btnGpsCentrar = document.getElementById('btnGpsCentrar');
  const btnGpsVerTerr = document.getElementById('btnGpsVerTerritorio');
  const gpsBannerText = document.getElementById('gpsBannerText');

  if (btnGpsCentrar) {
    btnGpsCentrar.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.enfocarTerritorioActualUsuario === 'function') {
        window.enfocarTerritorioActualUsuario();
      }
    });
  }

  if (btnGpsVerTerr) {
    btnGpsVerTerr.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.enfocarTerritorioActualUsuario === 'function') {
        window.enfocarTerritorioActualUsuario();
      }
    });
  }

  if (gpsBannerText) {
    gpsBannerText.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.enfocarTerritorioActualUsuario === 'function') {
        window.enfocarTerritorioActualUsuario();
      }
    });
  }

  // Cerrar banner superior de GPS
  const btnGpsCerrar = document.getElementById('btnGpsCerrar');
  const gpsBannerTop = document.getElementById('gpsBannerTop');
  if (btnGpsCerrar && gpsBannerTop) {
    btnGpsCerrar.addEventListener('click', (e) => {
      e.stopPropagation();
      gpsBannerTop.style.display = 'none';
    });
  }

  // Safari iPhone reset de zoom automático en blur de inputs
  window.addEventListener("focusout", function () {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      window.scrollTo(0, 0);
      document.body.scrollTop = 0;
    }
  });
});

window.confirmarResetLocal = function () {
  const menuPanel = document.getElementById('menu-panel');
  if (menuPanel && menuPanel.classList.contains('show')) menuPanel.classList.remove('show');

  if (typeof window.mostrarConfirmacionModal === "function") {
    window.mostrarConfirmacionModal({
      titulo: "¿Borrar datos locales?",
      mensaje: "Se borrarán tus notas, revisitas y tu usuario en este dispositivo. ¿Deseas continuar?",
      icono: "trash",
      textoConfirmar: "Borrar todo",
      peligro: true,
      onConfirm: () => {
        const devId = localStorage.getItem("terrosa_dispositivo_id");
        const nombrePub = localStorage.getItem("terrosa_nombre_publicador") || localStorage.getItem("terrosa_capitan_nombre") || "";

        // Notificar a Google Sheets para eliminar el usuario de la hoja
        if (typeof window.eliminarUsuarioEnNube === "function") {
          window.eliminarUsuarioEnNube(devId, nombrePub);
        }

        localStorage.removeItem("terrosa_revisitas_data");
        localStorage.removeItem("terrosa_nombre_publicador");
        localStorage.removeItem("terrosa_capitan_nombre");
        localStorage.removeItem("terrosa_modo_capitan");
        localStorage.removeItem("terrosa_dispositivo_id");
        Object.keys(localStorage).forEach(k => {
          if (k.endsWith("_notas")) localStorage.removeItem(k);
        });

        if (typeof window.refrescarIndicadoresNotas === "function") {
          window.refrescarIndicadoresNotas();
        }
        if (typeof window.mostrarToastDiscreto === "function") {
          window.mostrarToastDiscreto("Datos locales borrados con éxito");
        }
        setTimeout(() => window.location.reload(), 1000);
      }
    });
  }
};

// Manejador del botón Atrás de Android para cerrar modales/menús antes de salir
window.__terrosaOnBack = function () {
  const modalPreview = document.getElementById("modalPreviewImgS12");
  if (modalPreview) { modalPreview.remove(); return true; }

  const modalesTop = document.querySelectorAll(".s12-modal-overlay, .terrosa-modal-overlay");
  if (modalesTop.length > 0) {
    modalesTop[modalesTop.length - 1].remove();
    return true;
  }

  const buscarCalle = document.getElementById("modalBuscarCalleGlobal");
  if (buscarCalle) { buscarCalle.remove(); return true; }

  const menuCtx = document.getElementById("menuContextual");
  if (menuCtx && menuCtx.style.display !== "none") {
    menuCtx.style.display = "none";
    return true;
  }

  const menuPanel = document.getElementById("menu-panel");
  if (menuPanel && menuPanel.classList.contains("show")) {
    menuPanel.classList.remove("show");
    return true;
  }

  return false;
};

// ==============================================================================================================================
// 12. Gestión de Tema Visual (Claro / Auto / Oscuro)
// ==============================================================================================================================
function inicializarSelectorTema() {
  const botonesTema = document.querySelectorAll(".btn-theme-opt");
  const temaGuardado = localStorage.getItem("terrosa_tema_visual") || "auto";

  function aplicarTema(modo) {
    let esOscuro = false;
    if (modo === "oscuro") {
      esOscuro = true;
    } else if (modo === "claro") {
      esOscuro = false;
    } else {
      // Auto (Predeterminado): se rige exclusivamente por el ajuste del sistema del dispositivo
      esOscuro = Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    }

    document.body.classList.toggle("modo-oscuro", esOscuro);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", esOscuro ? "#0f172a" : "#e5e3df");
    }

    botonesTema.forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-theme") === modo);
    });
  }

  botonesTema.forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      if (typeof window.reproducirSonidoClick === "function") window.reproducirSonidoClick("tap");
      const nuevoModo = btn.getAttribute("data-theme");
      localStorage.setItem("terrosa_tema_visual", nuevoModo);
      aplicarTema(nuevoModo);

      const nombres = { claro: "Modo Claro", auto: "Modo Automático", oscuro: "Modo Oscuro" };
      if (typeof window.mostrarToastDiscreto === "function") {
        window.mostrarToastDiscreto(nombres[nuevoModo] || "Tema actualizado");
      }
    };
  });

  // Escuchar cambios de preferencia del sistema si está en 'auto'
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      const modoAct = localStorage.getItem("terrosa_tema_visual") || "auto";
      if (modoAct === "auto") aplicarTema("auto");
    });
  }

  aplicarTema(temaGuardado);
}





// Modal de Ajustes: Editar texto de envío de WhatsApp
window.abrirModalEditarTextoEnvio = function () {
  const prev = document.getElementById("modalEditarTextoEnvio");
  if (prev) prev.remove();

  const PLANTILLA_DEFAULT = "📍{saludo}, los territorios para {momento} son:\n\n{lista}";
  const actual = localStorage.getItem("terrosa_plantilla_whatsapp") || PLANTILLA_DEFAULT;

  const modal = document.createElement("div");
  modal.id = "modalEditarTextoEnvio";
  modal.className = "terrosa-modal-overlay";
  modal.style.zIndex = "1000008";
  modal.innerHTML = `
    <div class="terrosa-modal-card" style="max-width:360px; padding:22px 20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a;">Editar texto de envío</h3>
        <button id="cerrarModalTextoEnvioX" class="btn-icon-square">✕</button>
      </div>
      <p style="font-size:12px; color:#64748b; margin:0 0 10px 0; line-height:1.4;">
        Usa <b>{saludo}</b> (Buenos días/tardes/noches), <b>{momento}</b> (esta mañana/esta tarde/el día de mañana) y <b>{lista}</b>.
      </p>
      <textarea id="inputPlantillaWhatsApp" rows="5" style="
        width:100%; padding:11px 12px; border-radius:12px; border:1.5px solid #cbd5e1;
        background:#f8fafc; color:#0f172a; font-family:inherit; font-size:13.5px;
        margin-bottom:12px; resize:vertical; box-sizing:border-box; outline:none;
      ">${actual.replace(/</g, "&lt;")}</textarea>
      <div style="display:flex; gap:8px;">
        <button id="btnRestaurarPlantillaWa" style="
          background:#f1f5f9; border:none; border-radius:12px; color:#475569;
          font-weight:700; padding:10px 12px; font-size:12.5px; cursor:pointer;
        ">Restaurar</button>
        <button id="btnGuardarPlantillaWa" style="
          flex:1; background:linear-gradient(135deg,#2563eb,#1d4ed8); border:none; border-radius:12px;
          color:#fff; font-weight:800; padding:10px 14px; font-size:13.5px; cursor:pointer;
        ">Guardar texto</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const cerrar = () => { if (document.body.contains(modal)) modal.remove(); };
  modal.querySelector("#cerrarModalTextoEnvioX").onclick = cerrar;
  const textarea = modal.querySelector("#inputPlantillaWhatsApp");

  modal.querySelector("#btnRestaurarPlantillaWa").onclick = () => {
    textarea.value = PLANTILLA_DEFAULT;
  };
  modal.querySelector("#btnGuardarPlantillaWa").onclick = () => {
    const val = textarea.value.trim();
    if (!val) {
      localStorage.removeItem("terrosa_plantilla_whatsapp");
    } else {
      localStorage.setItem("terrosa_plantilla_whatsapp", val);
    }
    cerrar();
    if (typeof window.mostrarToastDiscreto === "function") {
      window.mostrarToastDiscreto("Texto de envío guardado");
    }
  };
};
