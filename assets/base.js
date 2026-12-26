/* =========================================================
   D-Utils · Código común a todas las páginas
   - Detecta modo embebido en iframe (data-dutils-embebido="1")
   - Aplica el momento Día/Noche antes de pintar (sin parpadeos)
   - Inserta la barra superior (topbar) con radio, sonido y modo Día/Noche
   - Puente postMessage (canal "dutils-spa") con el shell SPA
   - Gestiona el favicon
   - Motor de efectos de sonido sintéticos (Web Audio API)
   - Atajos de teclado en escritorio (/, Esc, M, R)
   Se carga en el <head> de cada página, sin "defer".
   ========================================================= */
(function () {
  "use strict";

  var FAVICON = "favicon.png";
  var CLAVE_SONIDO = "dutils-sonido";
  var CLAVE_BOB_MODO = "dutils-bob-modo";
  var CLAVE_CURSOR = "dutils-cursor";
  var CANAL_SPA = "dutils-spa";
  var raiz = document.documentElement;
  var base = document.currentScript ? document.currentScript.src : location.href;

  // Detección síncrona de ejecución embebida dentro del iframe del shell SPA
  var esEmbebido = false;
  try {
    esEmbebido = window.self !== window.top;
  } catch (e) {
    esEmbebido = true;
  }
  if (esEmbebido) {
    raiz.setAttribute("data-dutils-embebido", "1");
  }

  var sufijoVersion = "";
  try {
    sufijoVersion = new URL(base).search || "";
  } catch (e) {
    sufijoVersion = "";
  }
  var urlRaiz = "";
  var urlRaizDir = "";
  var urlAssets = "";
  try {
    urlRaiz = new URL("../index.html", base).href;
    urlRaizDir = new URL("../", base).href;
    urlAssets = new URL(".", base).href;
  } catch (e) {
    urlRaiz = "../index.html";
    urlRaizDir = "../";
    urlAssets = "./";
  }

  function leerLS(clave) {
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  }
  function guardarLS(clave, valor) {
    try { localStorage.setItem(clave, valor); } catch (e) { /* sin almacenamiento */ }
  }

  // ---------- PUENTE POSTMESSAGE (CANAL dutils-spa) ----------
  function obtenerTargetOrigin() {
    var orig = window.location && window.location.origin;
    if (orig && orig !== "null" && /^https?:\/\//i.test(orig)) {
      return orig;
    }
    return "*";
  }

  function esMensajeDelPadre(evento) {
    if (!evento || !esEmbebido || evento.source !== window.parent) return false;
    var datos = evento.data;
    if (!datos || typeof datos !== "object" || datos.canal !== CANAL_SPA) return false;
    var origActual = window.location && window.location.origin;
    if (origActual && origActual !== "null" && /^https?:\/\//i.test(origActual)) {
      return evento.origin === origActual;
    }
    return evento.origin === "null" || evento.origin === "";
  }

  function enviarAlPadre(carga) {
    if (!esEmbebido || !window.parent || typeof window.parent.postMessage !== "function") {
      return false;
    }
    var mensaje = { canal: CANAL_SPA };
    if (carga && typeof carga === "object") {
      for (var clave in carga) {
        if (Object.prototype.hasOwnProperty.call(carga, clave)) {
          mensaje[clave] = carga[clave];
        }
      }
    }
    try {
      window.parent.postMessage(mensaje, obtenerTargetOrigin());
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- 1. CICLO DÍA / NOCHE (inmediato en <head>) ----------
  function resolverMomentoBob(modo) {
    if (modo === "dia" || modo === "noche") return modo;
    var hora = new Date().getHours();
    return (hora >= 7 && hora < 19) ? "dia" : "noche";
  }

  function aplicarMomentoBob(modo, emitirEvento) {
    var m = (modo === "dia" || modo === "noche") ? modo : "auto";
    var previo = raiz.getAttribute("data-bob-momento");
    var momento = resolverMomentoBob(m);
    raiz.setAttribute("data-bob-momento", momento);

    var debeEmitir = emitirEvento === true || (emitirEvento === "si-cambia" && previo !== momento);
    if (debeEmitir && typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("dutils:bob-momento-cambiado", {
        detail: { modo: m, momento: momento }
      }));
    }
    return momento;
  }

  aplicarMomentoBob(leerLS(CLAVE_BOB_MODO) || "auto", false);

  // ---------- 1b. CURSORES BOB ESPONJA (inmediato en <head>) ----------
  var cursorActivo = leerLS(CLAVE_CURSOR) !== "0";

  function aplicarCursor(activo, emitirEvento) {
    var previo = cursorActivo;
    cursorActivo = !!activo;
    raiz.setAttribute("data-bob-cursor", cursorActivo ? "1" : "0");
    if (emitirEvento && previo !== cursorActivo && typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("dutils:cursor-cambiado", {
        detail: { activo: cursorActivo }
      }));
    }
    return cursorActivo;
  }

  aplicarCursor(cursorActivo, false);

  // Favicon (relativo a assets/, omitido en modo embebido)
  if (!esEmbebido) {
    try {
      var icono = document.createElement("link");
      icono.rel = "icon";
      icono.href = new URL(FAVICON, base).href;
      document.head.appendChild(icono);
    } catch (e) {
      /* fallback si URL falla */
    }
  }

  // Estilos globales (relativo a assets/css/base.css)
  if (typeof document !== "undefined" && !document.querySelector('link[href*="base.css"]')) {
    try {
      var linkEstilos = document.createElement("link");
      linkEstilos.rel = "stylesheet";
      linkEstilos.href = new URL("css/base.css" + sufijoVersion, base).href;
      document.head.appendChild(linkEstilos);
    } catch (e) {
      /* fallback si URL falla */
    }
  }

  // Carga bajo demanda solo los componentes compartidos ausentes tras parsear el HTML,
  // propagando el parámetro de versión (?v=...) de base.js para evitar cachés obsoletas.
  function inyectarScriptSiFalta(existe, rutaRelativa, alCargar) {
    if (typeof window === "undefined" || existe) return;
    try {
      var ruta = rutaRelativa + sufijoVersion;
      var script = document.createElement("script");
      script.src = new URL(ruta, base).href;
      if (typeof alCargar === "function") {
        script.onload = alCargar;
      }
      document.head.appendChild(script);
    } catch (e) {
      /* fallback si URL falla */
    }
  }

  function asegurarComponentesBase() {
    inyectarScriptSiFalta(!!window.DUtilsUtil, "../componentes/nucleo/utilidades.js");

    inyectarScriptSiFalta(!!window.DUtilsIconos, "../componentes/nucleo/iconos.js", function () {
      if (!esEmbebido) {
        actualizarBotonSonido();
        actualizarBotonCursor();
        if (window.DUtilsTemas && window.DUtilsTemas.actualizarIconos) {
          window.DUtilsTemas.actualizarIconos();
        }
        if (window.DUtilsRadio && window.DUtilsRadio.actualizarIconos) {
          window.DUtilsRadio.actualizarIconos();
        }
        if (window.DUtilsFondo && window.DUtilsFondo.actualizarIconos) {
          window.DUtilsFondo.actualizarIconos();
        }
      }
    });

    if (!esEmbebido) {
      inyectarScriptSiFalta(!!window.DUtilsTemas, "../componentes/nucleo/temas.js", function () {
        var host = document.getElementById("tema-host");
        if (host && window.DUtilsTemas && window.DUtilsTemas.montar) {
          window.DUtilsTemas.montar(host);
        }
      });

      inyectarScriptSiFalta(!!window.DUtilsRadio, "../componentes/nucleo/radio.js", function () {
        var host = document.getElementById("radio-host");
        if (host && window.DUtilsRadio && window.DUtilsRadio.montar) {
          window.DUtilsRadio.montar(host);
        }
      });

      inyectarScriptSiFalta(!!window.DUtilsFondo, "../componentes/nucleo/fondo.js", function () {
        if (window.DUtilsFondo && window.DUtilsFondo.iniciar) {
          window.DUtilsFondo.iniciar();
        }
      });
    }

    inyectarScriptSiFalta(!!window.DUtilsFooter, "../componentes/nucleo/footer.js", function () {
      if (window.DUtilsFooter && window.DUtilsFooter.montar) {
        window.DUtilsFooter.montar();
      }
    });
  }

  // ---------- 2. MOTOR DE AUDIO SINTÉTICO Y EFECTOS MP3 ----------
  var audioCtx = null;
  var sonidoActivo = leerLS(CLAVE_SONIDO) === "1"; // por defecto silenciado

  // Niveles de volumen configurables (escalaGlobal al 70% sobre los niveles base)
  var VOLUMEN_AUDIO = {
    escalaGlobal: 0.7,
    burbujaHover: 0.15,
    transicionBurbujas: 0.48,
    popBurbuja: 0.45
  };

  function obtenerAudioContext() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtor();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function reproducirTono(freqInicio, freqFin, duracion, tipo, gananciaMax) {
    if (!sonidoActivo) return;
    try {
      var ctx = obtenerAudioContext();
      if (!ctx) return;

      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();

      osc.type = tipo || "sine";
      osc.frequency.setValueAtTime(freqInicio, now);
      if (freqFin && freqFin !== freqInicio) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(10, freqFin), now + duracion);
      }

      var maxVol = (gananciaMax || 0.025) * VOLUMEN_AUDIO.escalaGlobal;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(maxVol, now + duracion * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duracion);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duracion + 0.01);
    } catch (e) {
      /* silenciar cualquier excepción de audio */
    }
  }

  var Sonidos = {
    hover: function () {
      reproducirTono(780, 1040, 0.03, "sine", 0.018);
    },
    click: function () {
      reproducirTono(520, 880, 0.065, "triangle", 0.04);
    },
    accion: function () {
      reproducirTono(660, 1320, 0.09, "sine", 0.045);
    },
    tecleo: function () {
      reproducirTono(1200, 900, 0.015, "triangle", 0.012);
    },
    activado: function () {
      reproducirTono(440, 660, 0.06, "sine", 0.035);
      setTimeout(function () {
        reproducirTono(660, 880, 0.08, "sine", 0.04);
      }, 70);
    },
    desactivado: function () {
      reproducirTono(550, 320, 0.07, "sine", 0.03);
    }
  };

  var ultimoIndiceBurbuja = -1;
  var audioTransicionActual = null;

  function reproducirArchivoAudio(rutaRelativa, volumenBase) {
    if (!sonidoActivo) return null;
    if (esEmbebido) {
      enviarAlPadre({
        tipo: "sfx-archivo",
        ruta: rutaRelativa,
        volumen: volumenBase
      });
      return null;
    }
    if (typeof Audio === "undefined") return null;
    try {
      var audio = new Audio(urlAssets + rutaRelativa);
      var vol = (typeof volumenBase === "number" ? volumenBase : 0.45) * VOLUMEN_AUDIO.escalaGlobal;
      audio.volume = Math.max(0, Math.min(1, vol));
      var promesa = audio.play();
      if (promesa && typeof promesa.catch === "function") {
        promesa.catch(function () { /* autoplay bloqueado antes de interacción */ });
      }
      return audio;
    } catch (e) {
      return null;
    }
  }

  function reproducirBurbujaHover() {
    if (!sonidoActivo) return;
    var indice = Math.floor(Math.random() * 7);
    if (indice === ultimoIndiceBurbuja) {
      indice = (indice + 1 + Math.floor(Math.random() * 6)) % 7;
    }
    ultimoIndiceBurbuja = indice;
    reproducirArchivoAudio("audio/burbujas/burbujas-" + (indice + 1) + ".mp3", VOLUMEN_AUDIO.burbujaHover);
  }

  function reproducirPopBurbuja() {
    if (!sonidoActivo) return;
    reproducirArchivoAudio("audio/burbujas/pop-burbuja.mp3", VOLUMEN_AUDIO.popBurbuja);
  }

  function reproducirTransicionBurbujasAudio() {
    if (!sonidoActivo) return;
    if (audioTransicionActual) {
      try {
        audioTransicionActual.pause();
        audioTransicionActual.currentTime = 0;
      } catch (e) { /* ignorar */ }
    }
    audioTransicionActual = reproducirArchivoAudio("audio/burbujas/burbujas-transicion.mp3", VOLUMEN_AUDIO.transicionBurbujas);
  }

  var mapaSfxLocal = {
    hover: Sonidos.hover,
    click: Sonidos.click,
    accion: Sonidos.accion,
    tecleo: Sonidos.tecleo,
    pop: reproducirPopBurbuja,
    burbujaHover: reproducirBurbujaHover,
    transicionBurbujas: reproducirTransicionBurbujasAudio
  };

  function reproducirSfx(nombre) {
    if (!sonidoActivo) return;
    if (esEmbebido) {
      enviarAlPadre({ tipo: "sfx", nombre: nombre });
      return;
    }
    var fn = mapaSfxLocal[nombre];
    if (typeof fn === "function") {
      fn();
    }
  }

  function fijarSonido(activo, conSonidoFeedback) {
    if (esEmbebido) {
      enviarAlPadre({ tipo: "sonido-fijar", activo: !!activo });
      return;
    }
    sonidoActivo = !!activo;
    guardarLS(CLAVE_SONIDO, sonidoActivo ? "1" : "0");
    if (sonidoActivo && conSonidoFeedback) {
      Sonidos.activado();
    }
    actualizarBotonSonido();
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("dutils:sonido-cambiado", {
        detail: { activo: sonidoActivo }
      }));
    }
  }

  function alternarSonido() {
    if (esEmbebido) {
      enviarAlPadre({ tipo: "sonido-alternar" });
      return;
    }
    var nuevo = !sonidoActivo;
    if (nuevo) {
      obtenerAudioContext();
      fijarSonido(true, true);
    } else {
      Sonidos.desactivado();
      fijarSonido(false, false);
    }
  }

  // ---------- 2b. PROXY DE RADIO Y RECEPTOR DE ESTADO (MODO EMBEBIDO) ----------
  var estadoRadioRemoto = {
    sonando: false,
    volumen: 0.2,
    aleatorio: false,
    repetir: false,
    pista: null,
    playlist: [],
    playlists: [],
    playlistActiva: null
  };

  if (esEmbebido && !window.DUtilsRadio) {
    window.DUtilsRadio = {
      _inicializado: true,
      _esProxy: true,
      montar: function () { return null; },
      reproducir: function () { enviarAlPadre({ tipo: "radio", accion: "reproducir" }); },
      pausar: function () { enviarAlPadre({ tipo: "radio", accion: "pausar" }); },
      alternar: function () { enviarAlPadre({ tipo: "radio", accion: "alternar" }); },
      siguiente: function () { enviarAlPadre({ tipo: "radio", accion: "siguiente" }); },
      anterior: function () { enviarAlPadre({ tipo: "radio", accion: "anterior" }); },
      abrirCola: function () { enviarAlPadre({ tipo: "radio", accion: "abrirCola" }); },
      cerrarCola: function () { enviarAlPadre({ tipo: "radio", accion: "cerrarCola" }); },
      alternarCola: function () { enviarAlPadre({ tipo: "radio", accion: "alternarCola" }); },
      alternarAleatorio: function () { enviarAlPadre({ tipo: "radio", accion: "alternarAleatorio" }); },
      alternarRepetir: function () { enviarAlPadre({ tipo: "radio", accion: "alternarRepetir" }); },
      seleccionarPlaylist: function (idOIndice, autoPlay) {
        enviarAlPadre({ tipo: "radio", accion: "seleccionarPlaylist", idOIndice: idOIndice, autoPlay: !!autoPlay });
        return true;
      },
      fijarVolumen: function (valor) { enviarAlPadre({ tipo: "radio", accion: "fijarVolumen", valor: valor }); },
      obtenerVolumen: function () { return estadoRadioRemoto.volumen; },
      estaSonando: function () { return estadoRadioRemoto.sonando; },
      estaAleatorio: function () { return estadoRadioRemoto.aleatorio; },
      estaRepetir: function () { return estadoRadioRemoto.repetir; },
      pistaActual: function () { return estadoRadioRemoto.pista; },
      playlist: function () { return estadoRadioRemoto.playlist; },
      playlists: function () { return estadoRadioRemoto.playlists; },
      playlistActiva: function () { return estadoRadioRemoto.playlistActiva; },
      actualizarIconos: function () {}
    };
  }

  function aplicarEstadoSincronizado(msg) {
    if (!msg || typeof msg !== "object") return;

    if (msg.momentoBob === "dia" || msg.momentoBob === "noche" || msg.modoBob === "auto" || msg.modoBob === "dia" || msg.modoBob === "noche") {
      var previo = raiz.getAttribute("data-bob-momento");
      var modo = (msg.modoBob === "dia" || msg.modoBob === "noche") ? msg.modoBob : "auto";
      var momento = (msg.momentoBob === "dia" || msg.momentoBob === "noche")
        ? msg.momentoBob
        : resolverMomentoBob(modo);
      raiz.setAttribute("data-bob-momento", momento);
      if (previo !== momento && typeof window !== "undefined" && typeof CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("dutils:bob-momento-cambiado", {
          detail: { modo: modo, momento: momento }
        }));
      }
    }

    if (typeof msg.sonidoActivo === "boolean" && sonidoActivo !== msg.sonidoActivo) {
      sonidoActivo = msg.sonidoActivo;
      if (typeof window !== "undefined" && typeof CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("dutils:sonido-cambiado", {
          detail: { activo: sonidoActivo }
        }));
      }
    }

    if (typeof msg.cursorActivo === "boolean" && cursorActivo !== msg.cursorActivo) {
      aplicarCursor(msg.cursorActivo, true);
    }

    var radioCambio = false;
    if (typeof msg.radioSonando === "boolean" && estadoRadioRemoto.sonando !== msg.radioSonando) {
      estadoRadioRemoto.sonando = msg.radioSonando;
      radioCambio = true;
    }
    if (typeof msg.radioVolumen === "number" && !isNaN(msg.radioVolumen)) {
      var volNorm = Math.max(0, Math.min(1, msg.radioVolumen));
      if (estadoRadioRemoto.volumen !== volNorm) {
        estadoRadioRemoto.volumen = volNorm;
        radioCambio = true;
      }
    }
    if (typeof msg.radioAleatorio === "boolean" && estadoRadioRemoto.aleatorio !== msg.radioAleatorio) {
      estadoRadioRemoto.aleatorio = msg.radioAleatorio;
      radioCambio = true;
    }
    if (typeof msg.radioRepetir === "boolean" && estadoRadioRemoto.repetir !== msg.radioRepetir) {
      estadoRadioRemoto.repetir = msg.radioRepetir;
      radioCambio = true;
    }
    if (msg.radioPista !== undefined) {
      var pistaPrevSrc = estadoRadioRemoto.pista ? estadoRadioRemoto.pista.src : null;
      var pistaNuevaSrc = msg.radioPista ? msg.radioPista.src : null;
      if (pistaPrevSrc !== pistaNuevaSrc) radioCambio = true;
      estadoRadioRemoto.pista = msg.radioPista;
    }
    if (Array.isArray(msg.radioPlaylist)) {
      estadoRadioRemoto.playlist = msg.radioPlaylist;
    }
    if (Array.isArray(msg.radioPlaylists)) {
      estadoRadioRemoto.playlists = msg.radioPlaylists;
    }
    if (msg.radioPlaylistActiva !== undefined) {
      var plPrevId = estadoRadioRemoto.playlistActiva ? estadoRadioRemoto.playlistActiva.id : null;
      var plNuevaId = msg.radioPlaylistActiva ? msg.radioPlaylistActiva.id : null;
      if (plPrevId !== plNuevaId) radioCambio = true;
      estadoRadioRemoto.playlistActiva = msg.radioPlaylistActiva;
    }

    if (radioCambio && typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("dutils:radio-cambiada", {
        detail: {
          sonando: estadoRadioRemoto.sonando,
          volumen: estadoRadioRemoto.volumen,
          aleatorio: estadoRadioRemoto.aleatorio,
          repetir: estadoRadioRemoto.repetir,
          pista: estadoRadioRemoto.pista,
          playlistActiva: estadoRadioRemoto.playlistActiva
        }
      }));
    }
  }

  if (esEmbebido && typeof window !== "undefined") {
    window.addEventListener("message", function (evento) {
      if (!esMensajeDelPadre(evento)) return;
      var msg = evento.data;
      if (msg.tipo === "sincronizar-estado") {
        aplicarEstadoSincronizado(msg);
      }
    });
  }

  // ---------- 3. API GLOBAL WINDOW.DUtils ----------
  window.DUtils = {
    embebido: esEmbebido,
    rutaAssets: urlAssets,
    rutaRaiz: urlRaizDir,
    audio: {
      activo: function () { return sonidoActivo; },
      alternar: alternarSonido,
      activar: function () { fijarSonido(true, true); },
      desactivar: function () { fijarSonido(false, false); },
      hover: function () { reproducirSfx("hover"); },
      click: function () { reproducirSfx("click"); },
      accion: function () { reproducirSfx("accion"); },
      tecleo: function () { reproducirSfx("tecleo"); },
      pop: function () { reproducirSfx("pop"); },
      burbujaHover: function () { reproducirSfx("burbujaHover"); },
      transicionBurbujas: function () { reproducirSfx("transicionBurbujas"); },
      reproducirArchivo: reproducirArchivoAudio
    },
    get radio() {
      return window.DUtilsRadio;
    },
    get fondo() {
      return window.DUtilsFondo;
    },
    get footer() {
      return window.DUtilsFooter;
    },
    cursor: {
      activo: function () { return cursorActivo; },
      alternar: function () { return fijarCursor(!cursorActivo); },
      activar: function () { return fijarCursor(true); },
      desactivar: function () { return fijarCursor(false); }
    },
    aplicarMomentoBob: aplicarMomentoBob
  };

  // ---------- 4. MONTAJE DE LA BARRA SUPERIOR (TOPBAR) ----------
  var botonSonidoEl = null;
  var botonCursorEl = null;

  function fijarCursor(activo) {
    aplicarCursor(activo, true);
    guardarLS(CLAVE_CURSOR, cursorActivo ? "1" : "0");
    actualizarBotonCursor();
    return cursorActivo;
  }

  function actualizarBotonCursor() {
    if (!botonCursorEl) return;
    botonCursorEl.classList.toggle("active", cursorActivo);
    botonCursorEl.setAttribute("aria-pressed", String(cursorActivo));
    if (!botonCursorEl.querySelector("svg") && window.DUtilsIconos && window.DUtilsIconos.cursorMano) {
      botonCursorEl.innerHTML = window.DUtilsIconos.cursorMano;
    }
    botonCursorEl.title = cursorActivo
      ? "Cursores de Bob Esponja activados (Clic para desactivar)"
      : "Cursores de Bob Esponja desactivados (Clic para activar)";
  }

  function actualizarBotonSonido() {
    if (!botonSonidoEl) return;
    botonSonidoEl.classList.toggle("active", sonidoActivo);
    botonSonidoEl.setAttribute("aria-pressed", String(sonidoActivo));
    var texto = botonSonidoEl.querySelector(".sound-text");
    if (texto) {
      texto.textContent = sonidoActivo ? "FX: ON" : "FX: OFF";
    }

    if (!botonSonidoEl.querySelector("svg") && window.DUtilsIconos && window.DUtilsIconos.sonido) {
      botonSonidoEl.insertAdjacentHTML("afterbegin", window.DUtilsIconos.sonido);
    }

    botonSonidoEl.title = sonidoActivo
      ? "Efectos de sonido activados (Pulsa M para silenciar)"
      : "Efectos de sonido silenciados (Pulsa M para activar)";
  }

  function montarTopbar() {
    if (esEmbebido || document.querySelector(".topbar")) return;

    var barra = document.createElement("header");
    barra.className = "topbar";

    var enlaceInicio = document.createElement("a");
    enlaceInicio.className = "topbar-brand";
    enlaceInicio.href = urlRaiz || "index.html";
    enlaceInicio.innerHTML = '<span class="topbar-brand-mark">B</span><span>D-Utils</span>';

    var contenedorControles = document.createElement("div");
    contenedorControles.className = "topbar-controls";

    var slotRadio = document.createElement("div");
    slotRadio.className = "topbar-radio-slot";
    slotRadio.id = "radio-host";
    if (window.DUtilsRadio && window.DUtilsRadio.montar) {
      window.DUtilsRadio.montar(slotRadio);
    }
    contenedorControles.appendChild(slotRadio);

    botonSonidoEl = document.createElement("button");
    botonSonidoEl.type = "button";
    botonSonidoEl.className = "sound-btn";
    botonSonidoEl.setAttribute("aria-label", "Activar o desactivar efectos de sonido");
    var iconoSonido = (window.DUtilsIconos && window.DUtilsIconos.sonido) || "";
    botonSonidoEl.innerHTML = iconoSonido + '<span class="sound-text">FX: OFF</span>';
    botonSonidoEl.addEventListener("click", function () {
      alternarSonido();
    });

    botonCursorEl = document.createElement("button");
    botonCursorEl.type = "button";
    botonCursorEl.className = "cursor-btn";
    botonCursorEl.setAttribute("aria-label", "Activar o desactivar cursores de Bob Esponja");
    botonCursorEl.innerHTML = (window.DUtilsIconos && window.DUtilsIconos.cursorMano) || "";
    botonCursorEl.addEventListener("click", function () {
      fijarCursor(!cursorActivo);
    });

    var slotTema = document.createElement("div");
    slotTema.className = "topbar-theme-slot";
    slotTema.id = "tema-host";
    if (window.DUtilsTemas && window.DUtilsTemas.montar) {
      window.DUtilsTemas.montar(slotTema);
    }

    contenedorControles.appendChild(botonSonidoEl);
    contenedorControles.appendChild(botonCursorEl);
    contenedorControles.appendChild(slotTema);

    barra.appendChild(enlaceInicio);
    barra.appendChild(contenedorControles);

    document.body.insertBefore(barra, document.body.firstChild);

    actualizarBotonSonido();
    actualizarBotonCursor();
  }

  // ---------- 5. DELEGACIÓN GLOBAL DE SONIDOS INTERACTIVOS ----------
  function delegarSonidos() {
    var ultimoElementoHover = null;

    document.addEventListener("mouseover", function (e) {
      if (!sonidoActivo) return;
      var el = e.target.closest("a, button, .filter-chip, input, select");
      if (!el || el.disabled || el.matches(".burbuja-card, .escenario-adorno, [data-sonido-propio='true']")) {
        ultimoElementoHover = null;
        return;
      }

      if (el === ultimoElementoHover || (e.relatedTarget && el.contains(e.relatedTarget))) {
        return;
      }

      ultimoElementoHover = el;
      reproducirSfx("hover");
    }, { passive: true });

    document.addEventListener("mouseout", function (e) {
      if (ultimoElementoHover && (!e.relatedTarget || !ultimoElementoHover.contains(e.relatedTarget))) {
        ultimoElementoHover = null;
      }
    }, { passive: true });

    document.addEventListener("click", function (e) {
      var el = e.target.closest("a, button, .filter-chip");
      if (el && !el.disabled && sonidoActivo && !el.matches(".burbuja-card, .escenario-adorno, [data-sonido-propio='true']")) {
        reproducirSfx("click");
      }
    });
  }

  // ---------- 5b. INTERCEPTACIÓN DE ENLACES A INICIO (MODO EMBEBIDO) ----------
  function normalizarRutaUrl(urlObj) {
    var ruta = (urlObj.pathname || "").replace(/\/+$/, "");
    if (urlObj.protocol === "file:") {
      ruta = ruta.toLowerCase();
    }
    return urlObj.protocol + "//" + urlObj.host + ruta;
  }

  function interceptarEnlacesInicio() {
    if (!esEmbebido) return;

    var rutaInicioArchivo = "";
    var rutaInicioDir = "";
    try {
      rutaInicioArchivo = normalizarRutaUrl(new URL(urlRaiz, window.location.href));
      rutaInicioDir = normalizarRutaUrl(new URL(urlRaizDir, window.location.href));
    } catch (e) {
      return;
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        return;
      }
      var enlace = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!enlace || enlace.hasAttribute("download")) return;

      var target = (enlace.getAttribute("target") || "").trim().toLowerCase();
      if (target && target !== "_self") return;

      var hrefAttr = (enlace.getAttribute("href") || "").trim();
      if (!hrefAttr || hrefAttr.charAt(0) === "#" || /^(javascript|mailto|tel|blob|data):/i.test(hrefAttr)) {
        return;
      }

      try {
        var destino = new URL(hrefAttr, window.location.href);
        if (destino.search) return;
        var rutaDestino = normalizarRutaUrl(destino);
        if (rutaDestino === rutaInicioArchivo || rutaDestino === rutaInicioDir) {
          e.preventDefault();
          enviarAlPadre({ tipo: "navegar-inicio" });
        }
      } catch (err) {
        /* URL no válida: dejar comportamiento por defecto */
      }
    });
  }

  // ---------- 6. ATAJOS DE TECLADO EN ESCRITORIO ----------
  function esElementoOculto(el) {
    if (!el) return true;
    if (el.hidden) return true;
    if (typeof el.closest === "function" && el.closest("[hidden]")) return true;
    return false;
  }

  function obtenerInputBusqueda() {
    var candidatos = [
      document.getElementById("buscador"),
      document.getElementById("buscador-simbolos"),
      document.querySelector('input[type="search"]'),
      document.querySelector('input[placeholder*="Buscar"]')
    ];
    for (var i = 0; i < candidatos.length; i++) {
      if (candidatos[i] && !esElementoOculto(candidatos[i])) {
        return candidatos[i];
      }
    }
    return null;
  }

  function registrarAtajos() {
    window.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      var esInput = tag === "input" || tag === "textarea" || (e.target && e.target.isContentEditable);

      if (e.key === "Escape") {
        var buscador = obtenerInputBusqueda();
        if (buscador && document.activeElement === buscador) {
          if (buscador.value) {
            buscador.value = "";
            buscador.dispatchEvent(new Event("input", { bubbles: true }));
          } else {
            buscador.blur();
          }
        }
        return;
      }

      if (esInput) return;

      if (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        var inputBuscador = obtenerInputBusqueda();
        if (inputBuscador) {
          e.preventDefault();
          inputBuscador.focus();
          if (typeof inputBuscador.select === "function") {
            inputBuscador.select();
          }
          reproducirSfx("accion");
        }
        return;
      }

      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        alternarSonido();
        return;
      }

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (window.DUtilsRadio && window.DUtilsRadio.alternar) {
          window.DUtilsRadio.alternar();
        }
        return;
      }
    });
  }

  function inicializarBase() {
    if (!esEmbebido) {
      montarTopbar();
    }
    delegarSonidos();
    registrarAtajos();
    if (esEmbebido) {
      interceptarEnlacesInicio();
    }
    asegurarComponentesBase();
    if (!esEmbebido && window.DUtilsFondo && window.DUtilsFondo.iniciar) {
      window.DUtilsFondo.iniciar();
    }
    if (window.DUtilsFooter && window.DUtilsFooter.montar) {
      window.DUtilsFooter.montar();
    }
    if (esEmbebido) {
      enviarAlPadre({
        tipo: "listo",
        titulo: document.title || "",
        href: window.location.href
      });
    }
  }

  // Inicialización cuando el DOM esté listo
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializarBase);
  } else {
    inicializarBase();
  }
})();
