/* =========================================================
   D-Utils · YouTube Downloader · Controlador principal
   Orquesta entrada múltiple de vídeos, playlists con rango
   (máx. 25 MP4 / 50 MP3), selección por vídeo y ZIP local.
   ========================================================= */
(function (global) {
  "use strict";

  var LIMITE_LOTE_MP4 = 25;
  var LIMITE_LOTE_MP3 = 50;

  var estado = {
    modo: "videos", // "videos" | "playlist"
    procesando: false,
    colaEnlaces: [], // [{ videoId, urlCanon, urlOriginal }]
    videoUnico: null, // objeto normalizado de yt-api
    formatoUnico: "mp4",
    calidadUnica: "",
    senalUnico: null,

    // Estado unificado para 2+ vídeos individuales o 1 playlist
    lote: null, // { tipo: "playlist"|"lote", titulo, canal, totalEstimado, playlistRaw, items: [...] }
    formatoLote: "mp4",
    calidadLote: "original",
    rangoDesde: 1,
    rangoHasta: LIMITE_LOTE_MP4,
    senalZip: null,
    descargandoZip: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function obtenerIcono(id) {
    if (!global.DUtilsIconos) return "";
    return global.DUtilsIconos[id] || "";
  }

  function reproducirSonido(tipo) {
    if (global.DUtils && global.DUtils.audio && typeof global.DUtils.audio[tipo] === "function") {
      try { global.DUtils.audio[tipo](); } catch (e) {}
    }
  }

  function notificar(mensaje, tipo) {
    var tipoFinal = tipo || "info";
    var idCont = "dutils-toast-container";
    var cont = $(idCont);
    if (!cont) {
      cont = document.createElement("div");
      cont.id = idCont;
      cont.className = "dutils-toast-container";
      document.body.appendChild(cont);
    }
    var toast = document.createElement("div");
    toast.className = "hud-toast toast-" + tipoFinal;
    toast.setAttribute("role", "alert");
    toast.textContent = mensaje;
    cont.appendChild(toast);
    setTimeout(function () {
      toast.classList.add("toast-salida");
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 280);
    }, 3400);
  }

  function mostrarError(msg) {
    var caja = $("aviso-error");
    var txt = $("aviso-error-texto");
    if (!caja || !txt) return;
    if (!msg) {
      caja.classList.add("oculto");
      txt.textContent = "";
      return;
    }
    txt.textContent = msg;
    caja.classList.remove("oculto");
    reproducirSonido("error");
  }

  function alternarCarga(visible, titulo, subtexto) {
    estado.procesando = !!visible;
    var el = $("estado-carga");
    if (el) el.classList.toggle("oculto", !visible);
    if (titulo && $("carga-titulo")) $("carga-titulo").textContent = titulo;
    if (subtexto && $("carga-subtexto")) $("carga-subtexto").textContent = subtexto;

    var btnV = $("btn-analizar-videos");
    var btnP = $("btn-cargar-playlist");
    if (btnV) btnV.disabled = !!visible;
    if (btnP) btnP.disabled = !!visible;
  }

  function actualizarBadgeProveedor() {
    var badge = $("badge-proveedor-activo");
    if (!badge || !global.DUtilsYtApi) return;
    var activo = global.DUtilsYtApi.obtenerProveedorActivo();
    badge.textContent = "MOTOR: " + (activo.nombre || "AUTOMÁTICO").toUpperCase();
  }

  function obtenerLimiteActivo() {
    return estado.formatoLote === "mp3" ? LIMITE_LOTE_MP3 : LIMITE_LOTE_MP4;
  }

  function nombreUnidadesLimite(formato) {
    return formato === "mp3" ? "canciones" : "vídeos";
  }

  // ---------- Iconos y configuración inicial ----------

  function inicializarIconos() {
    var mapa = {
      "ico-tab-videos": "video",
      "ico-tab-playlist": "playlist",
      "ico-input-video": "red-youtube",
      "ico-input-playlist": "playlist",
      "ico-pegar-videos": "pegar",
      "ico-pegar-playlist": "pegar",
      "ico-anadir-cola": "mas",
      "ico-analizar-videos": "escanear",
      "ico-cargar-playlist": "escanear",
      "ico-vaciar-cola": "borrar",
      "ico-ajustes-servidor": "ajustes",
      "ico-unico-copiar": "copiar",
      "ico-unico-limpiar": "reiniciar",
      "ico-unico-mp4": "video",
      "ico-unico-mp3": "musica",
      "ico-unico-descargar": "descarga",
      "ico-lote-limpiar": "borrar",
      "ico-lote-mp4": "video",
      "ico-lote-mp3": "musica",
      "ico-lote-zip": "zip"
    };
    Object.keys(mapa).forEach(function (idSlot) {
      var el = $(idSlot);
      if (el) el.innerHTML = obtenerIcono(mapa[idSlot]);
    });

    var btnLimpiarPl = $("btn-limpiar-playlist");
    if (btnLimpiarPl) btnLimpiarPl.innerHTML = obtenerIcono("cerrar") || "✕";
  }

  function inicializarConfigServidor() {
    if (!global.DUtilsYtApi) return;
    var cfg = global.DUtilsYtApi.leerConfigServidor();
    var sel = $("select-modo-servidor");
    var inp = $("input-url-servidor");
    if (sel) sel.value = cfg.modo;
    if (inp) {
      inp.value = cfg.url;
      inp.disabled = cfg.modo === "auto";
    }
    actualizarBadgeProveedor();
  }

  // ---------- Cambio de modo (Vídeos vs Playlist) ----------

  function cambiarModo(nuevoModo) {
    if (nuevoModo !== "videos" && nuevoModo !== "playlist") return;
    estado.modo = nuevoModo;

    var tabs = document.querySelectorAll("#selector-modo .btn-segmento");
    for (var i = 0; i < tabs.length; i++) {
      var coincide = tabs[i].getAttribute("data-modo") === nuevoModo;
      tabs[i].classList.toggle("activo", coincide);
      tabs[i].setAttribute("aria-selected", coincide ? "true" : "false");
    }

    $("bloque-entrada-videos").classList.toggle("oculto", nuevoModo !== "videos");
    $("bloque-entrada-playlist").classList.toggle("oculto", nuevoModo !== "playlist");
    mostrarError("");
  }

  // ---------- Gestión de cola de enlaces de vídeo ----------

  function renderizarColaEnlaces() {
    var caja = $("caja-cola-enlaces");
    var lista = $("lista-chips-enlaces");
    var contador = $("contador-cola-enlaces");
    if (!caja || !lista || !contador) return;

    if (!estado.colaEnlaces.length) {
      caja.classList.add("oculto");
      lista.innerHTML = "";
      return;
    }

    caja.classList.remove("oculto");
    contador.textContent = estado.colaEnlaces.length + (estado.colaEnlaces.length === 1 ? " vídeo adjuntado" : " vídeos adjuntados");
    lista.innerHTML = "";

    estado.colaEnlaces.forEach(function (item, idx) {
      var li = document.createElement("li");
      li.className = "yt-chip-enlace";

      var span = document.createElement("span");
      span.className = "yt-chip-enlace-id";
      span.textContent = (idx + 1) + ". youtu.be/" + item.videoId;
      span.title = item.urlCanon;

      var btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "btn-tactico yt-chip-quitar";
      btnQuitar.title = "Quitar vídeo de la cola";
      btnQuitar.setAttribute("aria-label", "Quitar " + item.videoId);
      btnQuitar.innerHTML = obtenerIcono("cerrar") || "✕";
      btnQuitar.addEventListener("click", function () {
        estado.colaEnlaces.splice(idx, 1);
        renderizarColaEnlaces();
      });

      li.appendChild(span);
      li.appendChild(btnQuitar);
      lista.appendChild(li);
    });
  }

  /**
   * Absorbe los enlaces escritos en el textarea hacia la cola de vídeos.
   * Si detecta una playlist, cambia automáticamente al modo Playlist.
   */
  function incorporarTextoVideos(textoCrudo, silenciarVacio) {
    var texto = String(textoCrudo || "").trim();
    if (!texto) {
      if (!silenciarVacio && !estado.colaEnlaces.length) {
        mostrarError("Pega al menos un enlace válido de YouTube.");
      }
      return { accion: "vacio" };
    }

    var lote = global.DUtilsYtUrls.extraerLoteDesdeTexto(texto);

    // Si el usuario pegó una playlist en modo vídeos
    if (lote.playlists.length > 0 && lote.videos.length === 0 && !estado.colaEnlaces.length) {
      if (lote.playlists.length > 1) {
        mostrarError("Solo se permite cargar una playlist a la vez. Pega un único enlace de playlist.");
        return { accion: "error" };
      }
      cambiarModo("playlist");
      $("input-url-playlist").value = lote.playlists[0].urlCanon;
      actualizarBotonLimpiarPlaylist();
      $("input-urls-videos").value = "";
      notificar("Enlace de playlist detectado: cambiado al modo Playlist.", "info");
      return { accion: "playlist", playlist: lote.playlists[0] };
    }

    if (lote.playlists.length > 0 && (lote.videos.length > 0 || estado.colaEnlaces.length > 0)) {
      mostrarError("No mezcles enlaces de playlist con vídeos individuales. Usa la pestaña «Playlist» para listas completas.");
      return { accion: "error" };
    }

    if (!lote.videos.length) {
      mostrarError("No se reconoció ningún enlace válido de vídeo de YouTube.");
      return { accion: "error" };
    }

    var existentes = Object.create(null);
    estado.colaEnlaces.forEach(function (v) { existentes[v.videoId] = true; });

    var anadidos = 0;
    var dup = lote.duplicados;
    lote.videos.forEach(function (v) {
      if (existentes[v.videoId]) {
        dup++;
        return;
      }
      existentes[v.videoId] = true;
      estado.colaEnlaces.push(v);
      anadidos++;
    });

    $("input-urls-videos").value = "";
    renderizarColaEnlaces();
    mostrarError("");

    if (lote.invalidos.length > 0) {
      notificar("Se añadieron " + anadidos + " vídeos y se ignoraron " + lote.invalidos.length + " fragmentos no válidos.", "warn");
    } else if (dup > 0 && anadidos === 0) {
      notificar("Esos enlaces ya estaban en la lista.", "info");
    } else if (anadidos > 0) {
      notificar("Añadidos " + anadidos + (anadidos === 1 ? " vídeo" : " vídeos") + " a la cola.", "ok");
    }

    return { accion: "videos", anadidos: anadidos };
  }

  // ---------- Análisis de 1 o varios vídeos ----------

  async function analizarVideos() {
    if (estado.procesando) return;
    mostrarError("");

    var textoInput = $("input-urls-videos").value.trim();
    if (textoInput) {
      var resInc = incorporarTextoVideos(textoInput, true);
      if (resInc.accion === "error") return;
      if (resInc.accion === "playlist") {
        cargarPlaylist();
        return;
      }
    }

    if (!estado.colaEnlaces.length) {
      mostrarError("Introduce o adjunta al menos un enlace de vídeo de YouTube.");
      $("input-urls-videos").focus();
      return;
    }

    if (estado.colaEnlaces.length > LIMITE_LOTE_MP3) {
      mostrarError("Puedes analizar hasta " + LIMITE_LOTE_MP3 + " vídeos individuales a la vez (máx. " + LIMITE_LOTE_MP4 + " en MP4 o " + LIMITE_LOTE_MP3 + " en MP3).");
      return;
    }

    ocultarVistasResultado();

    // Caso A: 1 solo vídeo -> Vista individual rica
    if (estado.colaEnlaces.length === 1) {
      var unico = estado.colaEnlaces[0];
      alternarCarga(true, "ANALIZANDO VÍDEO...", "Extrayendo metadatos y calidades de " + unico.videoId);
      try {
        var info = await global.DUtilsYtApi.obtenerInfoVideo(unico.videoId);
        alternarCarga(false);
        actualizarBadgeProveedor();
        mostrarVistaVideoUnico(info);
        reproducirSonido("exito");
      } catch (err) {
        alternarCarga(false);
        mostrarError((err && err.message) ? err.message : "No se pudo analizar el vídeo.");
      }
      return;
    }

    // Caso B: 2 o más vídeos individuales -> Vista unificada tipo playlist
    var total = estado.colaEnlaces.length;
    alternarCarga(true, "ANALIZANDO LOTE DE VÍDEOS...", "Procesando 1 de " + total + " enlaces");

    var itemsLote = [];
    var fallidos = 0;

    for (var i = 0; i < total; i++) {
      var enlace = estado.colaEnlaces[i];
      alternarCarga(true, "ANALIZANDO LOTE (" + (i + 1) + "/" + total + ")...", "Consultando youtu.be/" + enlace.videoId);
      try {
        var infoVid = await global.DUtilsYtApi.obtenerInfoVideo(enlace.videoId);
        itemsLote.push(crearItemLoteDesdeVideo(infoVid, i + 1));
      } catch (errItem) {
        fallidos++;
        itemsLote.push({
          indice: i + 1,
          id: enlace.videoId,
          titulo: "Vídeo no disponible (" + enlace.videoId + ")",
          canal: "YouTube",
          duracion: 0,
          miniatura: global.DUtilsYtUrls.miniaturaPorId(enlace.videoId, "mqdefault"),
          seleccionado: false,
          infoCompleta: null,
          formatoCustom: null,
          calidadCustom: null,
          estado: "error",
          estadoTexto: (errItem && errItem.message) ? errItem.message : "Error al analizar"
        });
      }
    }

    alternarCarga(false);
    actualizarBadgeProveedor();

    if (fallidos === total) {
      mostrarError("No se pudo extraer ninguno de los vídeos adjuntados. Reintenta o configura un servidor propio.");
      return;
    }

    inicializarVistaLote({
      tipo: "lote",
      titulo: "Lote de " + total + " vídeos de YouTube",
      canal: "Vídeos individuales adjuntados · descarga individual o empaquetado en ZIP",
      totalEstimado: total,
      playlistRaw: null,
      items: itemsLote
    });

    if (fallidos > 0) {
      notificar("Lote cargado con " + fallidos + " vídeo(s) con error.", "warn");
    } else {
      notificar("¡" + total + " vídeos listos para elegir calidad o descargar en ZIP!", "ok");
      reproducirSonido("exito");
    }
  }

  function crearItemLoteDesdeVideo(info, indice) {
    return {
      indice: indice,
      id: info.id,
      titulo: info.titulo,
      canal: info.canal,
      duracion: info.duracion || 0,
      miniatura: info.miniatura,
      seleccionado: true,
      infoCompleta: info,
      formatoCustom: null, // null = hereda global
      calidadCustom: null, // null = hereda global
      estado: "listo",
      estadoTexto: ""
    };
  }

  // ---------- Carga de Playlist (1 a la vez) ----------

  async function cargarPlaylist() {
    if (estado.procesando) return;
    mostrarError("");

    var texto = $("input-url-playlist").value.trim();
    if (!texto) {
      mostrarError("Pega el enlace de una playlist de YouTube.");
      $("input-url-playlist").focus();
      return;
    }

    var lote = global.DUtilsYtUrls.extraerLoteDesdeTexto(texto);
    if (lote.playlists.length > 1) {
      mostrarError("Solo se permite descargar una playlist a la vez. Deja únicamente un enlace de playlist.");
      return;
    }

    // Soportar URL tipo watch?v=XXX&list=PLYYY si contiene playlistId
    var playlistId = null;
    if (lote.playlists.length === 1) {
      playlistId = lote.playlists[0].playlistId;
      if (lote.playlists[0].esMixAutomatico) {
        mostrarError("Los Mix automáticos de YouTube (list=RD...) son personalizados y no pueden descargarse como playlist pública.");
        return;
      }
    } else if (lote.videos.length === 1 && lote.videos[0].playlistId) {
      playlistId = lote.videos[0].playlistId;
    } else if (lote.videos.length >= 1) {
      // El usuario pegó vídeo(s) normal(es) en modo playlist
      cambiarModo("videos");
      $("input-urls-videos").value = texto;
      notificar("Enlace de vídeo detectado: cambiado al modo Vídeos.", "info");
      analizarVideos();
      return;
    } else {
      mostrarError("El enlace no parece una playlist válida de YouTube (debe incluir ?list=...).");
      return;
    }

    ocultarVistasResultado();
    alternarCarga(true, "CARGANDO PLAYLIST...", "Obteniendo índice de vídeos de la lista " + playlistId);

    try {
      var pl = await global.DUtilsYtApi.obtenerPlaylist(playlistId);
      alternarCarga(false);
      actualizarBadgeProveedor();

      if (!pl.items.length) {
        mostrarError("La playlist está vacía o es privada.");
        return;
      }

      var items = pl.items.map(function (it) {
        return {
          indice: it.indice,
          id: it.id,
          titulo: it.titulo,
          canal: it.canal,
          duracion: it.duracion || 0,
          miniatura: it.miniatura,
          seleccionado: false,
          infoCompleta: null,
          formatoCustom: null,
          calidadCustom: null,
          estado: "pendiente",
          estadoTexto: ""
        };
      });

      inicializarVistaLote({
        tipo: "playlist",
        titulo: pl.titulo,
        canal: "Playlist de " + pl.canal + " · Calidad por defecto: Original",
        totalEstimado: pl.totalEstimado,
        playlistRaw: pl,
        items: items
      });

      notificar("Playlist cargada (" + pl.totalEstimado + " vídeos detectados).", "ok");
      reproducirSonido("exito");
    } catch (err) {
      alternarCarga(false);
      mostrarError((err && err.message) ? err.message : "No se pudo cargar la playlist.");
    }
  }

  function ocultarVistasResultado() {
    $("vista-video-unico").classList.add("oculto");
    $("vista-lote").classList.add("oculto");
  }

  // ---------- VISTA 1: Vídeo individual ----------

  function mostrarVistaVideoUnico(info) {
    estado.videoUnico = info;
    estado.formatoUnico = "mp4";

    $("vista-lote").classList.add("oculto");
    $("vista-video-unico").classList.remove("oculto");

    $("unico-miniatura").src = info.miniatura;
    $("unico-miniatura").alt = info.titulo;
    $("unico-titulo").textContent = info.titulo;
    $("unico-canal").textContent = info.canal;
    $("unico-badge-proveedor").textContent = (info.proveedor || "YOUTUBE").toUpperCase();

    var durTxt = global.DUtilsYtMedia.formatearDuracion(info.duracion);
    var durEl = $("unico-duracion");
    if (durTxt) {
      durEl.textContent = durTxt;
      durEl.classList.remove("oculto");
    } else {
      durEl.classList.add("oculto");
    }

    $("unico-progreso-caja").classList.add("oculto");
    $("btn-unico-cancelar").classList.add("oculto");
    $("btn-unico-descargar").disabled = false;

    actualizarFormatoUnico("mp4");
    $("vista-video-unico").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function actualizarFormatoUnico(formato) {
    estado.formatoUnico = formato === "mp3" ? "mp3" : "mp4";
    var botones = document.querySelectorAll("[data-formato-unico]");
    for (var i = 0; i < botones.length; i++) {
      var activo = botones[i].getAttribute("data-formato-unico") === estado.formatoUnico;
      botones[i].classList.toggle("activo", activo);
      botones[i].setAttribute("aria-checked", activo ? "true" : "false");
    }

    var sel = $("unico-select-calidad");
    var nota = $("unico-nota-calidad");
    sel.innerHTML = "";
    nota.classList.add("oculto");
    nota.textContent = "";

    var info = estado.videoUnico;
    if (!info) return;

    if (estado.formatoUnico === "mp3") {
      var optsAudio = global.DUtilsYtMedia.obtenerOpcionesMp3Video(info);
      optsAudio.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o.valor;
        op.textContent = o.etiqueta;
        sel.appendChild(op);
      });
      estado.calidadUnica = sel.value;
      nota.textContent = "«Original» guarda la pista nativa sin recodificar; las opciones 320–64 kbps generan un archivo .mp3 real.";
      nota.classList.remove("oculto");
    } else {
      var optsMp4 = global.DUtilsYtMedia.obtenerOpcionesMp4Video(info);
      if (!optsMp4.length) {
        var opSin = document.createElement("option");
        opSin.value = "";
        opSin.textContent = "Sin flujos MP4 disponibles para este vídeo";
        sel.appendChild(opSin);
        estado.calidadUnica = "";
        $("btn-unico-descargar").disabled = true;
        return;
      }
      $("btn-unico-descargar").disabled = false;
      // Seleccionar por defecto la máxima calidad que incluya audio
      var defectoValor = (optsMp4.find(function (x) { return x.tieneAudio; }) || optsMp4[0]).valor;
      optsMp4.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o.valor;
        op.textContent = o.etiqueta;
        if (o.valor === defectoValor) op.selected = true;
        sel.appendChild(op);
      });
      estado.calidadUnica = sel.value;
      actualizarNotaCalidadUnica();
    }
  }

  function actualizarNotaCalidadUnica() {
    var nota = $("unico-nota-calidad");
    if (!estado.videoUnico || estado.formatoUnico !== "mp4") return;
    var opts = global.DUtilsYtMedia.obtenerOpcionesMp4Video(estado.videoUnico);
    var actual = opts.find(function (o) { return o.valor === estado.calidadUnica; });
    if (actual && !actual.tieneAudio) {
      nota.textContent = "Nota: esta resolución alta proviene de una pista adaptativa sin audio en instancias públicas. Elige una calidad con audio o conecta un servidor propio (Cobalt / yt-dlp) para 1080p+ unido.";
      nota.classList.remove("oculto");
    } else {
      nota.classList.add("oculto");
    }
  }

  async function descargarVideoUnico() {
    if (!estado.videoUnico || estado.senalUnico) return;
    mostrarError("");

    var senal = { cancelado: false };
    estado.senalUnico = senal;

    var btnDesc = $("btn-unico-descargar");
    var txtBtn = $("txt-btn-unico-descargar");
    var btnCancel = $("btn-unico-cancelar");
    var cajaProg = $("unico-progreso-caja");
    var txtProg = $("unico-progreso-texto");
    var pctProg = $("unico-progreso-pct");
    var relleno = $("unico-progreso-relleno");

    btnDesc.disabled = true;
    txtBtn.textContent = "Procesando...";
    btnCancel.classList.remove("oculto");
    cajaProg.classList.remove("oculto");
    relleno.style.width = "0%";
    pctProg.textContent = "0%";

    try {
      var res = await global.DUtilsYtMedia.obtenerArchivoParaVideo(
        estado.videoUnico,
        estado.formatoUnico,
        estado.calidadUnica,
        {
          permitirFallbackDirecto: true,
          senal: senal,
          onProgreso: function (f, fase) {
            var pct = Math.min(100, Math.max(0, Math.round((f || 0) * 100)));
            relleno.style.width = pct + "%";
            pctProg.textContent = pct + "%";
            if (fase) txtProg.textContent = fase;
          }
        }
      );

      if (res.fallbackDirecto && res.urlDirecta) {
        global.DUtilsYtMedia.abrirDescargaDirecta(res.urlDirecta, res.nombre);
        notificar("Descarga abierta directamente desde el servidor de medios.", "info");
      } else if (res.blob) {
        global.DUtilsYtMedia.descargarBlob(res.blob, res.nombre);
        notificar("Descarga completada: " + res.nombre, "ok");
        reproducirSonido("exito");
      }
    } catch (err) {
      if (err && err.esCancelacion) {
        notificar("Descarga cancelada.", "info");
      } else {
        mostrarError((err && err.message) ? err.message : "Error durante la descarga.");
      }
    } finally {
      estado.senalUnico = null;
      btnDesc.disabled = false;
      txtBtn.textContent = "Descargar archivo";
      btnCancel.classList.add("oculto");
      cajaProg.classList.add("oculto");
    }
  }

  // ---------- VISTA 2: Lote de vídeos / Playlist ----------

  function inicializarVistaLote(datosLote) {
    estado.lote = datosLote;
    estado.formatoLote = "mp4";
    estado.calidadLote = "original";

    $("vista-video-unico").classList.add("oculto");
    $("vista-lote").classList.remove("oculto");

    $("lote-badge-tipo").textContent = datosLote.tipo === "playlist" ? "PLAYLIST" : "LOTE MÚLTIPLE";
    $("lote-titulo").textContent = datosLote.titulo;
    $("lote-subtitulo").textContent = datosLote.canal;

    // Seleccionar rango inicial seguro (1..min(total, 25))
    var limite = obtenerLimiteActivo();
    estado.rangoDesde = 1;
    estado.rangoHasta = Math.min(datosLote.items.length, limite);

    aplicarSeleccionPorRango(estado.rangoDesde, estado.rangoHasta, false);
    actualizarControlesFormatoLote("mp4", false);
    renderizarListaLote();
    actualizarResumenLote();

    $("vista-lote").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function actualizarControlesFormatoLote(formato, ajustarSeleccion) {
    estado.formatoLote = formato === "mp3" ? "mp3" : "mp4";
    estado.calidadLote = "original";

    var botones = document.querySelectorAll("[data-formato-lote]");
    for (var i = 0; i < botones.length; i++) {
      var activo = botones[i].getAttribute("data-formato-lote") === estado.formatoLote;
      botones[i].classList.toggle("activo", activo);
      botones[i].setAttribute("aria-checked", activo ? "true" : "false");
    }

    // Rellenar calidades globales (Original siempre por defecto)
    var sel = $("lote-select-calidad");
    sel.innerHTML = "";
    var listaOpts = estado.formatoLote === "mp3"
      ? global.DUtilsYtMedia.OPCIONES_MP3
      : global.DUtilsYtMedia.OPCIONES_MP4_GLOBALES;
    listaOpts.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o.valor;
      op.textContent = o.etiqueta;
      if (o.valor === "original") op.selected = true;
      sel.appendChild(op);
    });

    // Ajustar límite de selección si al cambiar de MP3 a MP4 se exceden los 25 vídeos
    if (ajustarSeleccion && estado.lote) {
      var limite = obtenerLimiteActivo();
      var seleccionados = estado.lote.items.filter(function (it) { return it.seleccionado; });
      if (seleccionados.length > limite) {
        var cont = 0;
        estado.lote.items.forEach(function (it) {
          if (it.seleccionado) {
            cont++;
            if (cont > limite) it.seleccionado = false;
          }
        });
        estado.rangoHasta = Math.min(estado.rangoHasta, estado.rangoDesde + limite - 1);
        notificar(
          "Límite de " + limite + " " + nombreUnidadesLimite(estado.formatoLote) + " por lote ZIP: selección ajustada automáticamente.",
          "warn"
        );
      }
      renderizarListaLote();
    }

    renderizarChipsRangos();
    actualizarResumenLote();
  }

  function renderizarChipsRangos() {
    var cont = $("chips-rangos-rapidos");
    var btnMas = $("btn-cargar-mas");
    if (!cont || !estado.lote) return;

    var total = Math.max(estado.lote.totalEstimado || 0, estado.lote.items.length);
    var paso = obtenerLimiteActivo(); // 25 en MP4, 50 en MP3

    $("input-rango-desde").max = total;
    $("input-rango-hasta").max = total;
    $("input-rango-desde").value = estado.rangoDesde;
    $("input-rango-hasta").value = Math.min(estado.rangoHasta, total);

    var hayMas = !!(estado.lote.playlistRaw && estado.lote.playlistRaw.hayMas);
    btnMas.classList.toggle("oculto", !hayMas);

    cont.innerHTML = "";
    if (total <= 1) return;

    // Generar chips de tramos (hasta 12 chips directos; para listas gigantes también sirve el input manual)
    var numTramos = Math.ceil(total / paso);
    var maxChips = Math.min(numTramos, 12);
    for (var t = 0; t < maxChips; t++) {
      var d = t * paso + 1;
      var h = Math.min(total, (t + 1) * paso);
      (function (desde, hasta) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "btn-tactico yt-chip-rango";
        if (estado.rangoDesde === desde && estado.rangoHasta === hasta) {
          chip.classList.add("activo");
        }
        chip.textContent = desde + "–" + hasta;
        chip.title = "Seleccionar del #" + desde + " al #" + hasta;
        chip.addEventListener("click", function () {
          aplicarRangoConPaginacion(desde, hasta);
        });
        cont.appendChild(chip);
      })(d, h);
    }

    if (numTramos > maxChips) {
      var notaExtra = document.createElement("span");
      notaExtra.className = "yt-nota-suave";
      notaExtra.textContent = "(Usa Desde / Hasta para tramos superiores al #" + (maxChips * paso) + ")";
      cont.appendChild(notaExtra);
    }
  }

  /**
   * Garantiza que la playlist tiene cargados ítems al menos hasta `hasta` y aplica el rango.
   */
  async function aplicarRangoConPaginacion(desde, hasta) {
    if (!estado.lote) return;
    var total = Math.max(estado.lote.totalEstimado || 0, estado.lote.items.length);
    var limite = obtenerLimiteActivo();

    var d = Math.max(1, Math.min(total, parseInt(desde, 10) || 1));
    var h = Math.max(d, Math.min(total, parseInt(hasta, 10) || d));

    if ((h - d + 1) > limite) {
      h = d + limite - 1;
      notificar(
        "El máximo simultáneo en " + estado.formatoLote.toUpperCase() + " es de " + limite + " " +
        nombreUnidadesLimite(estado.formatoLote) + ". Rango ajustado a " + d + "–" + h + ".",
        "warn"
      );
    }

    // Si faltan páginas de la playlist para alcanzar `h`, cargarlas progresivamente
    if (estado.lote.playlistRaw && estado.lote.items.length < h && estado.lote.playlistRaw.hayMas) {
      alternarCarga(true, "CARGANDO RANGO #" + d + "–#" + h + "...", "Obteniendo más páginas de la playlist");
      try {
        while (estado.lote.items.length < h && estado.lote.playlistRaw.hayMas) {
          var resPag = await global.DUtilsYtApi.cargarSiguientePaginaPlaylist(estado.lote.playlistRaw);
          resPag.nuevos.forEach(function (it) {
            estado.lote.items.push({
              indice: it.indice,
              id: it.id,
              titulo: it.titulo,
              canal: it.canal,
              duracion: it.duracion || 0,
              miniatura: it.miniatura,
              seleccionado: false,
              infoCompleta: null,
              formatoCustom: null,
              calidadCustom: null,
              estado: "pendiente",
              estadoTexto: ""
            });
          });
          estado.lote.totalEstimado = Math.max(estado.lote.totalEstimado, estado.lote.playlistRaw.totalEstimado);
          if (!resPag.nuevos.length) break;
        }
      } catch (errPag) {
        notificar("No se pudieron cargar todas las páginas solicitadas: " + errPag.message, "warn");
      } finally {
        alternarCarga(false);
      }
    }

    h = Math.min(h, estado.lote.items.length);
    if (d > h) d = Math.max(1, h);

    estado.rangoDesde = d;
    estado.rangoHasta = h;
    aplicarSeleccionPorRango(d, h, true);
  }

  function aplicarSeleccionPorRango(desde, hasta, reRender) {
    if (!estado.lote) return;
    estado.lote.items.forEach(function (it) {
      it.seleccionado = it.indice >= desde && it.indice <= hasta && it.estado !== "error";
    });
    if (reRender) {
      renderizarChipsRangos();
      renderizarListaLote();
      actualizarResumenLote();
    }
  }

  function contarSeleccionados() {
    if (!estado.lote) return [];
    return estado.lote.items.filter(function (it) { return it.seleccionado; });
  }

  function actualizarResumenLote() {
    if (!estado.lote) return;
    var limite = obtenerLimiteActivo();
    var seleccionados = contarSeleccionados();
    var totalCargados = estado.lote.items.length;
    var totalEst = Math.max(estado.lote.totalEstimado || 0, totalCargados);

    $("lote-badge-total").textContent = totalEst > totalCargados
      ? (totalCargados + " de " + totalEst + " cargados")
      : (totalCargados + (totalCargados === 1 ? " vídeo" : " vídeos"));

    $("lote-badge-seleccion").textContent =
      seleccionados.length + " / " + limite + " " + nombreUnidadesLimite(estado.formatoLote);

    var btnZip = $("btn-descargar-zip");
    var txtZip = $("txt-btn-zip");
    if (!estado.descargandoZip) {
      btnZip.disabled = seleccionados.length === 0;
      txtZip.textContent = seleccionados.length > 0
        ? ("Descargar ZIP (" + seleccionados.length + ")")
        : "Descargar ZIP";
    }

    // Estimación de peso y aviso informativo
    var aviso = $("aviso-lote-info");
    var avisoTxt = $("aviso-lote-info-texto");
    if (seleccionados.length > 0) {
      var mbEst = global.DUtilsYtMedia.estimarPesoLoteMB(seleccionados, estado.formatoLote, estado.calidadLote);
      var msg = "Peso aproximado del ZIP: ~" + mbEst + " MB (" + seleccionados.length + " " +
        nombreUnidadesLimite(estado.formatoLote) + " en " + estado.formatoLote.toUpperCase() +
        " · " + (estado.calidadLote === "original" ? "Original" : estado.calidadLote) + ").";
      if (mbEst >= 600) {
        msg += " Al superar ~600 MB en memoria, considera bajar a 720p/480p o dividir en rangos más pequeños.";
      }
      avisoTxt.textContent = msg;
      aviso.classList.remove("oculto");
    } else {
      aviso.classList.add("oculto");
    }
  }

  function renderizarListaLote() {
    var cont = $("lista-videos-lote");
    if (!cont || !estado.lote) return;
    cont.innerHTML = "";

    estado.lote.items.forEach(function (item) {
      cont.appendChild(crearTarjetaFilaLote(item));
    });
  }

  function crearTarjetaFilaLote(item) {
    var fila = document.createElement("article");
    fila.className = "yt-fila-video " + (item.seleccionado ? "seleccionado" : "no-seleccionado");
    if (item.estado === "error") fila.classList.add("estado-error");
    fila.setAttribute("data-item-indice", String(item.indice));

    // Columna 1: Checkbox + índice
    var colCheck = document.createElement("div");
    colCheck.className = "yt-fila-check-col";

    var spanIdx = document.createElement("span");
    spanIdx.className = "yt-fila-indice";
    spanIdx.textContent = "#" + item.indice;

    var chk = document.createElement("input");
    chk.type = "checkbox";
    chk.className = "yt-fila-checkbox";
    chk.checked = !!item.seleccionado;
    chk.setAttribute("aria-label", "Incluir " + item.titulo + " en el ZIP");
    chk.addEventListener("change", function () {
      if (chk.checked) {
        var limite = obtenerLimiteActivo();
        var actuales = contarSeleccionados().length;
        if (actuales >= limite) {
          chk.checked = false;
          notificar(
            "Has alcanzado el límite máximo de " + limite + " " + nombreUnidadesLimite(estado.formatoLote) + " por descarga ZIP.",
            "warn"
          );
          return;
        }
      }
      item.seleccionado = chk.checked;
      fila.classList.toggle("seleccionado", item.seleccionado);
      fila.classList.toggle("no-seleccionado", !item.seleccionado);
      actualizarResumenLote();
    });

    colCheck.appendChild(spanIdx);
    colCheck.appendChild(chk);

    // Columna 2: Miniatura
    var colThumb = document.createElement("div");
    colThumb.className = "yt-fila-thumb";
    var img = document.createElement("img");
    img.src = item.miniatura;
    img.alt = item.titulo;
    img.loading = "lazy";
    colThumb.appendChild(img);
    var durTxt = global.DUtilsYtMedia.formatearDuracion(item.duracion);
    if (durTxt) {
      var durSpan = document.createElement("span");
      durSpan.className = "yt-duracion-pill";
      durSpan.textContent = durTxt;
      colThumb.appendChild(durSpan);
    }

    // Columna 3: Título, canal y estado
    var colInfo = document.createElement("div");
    colInfo.className = "yt-fila-info";

    var h3 = document.createElement("h3");
    h3.className = "yt-fila-titulo";
    h3.textContent = item.titulo;
    h3.title = item.titulo;

    var meta = document.createElement("div");
    meta.className = "yt-fila-meta";
    meta.textContent = item.canal;

    var estSpan = document.createElement("span");
    estSpan.className = "yt-fila-estado" +
      (item.estado === "ok" ? " es-ok" : (item.estado === "error" ? " es-error" : ""));
    estSpan.textContent = item.estadoTexto || "";

    colInfo.appendChild(h3);
    colInfo.appendChild(meta);
    if (item.estadoTexto) colInfo.appendChild(estSpan);

    // Columna 4: Controles individuales de formato, calidad y descarga suelta
    var colCtrl = document.createElement("div");
    colCtrl.className = "yt-fila-controles";

    var formatoEfectivo = item.formatoCustom || estado.formatoLote;
    var calidadEfectiva = item.calidadCustom || estado.calidadLote;

    var selFmt = document.createElement("select");
    selFmt.className = "select-tactico yt-select-fmt-mini";
    selFmt.setAttribute("aria-label", "Formato para " + item.titulo);
    [
      { v: "", t: "Global (" + estado.formatoLote.toUpperCase() + ")" },
      { v: "mp4", t: "MP4" },
      { v: "mp3", t: "MP3" }
    ].forEach(function (opData) {
      var op = document.createElement("option");
      op.value = opData.v;
      op.textContent = opData.t;
      if ((item.formatoCustom || "") === opData.v) op.selected = true;
      selFmt.appendChild(op);
    });

    var selCal = document.createElement("select");
    selCal.className = "select-tactico yt-select-mini";
    selCal.setAttribute("aria-label", "Calidad para " + item.titulo);

    function poblarSelectCalidadFila() {
      selCal.innerHTML = "";
      var fmt = item.formatoCustom || estado.formatoLote;
      if (fmt === "mp3") {
        var optsMp3 = item.infoCompleta
          ? global.DUtilsYtMedia.obtenerOpcionesMp3Video(item.infoCompleta)
          : global.DUtilsYtMedia.OPCIONES_MP3;
        var opHer = document.createElement("option");
        opHer.value = "";
        opHer.textContent = "Global (" + (estado.calidadLote === "original" ? "Original" : estado.calidadLote + " kbps") + ")";
        selCal.appendChild(opHer);
        optsMp3.forEach(function (o) {
          var op = document.createElement("option");
          op.value = o.valor;
          op.textContent = o.etiqueta;
          if (item.calidadCustom === o.valor) op.selected = true;
          selCal.appendChild(op);
        });
      } else {
        var opHerV = document.createElement("option");
        opHerV.value = "";
        opHerV.textContent = "Global (" + (estado.calidadLote === "original" ? "Original" : estado.calidadLote) + ")";
        selCal.appendChild(opHerV);

        var optsMp4 = item.infoCompleta
          ? global.DUtilsYtMedia.obtenerOpcionesMp4Video(item.infoCompleta)
          : global.DUtilsYtMedia.OPCIONES_MP4_GLOBALES;
        optsMp4.forEach(function (o) {
          var op = document.createElement("option");
          op.value = o.valor;
          op.textContent = o.etiqueta;
          if (item.calidadCustom === o.valor) op.selected = true;
          selCal.appendChild(op);
        });
      }
    }
    poblarSelectCalidadFila();

    // Si el ítem viene de una playlist (solo metadatos), cargar sus calidades exactas al desplegar el select
    selCal.addEventListener("focus", async function () {
      if (item.infoCompleta || item._cargandoInfo) return;
      item._cargandoInfo = true;
      actualizarEstadoFilaDOM(item, "procesando", "Cargando calidades...");
      try {
        item.infoCompleta = await global.DUtilsYtApi.obtenerInfoVideo(item.id);
        actualizarEstadoFilaDOM(item, "listo", "Calidades cargadas");
        poblarSelectCalidadFila();
      } catch (e) {
        actualizarEstadoFilaDOM(item, "error", "Sin calidades (" + e.message + ")");
      } finally {
        item._cargandoInfo = false;
      }
    });

    selFmt.addEventListener("change", function () {
      item.formatoCustom = selFmt.value || null;
      item.calidadCustom = null;
      poblarSelectCalidadFila();
    });

    selCal.addEventListener("change", function () {
      item.calidadCustom = selCal.value || null;
    });

    var btnUno = document.createElement("button");
    btnUno.type = "button";
    btnUno.className = "btn-tactico btn-tactico-sm";
    btnUno.title = "Descargar solo este vídeo";
    btnUno.innerHTML = '<span class="btn-icono">' + obtenerIcono("descarga") + '</span><span>Descargar</span>';
    btnUno.addEventListener("click", function () {
      descargarFilaIndividual(item, btnUno);
    });

    colCtrl.appendChild(selFmt);
    colCtrl.appendChild(selCal);
    colCtrl.appendChild(btnUno);

    fila.appendChild(colCheck);
    fila.appendChild(colThumb);
    fila.appendChild(colInfo);
    fila.appendChild(colCtrl);

    return fila;
  }

  function actualizarEstadoFilaDOM(item, estadoCodigo, texto) {
    item.estado = estadoCodigo;
    item.estadoTexto = texto || "";
    var fila = document.querySelector('.yt-fila-video[data-item-indice="' + item.indice + '"]');
    if (!fila) return;
    fila.classList.toggle("estado-error", estadoCodigo === "error");

    var colInfo = fila.querySelector(".yt-fila-info");
    if (!colInfo) return;
    var est = colInfo.querySelector(".yt-fila-estado");
    if (!est) {
      est = document.createElement("span");
      colInfo.appendChild(est);
    }
    est.className = "yt-fila-estado" +
      (estadoCodigo === "ok" ? " es-ok" : (estadoCodigo === "error" ? " es-error" : ""));
    est.textContent = item.estadoTexto;
  }

  async function descargarFilaIndividual(item, boton) {
    if (boton) boton.disabled = true;
    actualizarEstadoFilaDOM(item, "procesando", "Obteniendo enlace...");

    var formato = item.formatoCustom || estado.formatoLote;
    var calidad = item.calidadCustom || estado.calidadLote;

    try {
      if (!item.infoCompleta) {
        item.infoCompleta = await global.DUtilsYtApi.obtenerInfoVideo(item.id);
      }
      var res = await global.DUtilsYtMedia.obtenerArchivoParaVideo(
        item.infoCompleta,
        formato,
        calidad,
        {
          permitirFallbackDirecto: true,
          onProgreso: function (f, fase) {
            var pct = Math.round((f || 0) * 100);
            actualizarEstadoFilaDOM(item, "procesando", (fase || "Descargando...") + " " + pct + "%");
          }
        }
      );

      if (res.fallbackDirecto && res.urlDirecta) {
        global.DUtilsYtMedia.abrirDescargaDirecta(res.urlDirecta, res.nombre);
        actualizarEstadoFilaDOM(item, "ok", "Descarga directa iniciada");
      } else if (res.blob) {
        global.DUtilsYtMedia.descargarBlob(res.blob, res.nombre);
        actualizarEstadoFilaDOM(item, "ok", "Descargado (" + global.DUtilsYtMedia.formatearTamano(res.blob.size) + ")");
        reproducirSonido("exito");
      }
    } catch (err) {
      actualizarEstadoFilaDOM(item, "error", (err && err.message) ? err.message : "Error al descargar");
      notificar("No se pudo descargar «" + item.titulo + "».", "error");
    } finally {
      if (boton) boton.disabled = false;
    }
  }

  // ---------- Descarga masiva en ZIP ----------

  async function descargarLoteZip() {
    if (!estado.lote || estado.descargandoZip) return;
    mostrarError("");

    var seleccionados = contarSeleccionados();
    if (!seleccionados.length) {
      mostrarError("Selecciona al menos un vídeo para generar el ZIP.");
      return;
    }

    // Validar límites máximos: 25 si hay algún MP4 en la selección, 50 si son todo MP3
    var contieneMp4 = seleccionados.some(function (it) {
      return (it.formatoCustom || estado.formatoLote) === "mp4";
    });
    var limiteEfectivo = contieneMp4 ? LIMITE_LOTE_MP4 : LIMITE_LOTE_MP3;
    if (seleccionados.length > limiteEfectivo) {
      mostrarError(
        "El límite máximo por ZIP es de " + LIMITE_LOTE_MP4 + " vídeos en MP4 y " +
        LIMITE_LOTE_MP3 + " canciones en MP3. Reduce tu selección a " + limiteEfectivo + " elementos."
      );
      return;
    }

    estado.descargandoZip = true;
    var senal = { cancelado: false };
    estado.senalZip = senal;

    var btnZip = $("btn-descargar-zip");
    var btnCancel = $("btn-cancelar-zip");
    var cajaProg = $("lote-progreso-caja");
    var txtProg = $("lote-progreso-texto");
    var pctProg = $("lote-progreso-pct");
    var relleno = $("lote-progreso-relleno");

    btnZip.disabled = true;
    btnCancel.classList.remove("oculto");
    cajaProg.classList.remove("oculto");
    relleno.style.width = "0%";
    pctProg.textContent = "0%";

    var archivosZip = [];
    var nombresUsados = Object.create(null);
    var fallidos = 0;
    var total = seleccionados.length;
    var anchoDigitos = String(estado.lote.items.length).length;

    try {
      for (var i = 0; i < total; i++) {
        if (senal.cancelado) break;
        var item = seleccionados[i];
        var fmt = item.formatoCustom || estado.formatoLote;
        var cal = item.calidadCustom || estado.calidadLote;

        txtProg.textContent = "Procesando " + (i + 1) + " de " + total + ": " + item.titulo;
        actualizarEstadoFilaDOM(item, "procesando", "Obteniendo metadatos...");

        try {
          if (!item.infoCompleta) {
            item.infoCompleta = await global.DUtilsYtApi.obtenerInfoVideo(item.id);
          }
          if (senal.cancelado) break;

          var prefijo = estado.lote.tipo === "playlist"
            ? String(item.indice).padStart(Math.max(2, anchoDigitos), "0")
            : "";

          var indiceLoop = i;
          var res = await global.DUtilsYtMedia.obtenerArchivoParaVideo(
            item.infoCompleta,
            fmt,
            cal,
            {
              permitirFallbackDirecto: false,
              prefijoIndice: prefijo,
              senal: senal,
              onProgreso: function (frac, fase) {
                var pctGlobal = Math.round(((indiceLoop + (frac || 0)) / total) * 95);
                relleno.style.width = pctGlobal + "%";
                pctProg.textContent = pctGlobal + "%";
                actualizarEstadoFilaDOM(item, "procesando", (fase || "Descargando...") + " " + Math.round((frac || 0) * 100) + "%");
              }
            }
          );

          if (senal.cancelado) break;

          if (res && res.blob) {
            var baseSinExt = res.nombre.replace(/\.[^.]+$/, "");
            var nombreFinal = global.DUtilsYtMedia.crearNombreUnico(baseSinExt, res.ext || fmt, nombresUsados);
            archivosZip.push({ nombre: nombreFinal, blob: res.blob });
            actualizarEstadoFilaDOM(item, "ok", "Añadido al ZIP (" + global.DUtilsYtMedia.formatearTamano(res.blob.size) + ")");
          }
        } catch (errItem) {
          if (errItem && errItem.esCancelacion) break;
          fallidos++;
          actualizarEstadoFilaDOM(item, "error", (errItem && errItem.message) ? errItem.message : "Error al descargar");
        }

        // Pequeña pausa entre vídeos para ser respetuoso con las instancias públicas
        if (!senal.cancelado && i + 1 < total) {
          await new Promise(function (r) { setTimeout(r, 250); });
        }
      }

      if (archivosZip.length > 0) {
        txtProg.textContent = "Empaquetando " + archivosZip.length + " archivos en ZIP...";
        relleno.style.width = "98%";
        pctProg.textContent = "98%";

        var blobZip = await global.DUtilsYtMedia.crearZip(archivosZip);
        var nombreZipBase = global.DUtilsYtMedia.sanearNombreArchivo(estado.lote.titulo, "youtube_lote");
        var sufijoRango = estado.lote.tipo === "playlist"
          ? ("_" + estado.rangoDesde + "-" + estado.rangoHasta)
          : "";
        var nombreZip = nombreZipBase + sufijoRango + "_" + estado.formatoLote + ".zip";

        relleno.style.width = "100%";
        pctProg.textContent = "100%";

        global.DUtilsYtMedia.descargarBlob(blobZip, nombreZip);
        reproducirSonido("exito");

        if (senal.cancelado) {
          notificar("Descarga cancelada. Se guardó un ZIP parcial con " + archivosZip.length + " archivo(s).", "warn");
        } else if (fallidos > 0) {
          notificar("ZIP creado con " + archivosZip.length + " archivo(s) (" + fallidos + " fallaron).", "warn");
        } else {
          notificar("¡ZIP descargado con " + archivosZip.length + " archivo(s)!", "ok");
        }
      } else if (senal.cancelado) {
        notificar("Descarga de lote cancelada.", "info");
      } else {
        mostrarError("No se pudo descargar ningún archivo del lote para el ZIP (posible restricción CORS en las instancias públicas). Prueba a descargar de forma individual o configura un servidor propio.");
      }
    } finally {
      estado.descargandoZip = false;
      estado.senalZip = null;
      btnCancel.classList.add("oculto");
      cajaProg.classList.add("oculto");
      actualizarResumenLote();
    }
  }

  // ---------- Limpieza y utilidades UI ----------

  function actualizarBotonLimpiarPlaylist() {
    var inp = $("input-url-playlist");
    var btn = $("btn-limpiar-playlist");
    if (inp && btn) {
      btn.classList.toggle("oculto", !inp.value.trim());
    }
  }

  function limpiarTodo() {
    if (estado.senalUnico) estado.senalUnico.cancelado = true;
    if (estado.senalZip) estado.senalZip.cancelado = true;
    estado.colaEnlaces = [];
    estado.videoUnico = null;
    estado.lote = null;
    $("input-urls-videos").value = "";
    $("input-url-playlist").value = "";
    actualizarBotonLimpiarPlaylist();
    renderizarColaEnlaces();
    ocultarVistasResultado();
    mostrarError("");
  }

  async function leerPortapapeles() {
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        return (await navigator.clipboard.readText() || "").trim();
      } catch (e) {
        return "";
      }
    }
    return "";
  }

  // ---------- Inicialización de eventos ----------

  function inicializar() {
    inicializarIconos();
    inicializarConfigServidor();

    if (global.DUtilsFooter && global.DUtilsFooter.montar) {
      global.DUtilsFooter.montar("#footer-host");
    }

    // Tabs de modo Vídeos / Playlist
    var tabsModo = document.querySelectorAll("#selector-modo .btn-segmento");
    for (var i = 0; i < tabsModo.length; i++) {
      tabsModo[i].addEventListener("click", function () {
        cambiarModo(this.getAttribute("data-modo"));
      });
    }

    // Modo Vídeos
    $("btn-pegar-videos").addEventListener("click", async function () {
      var txt = await leerPortapapeles();
      if (!txt) {
        notificar("No se pudo leer el portapapeles. Pega con Ctrl+V.", "warn");
        $("input-urls-videos").focus();
        return;
      }
      incorporarTextoVideos(txt, false);
    });

    $("btn-anadir-cola").addEventListener("click", function () {
      incorporarTextoVideos($("input-urls-videos").value, false);
    });

    $("btn-analizar-videos").addEventListener("click", analizarVideos);

    $("btn-vaciar-cola-enlaces").addEventListener("click", function () {
      estado.colaEnlaces = [];
      renderizarColaEnlaces();
    });

    $("input-urls-videos").addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        analizarVideos();
      }
    });

    // Modo Playlist
    $("input-url-playlist").addEventListener("input", actualizarBotonLimpiarPlaylist);
    $("input-url-playlist").addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        cargarPlaylist();
      }
    });

    $("btn-limpiar-playlist").addEventListener("click", function () {
      $("input-url-playlist").value = "";
      actualizarBotonLimpiarPlaylist();
      $("input-url-playlist").focus();
    });

    $("btn-pegar-playlist").addEventListener("click", async function () {
      var txt = await leerPortapapeles();
      if (!txt) {
        notificar("No se pudo leer el portapapeles. Pega con Ctrl+V.", "warn");
        $("input-url-playlist").focus();
        return;
      }
      $("input-url-playlist").value = txt;
      actualizarBotonLimpiarPlaylist();
    });

    $("btn-cargar-playlist").addEventListener("click", cargarPlaylist);

    // Ajustes de servidor propio
    $("select-modo-servidor").addEventListener("change", function () {
      var esAuto = this.value === "auto";
      $("input-url-servidor").disabled = esAuto;
      $("estado-servidor-msg").classList.add("oculto");
    });

    $("btn-probar-servidor").addEventListener("click", async function () {
      var modo = $("select-modo-servidor").value;
      var url = $("input-url-servidor").value.trim();
      var msgEl = $("estado-servidor-msg");
      msgEl.textContent = "Probando conexión...";
      msgEl.classList.remove("oculto");
      this.disabled = true;
      try {
        var r = await global.DUtilsYtApi.probarServidorPropio(modo, url);
        msgEl.textContent = r.mensaje;
        notificar(r.mensaje, r.ok ? "ok" : "error");
      } finally {
        this.disabled = false;
      }
    });

    $("btn-guardar-servidor").addEventListener("click", function () {
      var modo = $("select-modo-servidor").value;
      var url = $("input-url-servidor").value.trim();
      if (modo !== "auto" && (!url || !/^https?:\/\//i.test(url))) {
        notificar("Introduce una URL válida (http:// o https://) para el servidor propio.", "warn");
        return;
      }
      global.DUtilsYtApi.guardarConfigServidor({ modo: modo, url: url });
      actualizarBadgeProveedor();
      var msgEl = $("estado-servidor-msg");
      msgEl.textContent = modo === "auto"
        ? "Guardado: se usarán las instancias públicas automáticamente."
        : "Guardado: se priorizará " + url + " (" + modo + ").";
      msgEl.classList.remove("oculto");
      notificar("Configuración de servidor guardada.", "ok");
    });

    // Vista Vídeo Individual
    var btnsFmtUnico = document.querySelectorAll("[data-formato-unico]");
    for (var u = 0; u < btnsFmtUnico.length; u++) {
      btnsFmtUnico[u].addEventListener("click", function () {
        actualizarFormatoUnico(this.getAttribute("data-formato-unico"));
      });
    }

    $("unico-select-calidad").addEventListener("change", function () {
      estado.calidadUnica = this.value;
      actualizarNotaCalidadUnica();
    });

    $("btn-unico-descargar").addEventListener("click", descargarVideoUnico);
    $("btn-unico-cancelar").addEventListener("click", function () {
      if (estado.senalUnico) estado.senalUnico.cancelado = true;
    });

    $("btn-unico-copiar").addEventListener("click", function () {
      if (!estado.videoUnico) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(estado.videoUnico.urlOriginal).then(function () {
          notificar("Enlace original copiado al portapapeles.", "ok");
        });
      }
    });

    $("btn-unico-limpiar").addEventListener("click", limpiarTodo);

    // Vista Lote / Playlist
    var btnsFmtLote = document.querySelectorAll("[data-formato-lote]");
    for (var l = 0; l < btnsFmtLote.length; l++) {
      btnsFmtLote[l].addEventListener("click", function () {
        actualizarControlesFormatoLote(this.getAttribute("data-formato-lote"), true);
      });
    }

    $("lote-select-calidad").addEventListener("change", function () {
      estado.calidadLote = this.value;
      renderizarListaLote();
      actualizarResumenLote();
    });

    $("btn-aplicar-rango").addEventListener("click", function () {
      aplicarRangoConPaginacion($("input-rango-desde").value, $("input-rango-hasta").value);
    });

    $("btn-deseleccionar-todo").addEventListener("click", function () {
      if (!estado.lote) return;
      estado.lote.items.forEach(function (it) { it.seleccionado = false; });
      renderizarListaLote();
      actualizarResumenLote();
    });

    $("btn-cargar-mas").addEventListener("click", async function () {
      if (!estado.lote || !estado.lote.playlistRaw || !estado.lote.playlistRaw.hayMas) return;
      this.disabled = true;
      alternarCarga(true, "CARGANDO MÁS VÍDEOS...", "Obteniendo siguiente página de la playlist");
      try {
        var res = await global.DUtilsYtApi.cargarSiguientePaginaPlaylist(estado.lote.playlistRaw);
        res.nuevos.forEach(function (it) {
          estado.lote.items.push({
            indice: it.indice,
            id: it.id,
            titulo: it.titulo,
            canal: it.canal,
            duracion: it.duracion || 0,
            miniatura: it.miniatura,
            seleccionado: false,
            infoCompleta: null,
            formatoCustom: null,
            calidadCustom: null,
            estado: "pendiente",
            estadoTexto: ""
          });
        });
        estado.lote.totalEstimado = Math.max(estado.lote.totalEstimado, estado.lote.playlistRaw.totalEstimado);
        renderizarChipsRangos();
        renderizarListaLote();
        actualizarResumenLote();
        notificar("Cargados " + res.nuevos.length + " vídeos adicionales.", "ok");
      } catch (e) {
        notificar("No se pudieron cargar más vídeos: " + e.message, "error");
      } finally {
        alternarCarga(false);
        this.disabled = false;
      }
    });

    $("btn-descargar-zip").addEventListener("click", descargarLoteZip);
    $("btn-cancelar-zip").addEventListener("click", function () {
      if (estado.senalZip) estado.senalZip.cancelado = true;
    });
    $("btn-lote-limpiar").addEventListener("click", limpiarTodo);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializar);
  } else {
    inicializar();
  }
})(window);
