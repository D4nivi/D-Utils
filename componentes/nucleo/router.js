/* =========================================================
   D-Utils · Enrutador SPA Híbrido y Puente postMessage
   - Enrutado por hash (#/, #/<id>) derivado de DUtilsCatalogo
   - Navegación coordinada con DUtilsFondo.ejecutarTransicion
   - Reemplazo limpio de nodo <iframe> (sin ensuciar historial)
   - Puente bidireccional postMessage (canal "dutils-spa")
   - Compatible con GitHub Pages, servidor local y file://
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsRouter && window.DUtilsRouter._inicializado) return;

  var CANAL_SPA = "dutils-spa";
  var CLAVE_BOB_MODO = "dutils-bob-modo";
  var ID_EN_CONSTRUCCION = "en-construccion";
  var URL_EN_CONSTRUCCION = "en-construccion.html";

  var SFX_PERMITIDOS = {
    hover: true,
    click: true,
    accion: true,
    tecleo: true,
    pop: true,
    burbujaHover: true,
    transicionBurbujas: true
  };

  var iniciado = false;
  var rutasPorId = {};
  var rutasPorUrl = {};
  var listaRutas = [];
  var vistaPortadaEl = null;
  var vistaHerramientaEl = null;
  var iframeActual = null;
  var tituloPortada = "";
  var tituloHijoRecibido = "";
  var tokenNavegacion = 0;
  var rutaActiva = {
    tipo: "inicio",
    id: "",
    titulo: "",
    url: ""
  };

  function leerLS(clave) {
    if (window.DUtilsUtil && window.DUtilsUtil.leerLS) return window.DUtilsUtil.leerLS(clave);
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  }

  function obtenerTargetOrigin() {
    var orig = window.location && window.location.origin;
    if (orig && orig !== "null" && /^https?:\/\//i.test(orig)) {
      return orig;
    }
    return "*";
  }

  function normalizarClaveUrl(urlRelativa) {
    if (!urlRelativa || typeof urlRelativa !== "string") return "";
    try {
      var u = new URL(urlRelativa, window.location.href);
      var ruta = (u.pathname || "")
        .replace(/\/index\.html$/i, "")
        .replace(/\/+$/, "");
      if (u.protocol === "file:") {
        ruta = ruta.toLowerCase();
      }
      return u.protocol + "//" + u.host + ruta;
    } catch (e) {
      return "";
    }
  }

  function resolverUrlIframe(urlRelativa) {
    if (!urlRelativa) return "about:blank";
    var ruta = String(urlRelativa);
    if (window.location && window.location.protocol === "file:" && !/\.html([?#].*)?$/i.test(ruta)) {
      ruta = ruta.replace(/\/?$/, "/index.html");
    }
    return ruta;
  }

  function esRutaArchivoSegura(ruta) {
    if (typeof ruta !== "string" || !ruta) return false;
    if (ruta.indexOf("..") !== -1) return false;
    if (/^[a-z][a-z0-9+.-]*:/i.test(ruta)) return false;
    if (ruta.charAt(0) === "/" || ruta.charAt(0) === "\\") return false;
    return true;
  }

  // ---------- MAPA DE RUTAS DESDE DUtilsCatalogo ----------
  function construirMapaRutas() {
    rutasPorId = {};
    rutasPorUrl = {};
    listaRutas = [];

    var catalogo = Array.isArray(window.DUtilsCatalogo) ? window.DUtilsCatalogo : [];
    var rutaConstruccion = null;

    function asegurarRutaConstruccion() {
      if (rutaConstruccion) return rutaConstruccion;
      rutaConstruccion = {
        id: ID_EN_CONSTRUCCION,
        titulo: "Utilidad en construcción",
        url: URL_EN_CONSTRUCCION
      };
      rutasPorId[ID_EN_CONSTRUCCION] = rutaConstruccion;
      listaRutas.push(rutaConstruccion);
      var claveConst = normalizarClaveUrl(URL_EN_CONSTRUCCION);
      if (claveConst) {
        rutasPorUrl[claveConst] = rutaConstruccion;
      }
      return rutaConstruccion;
    }

    for (var i = 0; i < catalogo.length; i++) {
      var item = catalogo[i];
      if (!item || !item.id || !item.url) continue;

      var urlItem = String(item.url).trim();
      var idItem = String(item.id).trim();
      if (!urlItem || !idItem) continue;

      if (urlItem === URL_EN_CONSTRUCCION || item.estado === "construccion") {
        var rConst = asegurarRutaConstruccion();
        rutasPorId[idItem] = rConst;
        var claveAlias = normalizarClaveUrl(urlItem);
        if (claveAlias && !rutasPorUrl[claveAlias]) {
          rutasPorUrl[claveAlias] = rConst;
        }
        continue;
      }

      var ruta = {
        id: idItem,
        titulo: String(item.titulo || idItem),
        url: urlItem
      };
      rutasPorId[idItem] = ruta;
      listaRutas.push(ruta);

      var claveBase = normalizarClaveUrl(urlItem);
      if (claveBase) {
        rutasPorUrl[claveBase] = ruta;
      }
      var claveResuelta = normalizarClaveUrl(resolverUrlIframe(urlItem));
      if (claveResuelta) {
        rutasPorUrl[claveResuelta] = ruta;
      }
    }
  }

  function resolverRutaDesdeUrl(urlDestino) {
    if (!urlDestino || typeof urlDestino !== "string") return null;
    if (!listaRutas.length) construirMapaRutas();

    var clave = normalizarClaveUrl(urlDestino);
    if (clave && rutasPorUrl[clave]) {
      return rutasPorUrl[clave];
    }
    return null;
  }

  function parsearHash(hashTexto) {
    var limpio = String(hashTexto || "")
      .replace(/^#/, "")
      .replace(/[?#].*$/, "")
      .replace(/^\/+|\/+$/g, "");

    if (!limpio) {
      return {
        tipo: "inicio",
        id: "",
        titulo: tituloPortada,
        url: ""
      };
    }

    var slug = limpio;
    try {
      slug = decodeURIComponent(limpio);
    } catch (e) {
      slug = limpio;
    }

    var ruta = rutasPorId[slug];
    if (ruta) {
      return {
        tipo: "herramienta",
        id: ruta.id,
        titulo: ruta.titulo,
        url: ruta.url
      };
    }

    return {
      tipo: "desconocida",
      id: slug,
      titulo: "",
      url: ""
    };
  }

  function normalizarHashAInicioSinHistorial() {
    try {
      if (window.history && typeof window.history.replaceState === "function") {
        var nuevaUrl = window.location.pathname + window.location.search + "#/";
        window.history.replaceState(null, "", nuevaUrl);
        return;
      }
    } catch (e) {
      /* fallback en entornos donde replaceState falle */
    }
    try {
      window.location.hash = "#/";
    } catch (e2) { /* ignorar */ }
  }

  // ---------- PUENTE POSTMESSAGE (PADRE <-> HIJO) ----------
  function esMensajeDelHijo(evento) {
    if (!evento || !iframeActual || !iframeActual.contentWindow) return false;
    if (evento.source !== iframeActual.contentWindow) return false;
    var datos = evento.data;
    if (!datos || typeof datos !== "object" || datos.canal !== CANAL_SPA) return false;

    var origActual = window.location && window.location.origin;
    if (origActual && origActual !== "null" && /^https?:\/\//i.test(origActual)) {
      return evento.origin === origActual;
    }
    return evento.origin === "null" || evento.origin === "";
  }

  function construirEstadoSincronizacion() {
    var modoBob = "auto";
    if (window.DUtilsTemas && typeof window.DUtilsTemas.modoBobActual === "function") {
      modoBob = window.DUtilsTemas.modoBobActual();
    } else {
      var guardado = leerLS(CLAVE_BOB_MODO);
      if (guardado === "dia" || guardado === "noche") modoBob = guardado;
    }

    var momentoBob = document.documentElement.getAttribute("data-bob-momento") || "dia";
    var sonidoActivo = !!(window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.activo === "function" && window.DUtils.audio.activo());
    var cursorActivo = !(window.DUtils && window.DUtils.cursor && typeof window.DUtils.cursor.activo === "function" && !window.DUtils.cursor.activo());
    var radio = window.DUtilsRadio;
    var radioSonando = !!(radio && typeof radio.estaSonando === "function" && radio.estaSonando());
    var radioVolumen = (radio && typeof radio.obtenerVolumen === "function")
      ? radio.obtenerVolumen()
      : 0.2;
    var radioAleatorio = !!(radio && typeof radio.estaAleatorio === "function" && radio.estaAleatorio());
    var radioRepetir = !!(radio && typeof radio.estaRepetir === "function" && radio.estaRepetir());
    var radioPista = (radio && typeof radio.pistaActual === "function") ? radio.pistaActual() : null;
    var radioPlaylist = (radio && typeof radio.playlist === "function") ? radio.playlist() : [];
    var radioPlaylists = (radio && typeof radio.playlists === "function")
      ? radio.playlists().map(function (pl) {
          return { id: pl.id, nombre: pl.nombre, subtitulo: pl.subtitulo };
        })
      : [];
    var plActiva = (radio && typeof radio.playlistActiva === "function") ? radio.playlistActiva() : null;
    var radioPlaylistActiva = plActiva ? { id: plActiva.id, nombre: plActiva.nombre, subtitulo: plActiva.subtitulo } : null;

    return {
      canal: CANAL_SPA,
      tipo: "sincronizar-estado",
      modoBob: modoBob,
      momentoBob: momentoBob,
      sonidoActivo: sonidoActivo,
      cursorActivo: cursorActivo,
      radioSonando: radioSonando,
      radioVolumen: radioVolumen,
      radioAleatorio: radioAleatorio,
      radioRepetir: radioRepetir,
      radioPista: radioPista,
      radioPlaylist: radioPlaylist,
      radioPlaylists: radioPlaylists,
      radioPlaylistActiva: radioPlaylistActiva
    };
  }

  function sincronizarEstadoHijo() {
    if (rutaActiva.tipo !== "herramienta") return false;
    if (!iframeActual || !iframeActual.contentWindow || typeof iframeActual.contentWindow.postMessage !== "function") {
      return false;
    }
    try {
      iframeActual.contentWindow.postMessage(construirEstadoSincronizacion(), obtenerTargetOrigin());
      return true;
    } catch (e) {
      return false;
    }
  }

  function manejarMensajeHijo(evento) {
    if (!esMensajeDelHijo(evento)) return;
    var msg = evento.data;
    var tipo = msg.tipo;

    if (tipo === "listo") {
      if (typeof msg.titulo === "string" && msg.titulo.trim()) {
        tituloHijoRecibido = msg.titulo.trim();
        if (
          rutaActiva.tipo === "herramienta" &&
          vistaHerramientaEl &&
          !vistaHerramientaEl.hidden &&
          !vistaHerramientaEl.classList.contains("precargando")
        ) {
          document.title = tituloHijoRecibido;
        }
      }
      sincronizarEstadoHijo();
      return;
    }

    if (tipo === "navegar-inicio") {
      irInicio();
      return;
    }

    if (tipo === "sfx") {
      var nombre = msg.nombre;
      if (
        typeof nombre === "string" &&
        SFX_PERMITIDOS[nombre] &&
        window.DUtils &&
        window.DUtils.audio &&
        typeof window.DUtils.audio[nombre] === "function"
      ) {
        window.DUtils.audio[nombre]();
      }
      return;
    }

    if (tipo === "sfx-archivo") {
      if (
        esRutaArchivoSegura(msg.ruta) &&
        window.DUtils &&
        window.DUtils.audio &&
        typeof window.DUtils.audio.reproducirArchivo === "function"
      ) {
        window.DUtils.audio.reproducirArchivo(msg.ruta, msg.volumen);
      }
      return;
    }

    if (tipo === "sonido-alternar") {
      if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.alternar === "function") {
        window.DUtils.audio.alternar();
      }
      return;
    }

    if (tipo === "sonido-fijar") {
      if (window.DUtils && window.DUtils.audio) {
        if (msg.activo && typeof window.DUtils.audio.activar === "function") {
          window.DUtils.audio.activar();
        } else if (!msg.activo && typeof window.DUtils.audio.desactivar === "function") {
          window.DUtils.audio.desactivar();
        }
      }
      return;
    }

    if (tipo === "radio" && window.DUtilsRadio) {
      var accion = msg.accion;
      if (accion === "fijarVolumen") {
        if (typeof msg.valor === "number" && !isNaN(msg.valor) && typeof window.DUtilsRadio.fijarVolumen === "function") {
          window.DUtilsRadio.fijarVolumen(msg.valor);
        }
        return;
      }
      if (accion === "seleccionarPlaylist") {
        if (typeof window.DUtilsRadio.seleccionarPlaylist === "function") {
          window.DUtilsRadio.seleccionarPlaylist(msg.idOIndice, !!msg.autoPlay);
        }
        return;
      }
      var ACCIONES_RADIO_SIMPLE = [
        "reproducir", "pausar", "alternar", "siguiente", "anterior",
        "abrirCola", "cerrarCola", "alternarCola", "alternarAleatorio", "alternarRepetir"
      ];
      if (ACCIONES_RADIO_SIMPLE.indexOf(accion) !== -1 && typeof window.DUtilsRadio[accion] === "function") {
        window.DUtilsRadio[accion]();
      }
    }
  }

  // ---------- GESTIÓN DE PORTADA E IFRAME ----------
  function pausarPortada() {
    if (window.DUtilsPersonaje && typeof window.DUtilsPersonaje.pausar === "function") {
      window.DUtilsPersonaje.pausar();
    }
    if (window.DUtilsBuscador && typeof window.DUtilsBuscador.pausar === "function") {
      window.DUtilsBuscador.pausar();
    }
  }

  function reanudarPortada() {
    if (window.DUtilsBuscador && typeof window.DUtilsBuscador.reanudar === "function") {
      window.DUtilsBuscador.reanudar();
    }
    if (window.DUtilsBuscador && typeof window.DUtilsBuscador.reiniciar === "function") {
      window.DUtilsBuscador.reiniciar();
    }
    if (window.DUtilsPersonaje && typeof window.DUtilsPersonaje.reanudar === "function") {
      window.DUtilsPersonaje.reanudar();
    }
  }

  function crearElementoIframe(url, titulo) {
    var ifr = document.createElement("iframe");
    ifr.id = "shell-iframe";
    ifr.className = "shell-iframe";
    ifr.title = titulo || "Herramienta activa";
    ifr.setAttribute("allow", "clipboard-write; clipboard-read");
    ifr.src = url || "about:blank";
    return ifr;
  }

  function montarNuevoIframe(url, titulo) {
    if (!vistaHerramientaEl) return null;
    var nuevoIframe = crearElementoIframe(url, titulo);
    vistaHerramientaEl.innerHTML = "";
    vistaHerramientaEl.appendChild(nuevoIframe);
    iframeActual = nuevoIframe;
    return nuevoIframe;
  }

  function descargarIframe() {
    if (!vistaHerramientaEl) {
      iframeActual = null;
      return;
    }
    var blanco = crearElementoIframe("about:blank", "Herramienta activa");
    vistaHerramientaEl.innerHTML = "";
    vistaHerramientaEl.appendChild(blanco);
    iframeActual = blanco;
  }

  function esperarCargaIframe(ifr, token, contexto) {
    if (!ifr) return Promise.resolve();
    return new Promise(function (resolve) {
      var terminado = false;

      function concluir() {
        if (terminado) return;
        terminado = true;
        ifr.removeEventListener("load", onLoad);
        ifr.removeEventListener("error", onError);
        resolve();
      }

      function onLoad() {
        if (token === tokenNavegacion && ifr === iframeActual) {
          sincronizarEstadoHijo();
        }
        concluir();
      }

      function onError() {
        concluir();
      }

      ifr.addEventListener("load", onLoad);
      ifr.addEventListener("error", onError);

      if (contexto && typeof contexto.alCancelar === "function") {
        contexto.alCancelar(concluir);
      }
      if (contexto && typeof contexto.cancelada === "function" && contexto.cancelada()) {
        concluir();
      }
    });
  }

  function enfocarIframeSeguro() {
    if (rutaActiva.tipo !== "herramienta" || !iframeActual) return;
    var activo = document.activeElement;
    if (activo && typeof activo.closest === "function" && activo.closest(".topbar")) {
      return;
    }
    try {
      iframeActual.focus();
    } catch (e) { /* ignorar si el navegador impide foco */ }
  }

  function limpiarAtributoArranque() {
    document.documentElement.removeAttribute("data-shell-arranque");
  }

  // ---------- TRANSICIONES DE NAVEGACIÓN ----------
  function ejecutarConMotorTransicion(opciones) {
    if (window.DUtilsFondo && typeof window.DUtilsFondo.ejecutarTransicion === "function") {
      return window.DUtilsFondo.ejecutarTransicion(opciones);
    }
    var ctxFallback = {
      cancelada: function () { return false; },
      alCancelar: function () {}
    };
    var p1 = (typeof opciones.alIniciar === "function") ? opciones.alIniciar(ctxFallback) : null;
    var p2 = (typeof opciones.alCubrir === "function") ? opciones.alCubrir(ctxFallback) : null;
    return Promise.all([Promise.resolve(p1), Promise.resolve(p2)]).then(function () {
      return { completada: true, cancelada: false, porTimeout: false, reducida: true };
    });
  }

  function transicionarAHerramienta(destino, esArranqueDirecto) {
    var desdeInicio = rutaActiva.tipo !== "herramienta";
    var urlIframe = resolverUrlIframe(destino.url);
    var tituloFallback = destino.titulo ? (destino.titulo + " · D-Utils") : tituloPortada;

    tokenNavegacion += 1;
    var token = tokenNavegacion;
    tituloHijoRecibido = "";
    rutaActiva = {
      tipo: "herramienta",
      id: destino.id,
      titulo: destino.titulo,
      url: destino.url
    };

    if (esArranqueDirecto) {
      pausarPortada();
      if (vistaPortadaEl) vistaPortadaEl.hidden = true;
      document.body.classList.add("shell-modo-herramienta");
      if (vistaHerramientaEl) {
        vistaHerramientaEl.classList.remove("precargando");
        vistaHerramientaEl.hidden = false;
      }
      limpiarAtributoArranque();
      document.title = tituloFallback;

      ejecutarConMotorTransicion({
        tipo: "burbujas",
        alIniciar: function (ctx) {
          var ifr = montarNuevoIframe(urlIframe, destino.titulo);
          return esperarCargaIframe(ifr, token, ctx);
        },
        alCubrir: function (ctx) {
          if (ctx.cancelada() || token !== tokenNavegacion) return;
          document.title = tituloHijoRecibido || tituloFallback;
          sincronizarEstadoHijo();
        }
      }).then(function (res) {
        if (res && !res.cancelada && token === tokenNavegacion) {
          enfocarIframeSeguro();
        }
      });
      return;
    }

    if (desdeInicio) {
      ejecutarConMotorTransicion({
        tipo: "burbujas",
        alIniciar: function (ctx) {
          if (vistaHerramientaEl) {
            vistaHerramientaEl.classList.add("precargando");
            vistaHerramientaEl.hidden = false;
          }
          var ifr = montarNuevoIframe(urlIframe, destino.titulo);
          ctx.alCancelar(function () {
            if (vistaHerramientaEl) {
              vistaHerramientaEl.classList.remove("precargando");
            }
          });
          return esperarCargaIframe(ifr, token, ctx);
        },
        alCubrir: function (ctx) {
          if (ctx.cancelada() || token !== tokenNavegacion) return;
          pausarPortada();
          if (vistaPortadaEl) vistaPortadaEl.hidden = true;
          document.body.classList.add("shell-modo-herramienta");
          if (vistaHerramientaEl) {
            vistaHerramientaEl.classList.remove("precargando");
            vistaHerramientaEl.hidden = false;
          }
          limpiarAtributoArranque();
          document.title = tituloHijoRecibido || tituloFallback;
          sincronizarEstadoHijo();
        }
      }).then(function (res) {
        if (res && !res.cancelada && token === tokenNavegacion) {
          enfocarIframeSeguro();
        }
      });
      return;
    }

    // Herramienta A -> Herramienta B (reemplazar iframe en el punto ciego)
    ejecutarConMotorTransicion({
      tipo: "burbujas",
      alCubrir: function (ctx) {
        if (ctx.cancelada() || token !== tokenNavegacion) return null;
        var ifr = montarNuevoIframe(urlIframe, destino.titulo);
        document.title = tituloHijoRecibido || tituloFallback;
        return esperarCargaIframe(ifr, token, ctx);
      }
    }).then(function (res) {
      if (res && !res.cancelada && token === tokenNavegacion) {
        document.title = tituloHijoRecibido || tituloFallback;
        sincronizarEstadoHijo();
        enfocarIframeSeguro();
      }
    });
  }

  function transicionarAInicio() {
    var estabaEnHerramienta = rutaActiva.tipo === "herramienta";

    tokenNavegacion += 1;
    var token = tokenNavegacion;
    tituloHijoRecibido = "";
    rutaActiva = {
      tipo: "inicio",
      id: "",
      titulo: tituloPortada,
      url: ""
    };

    if (!estabaEnHerramienta) {
      limpiarAtributoArranque();
      if (vistaHerramientaEl) {
        vistaHerramientaEl.classList.remove("precargando");
        vistaHerramientaEl.hidden = true;
      }
      document.body.classList.remove("shell-modo-herramienta");
      if (vistaPortadaEl) vistaPortadaEl.hidden = false;
      document.title = tituloPortada;
      reanudarPortada();
      return;
    }

    ejecutarConMotorTransicion({
      tipo: "burbujas",
      alCubrir: function (ctx) {
        if (ctx.cancelada() || token !== tokenNavegacion) return;
        descargarIframe();
        if (vistaHerramientaEl) {
          vistaHerramientaEl.classList.remove("precargando");
          vistaHerramientaEl.hidden = true;
        }
        document.body.classList.remove("shell-modo-herramienta");
        if (vistaPortadaEl) vistaPortadaEl.hidden = false;
        limpiarAtributoArranque();
        document.title = tituloPortada;
        reanudarPortada();
      }
    });
  }

  function aplicarRutaDesdeHash(esArranque) {
    var destino = parsearHash(window.location.hash);

    if (destino.tipo === "desconocida") {
      limpiarAtributoArranque();
      normalizarHashAInicioSinHistorial();
      if (esArranque) {
        if (vistaHerramientaEl) vistaHerramientaEl.hidden = true;
        if (vistaPortadaEl) vistaPortadaEl.hidden = false;
        document.body.classList.remove("shell-modo-herramienta");
        if (window.DUtilsFondo && typeof window.DUtilsFondo.reproducirTransicionBurbujas === "function") {
          window.DUtilsFondo.reproducirTransicionBurbujas(false);
        }
      } else {
        transicionarAInicio();
      }
      return;
    }

    if (destino.tipo === "herramienta") {
      if (!esArranque && rutaActiva.tipo === "herramienta" && rutaActiva.id === destino.id) {
        return;
      }
      transicionarAHerramienta(destino, !!esArranque);
      return;
    }

    if (esArranque) {
      limpiarAtributoArranque();
      if (vistaHerramientaEl) vistaHerramientaEl.hidden = true;
      if (vistaPortadaEl) vistaPortadaEl.hidden = false;
      document.body.classList.remove("shell-modo-herramienta");
      return;
    }

    if (rutaActiva.tipo === "inicio") {
      return;
    }
    transicionarAInicio();
  }

  // ---------- API PÚBLICA DE NAVEGACIÓN ----------
  function puedeNavegar(urlDestino) {
    return !!resolverRutaDesdeUrl(urlDestino);
  }

  function navegar(id) {
    if (!iniciado) iniciar();
    if (!id) {
      return irInicio();
    }
    var ruta = rutasPorId[id];
    if (!ruta) return false;

    var hashObjetivo = "#/" + ruta.id;
    if (window.location.hash === hashObjetivo) {
      if (rutaActiva.tipo !== "herramienta" || rutaActiva.id !== ruta.id) {
        transicionarAHerramienta(ruta, false);
        return true;
      }
      return false;
    }

    window.location.hash = hashObjetivo;
    return true;
  }

  function navegarDesdeUrl(urlDestino) {
    var ruta = resolverRutaDesdeUrl(urlDestino);
    if (!ruta) return false;
    return navegar(ruta.id);
  }

  function irInicio() {
    if (!iniciado) iniciar();
    var hashActual = window.location.hash || "";
    if (hashActual === "" || hashActual === "#" || hashActual === "#/") {
      if (rutaActiva.tipo !== "inicio") {
        transicionarAInicio();
        return true;
      }
      return false;
    }
    window.location.hash = "#/";
    return true;
  }

  // ---------- INTERCEPTACIÓN DE .topbar-brand ----------
  function interceptarMarcaTopbar() {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        return;
      }
      var marca = e.target && e.target.closest ? e.target.closest(".topbar-brand") : null;
      if (!marca) return;

      e.preventDefault();
      if (rutaActiva.tipo === "herramienta") {
        irInicio();
      }
    });
  }

  // ---------- INICIALIZACIÓN ----------
  function iniciar() {
    if (iniciado) return;
    if (window.DUtils && window.DUtils.embebido) return;

    vistaPortadaEl = document.getElementById("vista-portada");
    vistaHerramientaEl = document.getElementById("vista-herramienta");
    if (!vistaPortadaEl || !vistaHerramientaEl) return;

    iniciado = true;
    iframeActual = document.getElementById("shell-iframe");
    tituloPortada = document.title || "D-Utils · Utilidades de navegador";
    rutaActiva.titulo = tituloPortada;

    construirMapaRutas();
    interceptarMarcaTopbar();

    window.addEventListener("hashchange", function () {
      aplicarRutaDesdeHash(false);
    });
    window.addEventListener("message", manejarMensajeHijo);
    window.addEventListener("dutils:bob-momento-cambiado", sincronizarEstadoHijo);
    window.addEventListener("dutils:sonido-cambiado", sincronizarEstadoHijo);
    window.addEventListener("dutils:cursor-cambiado", sincronizarEstadoHijo);
    window.addEventListener("dutils:radio-cambiada", sincronizarEstadoHijo);

    aplicarRutaDesdeHash(true);
  }

  window.DUtilsRouter = {
    _inicializado: true,
    iniciar: iniciar,
    puedeNavegar: puedeNavegar,
    navegar: navegar,
    navegarDesdeUrl: navegarDesdeUrl,
    irInicio: irInicio,
    sincronizarEstado: sincronizarEstadoHijo,
    rutaActual: function () {
      return {
        tipo: rutaActiva.tipo,
        id: rutaActiva.id,
        titulo: rutaActiva.titulo,
        url: rutaActiva.url
      };
    },
    rutas: function () {
      return listaRutas.slice();
    }
  };
})();
