/* =========================================================
   D-Utils · Fondo Dinámico de Burbujas, Escenarios Ilustrados
   y Motor de Transiciones
   - Escenarios ilustrados Día / Noche por personaje con crossfade
   - Filtro SVG sutil de refracción submarina (sRGB) en el bucle rAF
   - Burbujas iridiscentes ascendentes sobre <canvas> transparente
   - Motor extensible de transiciones coordinadas (punto ciego,
     precarga en paralelo, tiempo mínimo, timeout seguro y cancelación)
   - Transición inicial con burbujas.gif al entrar a cualquier página
   - Detección de DPR, resize, visibilidad y prefers-reduced-motion
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsFondo && window.DUtilsFondo._inicializado) return;

  var TIMEOUT_SEGURO_DEFECTO_MS = 4500;
  var PERSONAJES_FONDO = ["bob-esponja", "patricio", "calamardo", "sr-cangrejo", "arenita"];
  var CLAVE_PERSONAJE_FONDO = "dutils-personaje-fondo";
  var INTERVALO_REFRACCION_MS = 33;
  var DURACION_CROSSFADE_SLOT_MS = 600;
  var TIMEOUT_PRECARGA_CAMBIO_MS = 900;

  var canvas = null;
  var ctx = null;
  var animId = null;
  var ejecutando = false;

  var escenarioEl = null;
  var slotsEscenario = [];
  var indiceSlotActivo = 0;
  var personajeFondoActual = null;
  var ultimaVistaPortada = 0;
  var tokenCambioEscenario = 0;
  var timerLimpiezaSlot = null;
  var urlsFondoPrecargadas = {};
  var turbAguaEl = null;
  var ultimoTiempoRefraccion = 0;
  var listenersEscenarioRegistrados = false;
  var precargaInicialProgramada = false;

  var ancho = 0;
  var alto = 0;
  var dpr = 1;

  var ultimoTiempo = 0;
  var tiempoAcumulado = 0;
  var mediaReducirMovimiento = null;

  var burbujas = [];
  var anchoBurbujas = 0;
  var transicionInicialReproducida = false;
  var contadorTransiciones = 0;
  var transicionActiva = null;
  var blobGifBurbujas = null;
  var precargaGifIniciada = false;
  var TRANSICIONES = {};

  function esModoEmbebido() {
    if (document.documentElement.getAttribute("data-dutils-embebido") === "1") return true;
    return !!(window.DUtils && window.DUtils.embebido);
  }

  function esPersonajeValido(id) {
    return typeof id === "string" && PERSONAJES_FONDO.indexOf(id) !== -1;
  }

  function leerPersonajeSesion() {
    try {
      var guardado = window.sessionStorage.getItem(CLAVE_PERSONAJE_FONDO);
      return esPersonajeValido(guardado) ? guardado : null;
    } catch (e) {
      return null;
    }
  }

  function guardarPersonajeSesion(id) {
    if (!esPersonajeValido(id)) return;
    try {
      window.sessionStorage.setItem(CLAVE_PERSONAJE_FONDO, id);
    } catch (e) { /* sin sessionStorage */ }
  }

  function obtenerUrlFondo(personajeId, momento) {
    var base = obtenerRutaAssets();
    return base + "personajes/" + personajeId + "/img/fondo-" + momento + ".webp";
  }

  function precargarUrlFondo(url, alTerminar) {
    if (!url) {
      if (typeof alTerminar === "function") alTerminar();
      return null;
    }
    var estado = urlsFondoPrecargadas[url];
    if (estado && estado.lista) {
      if (typeof alTerminar === "function") alTerminar();
      return null;
    }
    if (estado && estado.img) {
      if (typeof alTerminar === "function") estado.callbacks.push(alTerminar);
      return estado.img;
    }

    var img = new Image();
    var registro = {
      img: img,
      lista: false,
      callbacks: typeof alTerminar === "function" ? [alTerminar] : []
    };
    urlsFondoPrecargadas[url] = registro;

    function finalizar() {
      if (registro.lista) return;
      registro.lista = true;
      img.onload = null;
      img.onerror = null;
      var cbs = registro.callbacks.slice();
      registro.callbacks.length = 0;
      for (var i = 0; i < cbs.length; i++) {
        try { cbs[i](); } catch (e) { /* ignorar */ }
      }
    }

    var decodificando = false;
    function decodificarYFinalizar() {
      if (registro.lista || decodificando) return;
      decodificando = true;
      img.onload = null;
      img.onerror = null;
      if (typeof img.decode === "function") {
        img.decode().then(finalizar, finalizar);
      } else {
        finalizar();
      }
    }

    img.onload = decodificarYFinalizar;
    img.onerror = finalizar;
    img.decoding = "async";
    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      decodificarYFinalizar();
    }
    return img;
  }

  function precargarPersonajeFondo(personajeId) {
    if (!esPersonajeValido(personajeId)) return;
    var momentoActual = document.documentElement.getAttribute("data-bob-momento") === "noche" ? "noche" : "dia";
    var momentoOpuesto = momentoActual === "noche" ? "dia" : "noche";
    precargarUrlFondo(obtenerUrlFondo(personajeId, momentoActual));
    precargarUrlFondo(obtenerUrlFondo(personajeId, momentoOpuesto));
  }

  function precargarAdyacentesVista(indiceVista) {
    if (!document.getElementById("vista-portada")) return;
    var total = PERSONAJES_FONDO.length;
    if (total < 2) return;
    var base = ((typeof indiceVista === "number" ? indiceVista : 0) % total + total) % total;
    var prevId = PERSONAJES_FONDO[(base - 1 + total) % total];
    var nextId = PERSONAJES_FONDO[(base + 1) % total];
    if (prevId !== personajeFondoActual) precargarPersonajeFondo(prevId);
    if (nextId !== personajeFondoActual && nextId !== prevId) precargarPersonajeFondo(nextId);
  }

  function programarPrecargaVecinos(indiceVista) {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(function () {
        precargarAdyacentesVista(indiceVista);
      }, { timeout: 1500 });
    } else {
      window.setTimeout(function () {
        precargarAdyacentesVista(indiceVista);
      }, 700);
    }
  }

  function aplicarFondosEnSlot(slotObj, personajeId) {
    if (!slotObj || !esPersonajeValido(personajeId)) return;
    slotObj.dia.style.backgroundImage = 'url("' + obtenerUrlFondo(personajeId, "dia") + '")';
    slotObj.noche.style.backgroundImage = 'url("' + obtenerUrlFondo(personajeId, "noche") + '")';
    slotObj.el.setAttribute("data-personaje", personajeId);
  }

  function crearOEncontrarEscenario() {
    escenarioEl = document.getElementById("dutils-escenario-fondo");
    if (!escenarioEl) {
      escenarioEl = document.createElement("div");
      escenarioEl.id = "dutils-escenario-fondo";
      escenarioEl.setAttribute("aria-hidden", "true");
      escenarioEl.setAttribute("data-filtro-activo", "0");

      for (var i = 0; i < 2; i++) {
        var slot = document.createElement("div");
        slot.className = "dutils-escenario-slot" + (i === 0 ? " activo" : "");
        slot.setAttribute("data-slot", String(i));

        var capaDia = document.createElement("div");
        capaDia.className = "dutils-escenario-capa dutils-escenario-dia";

        var capaNoche = document.createElement("div");
        capaNoche.className = "dutils-escenario-capa dutils-escenario-noche";

        slot.appendChild(capaDia);
        slot.appendChild(capaNoche);
        escenarioEl.appendChild(slot);
      }

      if (document.body) {
        document.body.insertBefore(escenarioEl, document.body.firstChild);
      } else {
        document.documentElement.appendChild(escenarioEl);
      }
    }

    var nodosSlot = escenarioEl.querySelectorAll(".dutils-escenario-slot");
    slotsEscenario = [];
    for (var j = 0; j < nodosSlot.length; j++) {
      var nodo = nodosSlot[j];
      slotsEscenario.push({
        el: nodo,
        dia: nodo.querySelector(".dutils-escenario-dia"),
        noche: nodo.querySelector(".dutils-escenario-noche")
      });
    }
  }

  function actualizarEstadoFiltroAgua() {
    if (!escenarioEl) return;
    var activar = !!(turbAguaEl && !debeReducirMovimiento());
    escenarioEl.setAttribute("data-filtro-activo", activar ? "1" : "0");
  }

  function asegurarFiltroAguaSvg() {
    if (esModoEmbebido() || !document.body) return;
    var svgExistente = document.getElementById("dutils-svg-filtro-agua");
    if (!svgExistente && window.DUtilsIconos && window.DUtilsIconos.filtroAguaSubmarina) {
      var temp = document.createElement("div");
      temp.innerHTML = window.DUtilsIconos.filtroAguaSubmarina;
      var nuevoSvg = temp.firstElementChild;
      if (nuevoSvg) {
        document.body.insertBefore(nuevoSvg, document.body.firstChild);
        svgExistente = nuevoSvg;
      }
    }
    if (svgExistente) {
      turbAguaEl = document.getElementById("dutils-turb-agua");
    }
    actualizarEstadoFiltroAgua();
  }

  function actualizarIconos() {
    asegurarFiltroAguaSvg();
  }

  function obtenerPersonajeInicial() {
    var esPortada = !!document.getElementById("vista-portada");
    var arranqueHerramienta = document.documentElement.getAttribute("data-shell-arranque") === "herramienta";
    if (esPortada && !arranqueHerramienta) {
      return PERSONAJES_FONDO[0];
    }
    return leerPersonajeSesion() || PERSONAJES_FONDO[0];
  }

  function cambiarEscenario(personajeId, opciones) {
    if (esModoEmbebido()) return false;
    if (!escenarioEl || slotsEscenario.length < 2) {
      crearOEncontrarEscenario();
    }

    var opts = opciones || {};
    var destinoId = esPersonajeValido(personajeId)
      ? personajeId
      : (personajeFondoActual || PERSONAJES_FONDO[0]);

    guardarPersonajeSesion(destinoId);
    if (!opts.forzar && destinoId === personajeFondoActual) {
      return false;
    }

    tokenCambioEscenario += 1;
    var tokenActual = tokenCambioEscenario;
    var momentoActual = document.documentElement.getAttribute("data-bob-momento") === "noche" ? "noche" : "dia";
    var momentoOpuesto = momentoActual === "noche" ? "dia" : "noche";
    var instantaneo = !!opts.instantaneo || debeReducirMovimiento() || !personajeFondoActual;

    function aplicarCambio() {
      if (tokenActual !== tokenCambioEscenario) return;
      if (timerLimpiezaSlot) {
        window.clearTimeout(timerLimpiezaSlot);
        timerLimpiezaSlot = null;
      }

      var slotSaliente = slotsEscenario[indiceSlotActivo];
      var nuevoIndice = 1 - indiceSlotActivo;
      var slotEntrante = slotsEscenario[nuevoIndice];

      if (instantaneo) {
        slotSaliente.el.classList.remove("activo", "saliente");
        aplicarFondosEnSlot(slotEntrante, destinoId);
        slotEntrante.el.style.transition = "none";
        slotEntrante.dia.style.transition = "none";
        slotEntrante.noche.style.transition = "none";
        slotEntrante.el.classList.remove("saliente");
        slotEntrante.el.classList.add("activo");
        void slotEntrante.el.offsetWidth;
        slotEntrante.el.style.transition = "";
        slotEntrante.dia.style.transition = "";
        slotEntrante.noche.style.transition = "";
        indiceSlotActivo = nuevoIndice;
        personajeFondoActual = destinoId;
        return;
      }

      aplicarFondosEnSlot(slotEntrante, destinoId);
      slotEntrante.el.style.transition = "none";
      slotEntrante.dia.style.transition = "none";
      slotEntrante.noche.style.transition = "none";
      slotEntrante.el.classList.remove("activo", "saliente");
      void slotEntrante.el.offsetWidth;
      slotEntrante.el.style.transition = "";
      slotEntrante.dia.style.transition = "";
      slotEntrante.noche.style.transition = "";

      slotSaliente.el.classList.remove("activo");
      slotSaliente.el.classList.add("saliente");
      slotEntrante.el.classList.add("activo");

      indiceSlotActivo = nuevoIndice;
      personajeFondoActual = destinoId;

      timerLimpiezaSlot = window.setTimeout(function () {
        timerLimpiezaSlot = null;
        slotSaliente.el.classList.remove("saliente");
      }, DURACION_CROSSFADE_SLOT_MS);
    }

    if (instantaneo) {
      aplicarCambio();
      precargarUrlFondo(obtenerUrlFondo(destinoId, momentoActual));
      precargarUrlFondo(obtenerUrlFondo(destinoId, momentoOpuesto));
      return true;
    }

    var cambioEjecutado = false;
    var timerEspera = null;
    function ejecutarUnaVez() {
      if (cambioEjecutado || tokenActual !== tokenCambioEscenario) return;
      cambioEjecutado = true;
      if (timerEspera) {
        window.clearTimeout(timerEspera);
        timerEspera = null;
      }
      aplicarCambio();
    }

    precargarUrlFondo(obtenerUrlFondo(destinoId, momentoActual), ejecutarUnaVez);
    precargarUrlFondo(obtenerUrlFondo(destinoId, momentoOpuesto));
    timerEspera = window.setTimeout(ejecutarUnaVez, TIMEOUT_PRECARGA_CAMBIO_MS);
    return true;
  }

  function obtenerEscenario() {
    return personajeFondoActual;
  }

  function registrarEventosEscenario() {
    if (listenersEscenarioRegistrados) return;
    listenersEscenarioRegistrados = true;

    window.addEventListener("dutils:vista-cambiada", function (e) {
      var detail = (e && e.detail) || {};
      if (detail.motivo === "filtro" || detail.busquedaActiva) return;
      var vista = (typeof detail.vista === "number") ? detail.vista : 0;
      ultimaVistaPortada = vista;
      var idPersonaje = PERSONAJES_FONDO[vista];
      if (idPersonaje) {
        cambiarEscenario(idPersonaje);
        programarPrecargaVecinos(vista);
      }
    });

    window.addEventListener("hashchange", function () {
      if (!document.getElementById("vista-portada")) return;
      var hash = window.location.hash || "";
      if (!/^#\/[^/?#]+/.test(hash)) {
        var idVista = PERSONAJES_FONDO[ultimaVistaPortada] || PERSONAJES_FONDO[0];
        if (idVista !== personajeFondoActual) {
          cambiarEscenario(idVista);
        }
      }
    });
  }

  function crearOEncontrarCanvas() {
    canvas = document.getElementById("dutils-fondo-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "dutils-fondo-canvas";
      canvas.setAttribute("aria-hidden", "true");
      if (document.body) {
        if (escenarioEl && escenarioEl.parentNode === document.body) {
          document.body.insertBefore(canvas, escenarioEl.nextSibling);
        } else {
          document.body.insertBefore(canvas, document.body.firstChild);
        }
      } else {
        document.documentElement.appendChild(canvas);
      }
    }
    ctx = canvas.getContext("2d", { alpha: true });
  }

  function redimensionar() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;

    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    canvas.style.width = ancho + "px";
    canvas.style.height = alto + "px";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
      renderizarFotogramaEstatico();
    }
  }

  // ---------- MOTOR DE BURBUJAS ASCENDENTES ----------

  function crearBurbuja(desdeAbajo) {
    var r = 8 + Math.pow(Math.random(), 1.35) * 26;
    var profundidad = 0.45 + ((r - 8) / 26) * 0.55;
    return {
      r: r,
      xBase: Math.random() * Math.max(ancho, 320),
      y: desdeAbajo
        ? (alto + r * (1.4 + Math.random() * 4))
        : (Math.random() * (alto + r * 2) - r),
      vy: 30 + (r * 1.15) + Math.random() * 20,
      wobbleAmp: 6 + Math.random() * 18,
      wobbleFreq: 0.0008 + Math.random() * 0.0014,
      wobblePhase: Math.random() * Math.PI * 2,
      squishFreq: 0.002 + Math.random() * 0.0025,
      squishPhase: Math.random() * Math.PI * 2,
      squishAmp: 0.03 + Math.random() * 0.045,
      profundidad: profundidad
    };
  }

  function asegurarBurbujas() {
    var objetivo = Math.max(20, Math.min(44, Math.round(ancho / 38)));
    if (burbujas.length === 0) {
      for (var i = 0; i < objetivo; i++) {
        burbujas.push(crearBurbuja(false));
      }
    } else if (burbujas.length < objetivo) {
      while (burbujas.length < objetivo) {
        burbujas.push(crearBurbuja(true));
      }
    } else if (burbujas.length > objetivo) {
      burbujas.length = objetivo;
    }

    if (anchoBurbujas > 0 && anchoBurbujas !== ancho) {
      var ratioX = ancho / anchoBurbujas;
      for (var j = 0; j < burbujas.length; j++) {
        burbujas[j].xBase *= ratioX;
      }
    }
    anchoBurbujas = ancho;
  }

  function actualizarYRenderizarBurbujas(deltaMs, estatico) {
    ctx.clearRect(0, 0, ancho, alto);
    asegurarBurbujas();

    var esNoche = document.documentElement.getAttribute("data-bob-momento") === "noche";
    var dt = estatico ? 0 : (deltaMs / 1000);
    var t = tiempoAcumulado;

    for (var i = 0; i < burbujas.length; i++) {
      var b = burbujas[i];
      if (!estatico) {
        b.y -= b.vy * dt;
        if (b.y < -b.r * 2.3) {
          burbujas[i] = crearBurbuja(true);
          b = burbujas[i];
        }
      }

      var bx = b.xBase + Math.sin(t * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
      var squish = Math.sin(t * b.squishFreq + b.squishPhase) * b.squishAmp;
      var alfa = b.profundidad * (esNoche ? 0.92 : 0.82);

      ctx.save();
      ctx.translate(bx, b.y);
      ctx.scale(1 + squish, 1 - squish * 0.8);

      // Cuerpo translúcido de la burbuja con brillo iridiscente interior
      var grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.08, 0, 0, b.r);
      grad.addColorStop(0.0, "rgba(255, 255, 255, " + (0.14 * alfa) + ")");
      grad.addColorStop(0.55, "rgba(170, 240, 255, " + (0.07 * alfa) + ")");
      grad.addColorStop(0.84, "rgba(255, 196, 236, " + (0.15 * alfa) + ")");
      grad.addColorStop(1.0, "rgba(255, 255, 255, " + (0.42 * alfa) + ")");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      // Contorno exterior fino luminoso
      ctx.lineWidth = Math.max(1, b.r * 0.065);
      ctx.strokeStyle = "rgba(230, 250, 255, " + (0.62 * alfa) + ")";
      ctx.stroke();

      // Arco iridiscente superior (cian / violeta)
      ctx.lineWidth = Math.max(1.2, b.r * 0.09);
      ctx.strokeStyle = "rgba(110, 235, 255, " + (0.58 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.9, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();

      // Arco iridiscente inferior (rosa / ámbar)
      ctx.strokeStyle = "rgba(255, 175, 210, " + (0.52 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.88, Math.PI * 0.15, Math.PI * 0.82);
      ctx.stroke();

      // Reflejo especular principal
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.85 * alfa) + ")";
      ctx.save();
      ctx.translate(-b.r * 0.36, -b.r * 0.36);
      ctx.rotate(-0.68);
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 0.24, b.r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Punto secundario de brillo
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.65 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(-b.r * 0.16, -b.r * 0.56, Math.max(1.1, b.r * 0.065), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // ---------- MOTOR DE TRANSICIONES COORDINADAS ----------

  function debeReducirMovimiento() {
    if (mediaReducirMovimiento) return !!mediaReducirMovimiento.matches;
    if (window.matchMedia) {
      mediaReducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
      return !!mediaReducirMovimiento.matches;
    }
    return false;
  }

  function esThenable(valor) {
    return !!(valor && (typeof valor === "object" || typeof valor === "function") && typeof valor.then === "function");
  }

  function obtenerRutaAssets() {
    return (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
  }

  function limpiarOverlayResidual() {
    var previo = document.getElementById("dutils-bob-transicion");
    if (previo && previo.parentNode) {
      previo.parentNode.removeChild(previo);
    }
  }

  function precargarGifBurbujas() {
    if (precargaGifIniciada || blobGifBurbujas) return;
    if (typeof window.fetch !== "function" || !window.URL || typeof window.URL.createObjectURL !== "function") {
      return;
    }
    var protocolo = (window.location && window.location.protocol) || "";
    if (protocolo !== "http:" && protocolo !== "https:") {
      return;
    }
    precargaGifIniciada = true;

    var urlGif = obtenerRutaAssets() + "img/burbujas.gif";
    window.fetch(urlGif, { cache: "force-cache" })
      .then(function (resp) {
        if (!resp || !resp.ok) return null;
        return resp.blob();
      })
      .then(function (blob) {
        if (blob && blob.size > 0) {
          blobGifBurbujas = blob;
        }
      })
      .catch(function () {
        /* fallback silencioso a URL directa con marca temporal */
      });
  }

  function normalizarDefinicionTransicion(nombre, def) {
    if (!nombre || typeof nombre !== "string" || !def || typeof def.montar !== "function") {
      return null;
    }
    return {
      nombre: nombre,
      puntoCiegoMs: (typeof def.puntoCiegoMs === "number" && def.puntoCiegoMs >= 0) ? def.puntoCiegoMs : 420,
      inicioSalidaMs: (typeof def.inicioSalidaMs === "number" && def.inicioSalidaMs >= 0) ? def.inicioSalidaMs : 1150,
      maxInicioSalidaMs: (typeof def.maxInicioSalidaMs === "number" && def.maxInicioSalidaMs >= 0) ? def.maxInicioSalidaMs : null,
      duracionSalidaMs: (typeof def.duracionSalidaMs === "number" && def.duracionSalidaMs >= 0) ? def.duracionSalidaMs : 240,
      esperaVisualMaxMs: (typeof def.esperaVisualMaxMs === "number" && def.esperaVisualMaxMs >= 0) ? def.esperaVisualMaxMs : 350,
      montar: def.montar
    };
  }

  function registrarTransicion(nombre, definicion) {
    var normalizada = normalizarDefinicionTransicion(nombre, definicion);
    if (!normalizada) return false;
    TRANSICIONES[normalizada.nombre] = normalizada;
    return true;
  }

  // Transición por defecto: cortina de burbujas (burbujas.gif, 22 fotogramas / 1360 ms).
  // maxInicioSalidaMs fija una única pasada visual para evitar que el GIF vuelva a arrancar en bucle.
  registrarTransicion("burbujas", {
    puntoCiegoMs: 420,
    inicioSalidaMs: 1150,
    maxInicioSalidaMs: 1150,
    duracionSalidaMs: 240,
    esperaVisualMaxMs: 350,
    montar: function (entorno) {
      limpiarOverlayResidual();

      var overlay = document.createElement("div");
      overlay.id = "dutils-bob-transicion";
      overlay.setAttribute("data-transicion-tipo", "burbujas");
      overlay.setAttribute("aria-hidden", "true");

      var img = document.createElement("img");
      img.alt = "";
      img.decoding = "sync";

      var urlBlobCreada = null;
      var srcGif = "";
      if (blobGifBurbujas && window.URL && typeof window.URL.createObjectURL === "function") {
        try {
          urlBlobCreada = window.URL.createObjectURL(blobGifBurbujas);
          srcGif = urlBlobCreada;
        } catch (e) {
          urlBlobCreada = null;
        }
      }
      if (!srcGif) {
        srcGif = entorno.rutaAssets + "img/burbujas.gif?t=" + Date.now();
      }

      var notificado = false;
      var timerEsperaImg = null;
      function notificarLista() {
        if (notificado) return;
        notificado = true;
        if (timerEsperaImg) {
          window.clearTimeout(timerEsperaImg);
          timerEsperaImg = null;
        }
        img.onload = null;
        img.onerror = null;
        if (typeof entorno.alEstarListaVisual === "function") {
          entorno.alEstarListaVisual();
        }
      }

      img.onload = notificarLista;
      img.onerror = notificarLista;
      img.src = srcGif;

      overlay.appendChild(img);
      document.body.appendChild(overlay);

      if (!entorno.silencioso && window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.transicionBurbujas === "function") {
        window.DUtils.audio.transicionBurbujas();
      }

      if (img.complete && img.naturalWidth > 0) {
        notificarLista();
      } else {
        timerEsperaImg = window.setTimeout(notificarLista, entorno.esperaVisualMaxMs);
      }

      return {
        overlay: overlay,
        iniciarSalida: function () {
          overlay.classList.add("saliendo");
        },
        desmontar: function () {
          if (timerEsperaImg) {
            window.clearTimeout(timerEsperaImg);
            timerEsperaImg = null;
          }
          img.onload = null;
          img.onerror = null;
          if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }
          if (urlBlobCreada && window.URL && typeof window.URL.revokeObjectURL === "function") {
            try {
              window.URL.revokeObjectURL(urlBlobCreada);
            } catch (e) { /* ignorar */ }
            urlBlobCreada = null;
          }
        }
      };
    }
  });

  function programarTimerEstado(estado, fn, delayMs) {
    var id = window.setTimeout(function () {
      var idx = estado.timers.indexOf(id);
      if (idx !== -1) estado.timers.splice(idx, 1);
      fn();
    }, delayMs);
    estado.timers.push(id);
    return id;
  }

  function limpiarTimersEstado(estado) {
    while (estado.timers.length) {
      window.clearTimeout(estado.timers.pop());
    }
  }

  function esperarThenables(lista, alCompletar) {
    var pendientes = [];
    for (var i = 0; i < lista.length; i++) {
      if (esThenable(lista[i])) {
        pendientes.push(lista[i]);
      }
    }
    if (!pendientes.length) {
      alCompletar();
      return;
    }

    var restantes = pendientes.length;
    var llamado = false;
    function marcarUno(err, esError) {
      if (esError && typeof console !== "undefined" && console.error) {
        console.error("[D-Utils] Error en promesa de transición:", err);
      }
      restantes -= 1;
      if (restantes <= 0 && !llamado) {
        llamado = true;
        alCompletar();
      }
    }

    for (var j = 0; j < pendientes.length; j++) {
      (function (thenable) {
        var yaResuelta = false;
        thenable.then(
          function () {
            if (yaResuelta) return;
            yaResuelta = true;
            marcarUno(null, false);
          },
          function (err) {
            if (yaResuelta) return;
            yaResuelta = true;
            marcarUno(err, true);
          }
        );
      })(pendientes[j]);
    }
  }

  function cancelarEstado(estado) {
    if (!estado || estado.cancelada || estado.terminada) return;
    estado.cancelada = true;
    estado.terminada = true;
    limpiarTimersEstado(estado);

    if (transicionActiva === estado) {
      transicionActiva = null;
    }

    var listeners = estado.listenersCancelar.slice();
    estado.listenersCancelar.length = 0;
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i]();
      } catch (err) {
        if (typeof console !== "undefined" && console.error) {
          console.error("[D-Utils] Error en alCancelar de transición:", err);
        }
      }
    }

    if (estado.instanciaVisual && typeof estado.instanciaVisual.desmontar === "function") {
      try {
        estado.instanciaVisual.desmontar();
      } catch (e) { /* ignorar */ }
    } else {
      limpiarOverlayResidual();
    }

    if (typeof estado.resolverPromesa === "function") {
      var resolver = estado.resolverPromesa;
      estado.resolverPromesa = null;
      resolver({
        completada: false,
        cancelada: true,
        porTimeout: false,
        reducida: estado.reducida,
        tipo: estado.tipo
      });
    }
  }

  function cancelarTransicion() {
    if (transicionActiva) {
      cancelarEstado(transicionActiva);
    } else {
      limpiarOverlayResidual();
    }
  }

  function enTransicion() {
    return !!(transicionActiva && !transicionActiva.cancelada && !transicionActiva.terminada);
  }

  function ejecutarTransicion(opciones) {
    var opts = opciones || {};
    var tipoSolicitado = (typeof opts.tipo === "string" && opts.tipo) ? opts.tipo : "burbujas";
    var def = TRANSICIONES[tipoSolicitado] || TRANSICIONES.burbujas;

    // Cancelar limpiamente cualquier transición previa en curso (navegaciones rápidas)
    if (transicionActiva) {
      cancelarEstado(transicionActiva);
    }

    contadorTransiciones += 1;
    var reducida = debeReducirMovimiento() || !document.body;
    var timeoutBase = (typeof opts.timeoutSeguroMs === "number" && opts.timeoutSeguroMs > 0)
      ? opts.timeoutSeguroMs
      : TIMEOUT_SEGURO_DEFECTO_MS;
    var timeoutSeguroMs = reducida
      ? timeoutBase
      : Math.max(timeoutBase, def.puntoCiegoMs + 400);

    var estado = {
      id: contadorTransiciones,
      tipo: def.nombre,
      reducida: reducida,
      cancelada: false,
      saliendo: false,
      visualTerminada: false,
      trabajoTerminado: false,
      terminada: false,
      porTimeout: false,
      yaEjecutoAlCubrir: false,
      timers: [],
      listenersCancelar: [],
      instanciaVisual: null,
      resolverPromesa: null
    };

    var contexto = {
      id: estado.id,
      tipo: estado.tipo,
      reducida: estado.reducida,
      cancelada: function () {
        return estado.cancelada;
      },
      alCancelar: function (fn) {
        if (typeof fn !== "function") return;
        if (estado.cancelada) {
          try { fn(); } catch (err) { /* ignorar */ }
          return;
        }
        if (!estado.terminada) {
          estado.listenersCancelar.push(fn);
        }
      }
    };

    transicionActiva = estado;

    return new Promise(function (resolve) {
      estado.resolverPromesa = resolve;

      function desmontarVisualSiSigueActiva() {
        if (estado.instanciaVisual && typeof estado.instanciaVisual.desmontar === "function") {
          var inst = estado.instanciaVisual;
          estado.instanciaVisual = null;
          try {
            inst.desmontar();
          } catch (e) { /* ignorar */ }
        }
      }

      function finalizarCompletada() {
        if (estado.cancelada || estado.terminada) return;
        estado.terminada = true;
        limpiarTimersEstado(estado);
        estado.listenersCancelar.length = 0;

        desmontarVisualSiSigueActiva();
        if (transicionActiva === estado) {
          transicionActiva = null;
        }

        var resolver = estado.resolverPromesa;
        estado.resolverPromesa = null;
        if (typeof resolver === "function") {
          resolver({
            completada: true,
            cancelada: false,
            porTimeout: estado.porTimeout,
            reducida: estado.reducida,
            tipo: estado.tipo
          });
        }
      }

      function intentarFinalizar() {
        if (estado.cancelada || estado.terminada) return;
        if (estado.visualTerminada && estado.trabajoTerminado) {
          finalizarCompletada();
        }
      }

      function completarSalidaVisual() {
        if (estado.cancelada || estado.terminada || estado.visualTerminada) return;
        estado.visualTerminada = true;
        desmontarVisualSiSigueActiva();
        intentarFinalizar();
      }

      function iniciarSalidaVisual() {
        if (estado.cancelada || estado.saliendo || estado.terminada) return;
        estado.saliendo = true;

        if (estado.instanciaVisual && typeof estado.instanciaVisual.iniciarSalida === "function") {
          try {
            estado.instanciaVisual.iniciarSalida();
          } catch (e) { /* ignorar */ }
        }

        if (def.duracionSalidaMs <= 0) {
          completarSalidaVisual();
          return;
        }
        programarTimerEstado(estado, completarSalidaVisual, def.duracionSalidaMs);
      }

      function invocarAlCubrirSeguro() {
        if (estado.cancelada || estado.yaEjecutoAlCubrir) return null;
        estado.yaEjecutoAlCubrir = true;
        if (typeof opts.alCubrir !== "function") return null;
        try {
          return opts.alCubrir(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alCubrir de transición:", err);
          }
          return null;
        }
      }

      function invocarAlTimeoutSeguro() {
        if (estado.cancelada || typeof opts.alTimeout !== "function") return;
        try {
          opts.alTimeout(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alTimeout de transición:", err);
          }
        }
      }

      // 1. Callback de inicio en paralelo (t = 0 ms, p. ej. precarga de iframe)
      var promesaInicio = null;
      if (typeof opts.alIniciar === "function") {
        try {
          promesaInicio = opts.alIniciar(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alIniciar de transición:", err);
          }
        }
        if (estado.cancelada) return;
      }

      // 2. Camino inmediato para prefers-reduced-motion: reduce (o sin body)
      if (reducida) {
        var promesaCubrirReducida = invocarAlCubrirSeguro();
        if (estado.cancelada) return;

        var promesasReducidas = [promesaInicio, promesaCubrirReducida];
        var hayPromesasReducidas = esThenable(promesaInicio) || esThenable(promesaCubrirReducida);

        if (!hayPromesasReducidas) {
          finalizarCompletada();
          return;
        }

        programarTimerEstado(estado, function () {
          if (estado.cancelada || estado.terminada) return;
          estado.porTimeout = true;
          invocarAlTimeoutSeguro();
          if (estado.cancelada) return;
          finalizarCompletada();
        }, timeoutSeguroMs);

        esperarThenables(promesasReducidas, function () {
          if (estado.cancelada || estado.terminada) return;
          finalizarCompletada();
        });
        return;
      }

      // 3. Camino visual coordinado (cortina animada)
      var marcaInicioVisual = 0;
      var cronometroArrancado = false;
      var visualLista = false;
      var montajeTerminado = false;

      // Timeout de seguridad global desde t = 0 ms
      programarTimerEstado(estado, function () {
        if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;
        estado.porTimeout = true;
        estado.trabajoTerminado = true;
        if (!estado.yaEjecutoAlCubrir) {
          invocarAlCubrirSeguro();
          if (estado.cancelada) return;
        }
        invocarAlTimeoutSeguro();
        if (estado.cancelada) return;
        if (estado.visualTerminada) {
          intentarFinalizar();
        } else {
          iniciarSalidaVisual();
        }
      }, timeoutSeguroMs);

      function arrancarCronometroVisual() {
        if (cronometroArrancado || estado.cancelada || estado.terminada) return;
        cronometroArrancado = true;
        marcaInicioVisual = Date.now();

        // Evita que GIFs en bucle infinito inicien una segunda pasada si la carga tarda más
        if (def.maxInicioSalidaMs !== null) {
          programarTimerEstado(estado, iniciarSalidaVisual, def.maxInicioSalidaMs);
        }

        function enPuntoCiego() {
          if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;

          var promesaCubrir = invocarAlCubrirSeguro();
          if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;

          esperarThenables([promesaInicio, promesaCubrir], function () {
            if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;
            estado.trabajoTerminado = true;

            if (estado.visualTerminada) {
              intentarFinalizar();
              return;
            }
            if (estado.saliendo) return;

            var transcurrido = Date.now() - marcaInicioVisual;
            var restante = Math.max(0, def.inicioSalidaMs - transcurrido);
            if (restante > 0) {
              programarTimerEstado(estado, iniciarSalidaVisual, restante);
            } else {
              iniciarSalidaVisual();
            }
          });
        }

        if (def.puntoCiegoMs <= 0) {
          enPuntoCiego();
        } else {
          programarTimerEstado(estado, enPuntoCiego, def.puntoCiegoMs);
        }
      }

      function marcarVisualLista() {
        if (visualLista || estado.cancelada || estado.saliendo || estado.terminada) return;
        visualLista = true;
        if (montajeTerminado) {
          arrancarCronometroVisual();
        }
      }

      try {
        estado.instanciaVisual = def.montar({
          rutaAssets: obtenerRutaAssets(),
          silencioso: !!opts.silencioso,
          esperaVisualMaxMs: def.esperaVisualMaxMs,
          alEstarListaVisual: marcarVisualLista
        });
      } catch (err) {
        if (typeof console !== "undefined" && console.error) {
          console.error("[D-Utils] Error al montar transición:", err);
        }
        visualLista = true;
      }

      montajeTerminado = true;
      if (estado.cancelada || estado.terminada) return;

      // Si el montaje ya avisó (o si una transición personalizada no llama a alEstarListaVisual),
      // garantizamos que el cronómetro arranque como máximo tras esperaVisualMaxMs.
      if (visualLista) {
        arrancarCronometroVisual();
      } else {
        programarTimerEstado(estado, marcarVisualLista, def.esperaVisualMaxMs);
      }
    });
  }

  function reproducirTransicionBurbujas(forzar) {
    if (!document.body) return null;
    if (debeReducirMovimiento()) return null;
    if (!forzar && transicionInicialReproducida) return null;
    transicionInicialReproducida = true;
    return ejecutarTransicion({ tipo: "burbujas" });
  }

  function bucleAnimacion(marcaTiempo) {
    if (!ejecutando) return;

    if (!ultimoTiempo) ultimoTiempo = marcaTiempo;
    var delta = Math.min(marcaTiempo - ultimoTiempo, 50);
    ultimoTiempo = marcaTiempo;

    tiempoAcumulado += delta;
    if (turbAguaEl && !debeReducirMovimiento() && (tiempoAcumulado - ultimoTiempoRefraccion) >= INTERVALO_REFRACCION_MS) {
      ultimoTiempoRefraccion = tiempoAcumulado;
      var fx = 0.0075 + Math.sin(tiempoAcumulado * 0.00035) * 0.0012;
      var fy = 0.0135 + Math.cos(tiempoAcumulado * 0.00028) * 0.0015;
      turbAguaEl.setAttribute("baseFrequency", fx.toFixed(5) + " " + fy.toFixed(5));
    }
    actualizarYRenderizarBurbujas(delta, false);

    animId = window.requestAnimationFrame(bucleAnimacion);
  }

  function renderizarFotogramaEstatico() {
    actualizarYRenderizarBurbujas(0, true);
  }

  function onVisibilidadCambiada() {
    if (document.hidden) {
      pausar();
    } else {
      reanudar();
    }
  }

  function onPreferenciaMovimientoCambiada(e) {
    actualizarEstadoFiltroAgua();
    if (e.matches) {
      pausar();
      renderizarFotogramaEstatico();
    } else {
      reanudar();
    }
  }

  function pausar() {
    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }
    ejecutando = false;
  }

  function reanudar() {
    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
      renderizarFotogramaEstatico();
      return;
    }
    if (!ejecutando) {
      ejecutando = true;
      ultimoTiempo = 0;
      animId = window.requestAnimationFrame(bucleAnimacion);
    }
  }

  var listenerMovimientoRegistrado = false;

  function iniciar() {
    if (esModoEmbebido()) {
      return;
    }
    if (window.DUtilsFondo && window.DUtilsFondo._inicializado && canvas && escenarioEl) {
      asegurarFiltroAguaSvg();
      return;
    }

    if (!mediaReducirMovimiento && window.matchMedia) {
      mediaReducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
    }

    crearOEncontrarEscenario();
    asegurarFiltroAguaSvg();
    var idInicial = obtenerPersonajeInicial();
    cambiarEscenario(idInicial, { instantaneo: true, forzar: true });
    registrarEventosEscenario();

    crearOEncontrarCanvas();
    redimensionar();

    if (!listenerMovimientoRegistrado && mediaReducirMovimiento && mediaReducirMovimiento.addEventListener) {
      listenerMovimientoRegistrado = true;
      mediaReducirMovimiento.addEventListener("change", onPreferenciaMovimientoCambiada);
    }

    window.addEventListener("resize", redimensionar, { passive: true });
    document.addEventListener("visibilitychange", onVisibilidadCambiada);
    window.addEventListener("pageshow", function (e) {
      if (e && e.persisted) {
        cancelarTransicion();
        actualizarEstadoFiltroAgua();
        if (debeReducirMovimiento()) {
          renderizarFotogramaEstatico();
        } else if (!document.hidden) {
          reanudar();
        }
      }
    });

    precargarGifBurbujas();

    if (!precargaInicialProgramada && document.getElementById("vista-portada")) {
      precargaInicialProgramada = true;
      var idxInicial = Math.max(0, PERSONAJES_FONDO.indexOf(idInicial));
      if (document.readyState === "complete") {
        programarPrecargaVecinos(idxInicial);
      } else {
        window.addEventListener("load", function () {
          programarPrecargaVecinos(idxInicial);
        }, { once: true });
      }
    }

    if (debeReducirMovimiento()) {
      renderizarFotogramaEstatico();
    } else {
      reanudar();
      if (document.documentElement.getAttribute("data-shell-arranque") !== "herramienta") {
        reproducirTransicionBurbujas(false);
      }
    }
  }

  window.DUtilsFondo = {
    _inicializado: true,
    iniciar: iniciar,
    pausar: pausar,
    reanudar: reanudar,
    redimensionar: redimensionar,
    cambiarEscenario: cambiarEscenario,
    obtenerEscenario: obtenerEscenario,
    actualizarIconos: actualizarIconos,
    reproducirTransicionBurbujas: reproducirTransicionBurbujas,
    ejecutarTransicion: ejecutarTransicion,
    cancelarTransicion: cancelarTransicion,
    enTransicion: enTransicion,
    registrarTransicion: registrarTransicion
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (!canvas) iniciar();
    });
  } else {
    iniciar();
  }
})();
