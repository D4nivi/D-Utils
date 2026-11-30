/* =========================================================
   D-Utils · YouTube Downloader · Motor multiproveedor (yt-api.js)
   Extracción con failover automático:
     1) Servidor propio opcional (localStorage: ytdlp / cobalt / piped / invidious)
     2) Instancias públicas Piped (streams + playlists paginadas)
     3) Instancias públicas Invidious (streams + playlists paginadas)
     4) Instancias públicas Cobalt (respaldo directo MP4/MP3)
     5) Metadatos básicos vía oEmbed (respaldo de título/miniatura)
   ========================================================= */
(function (global) {
  "use strict";

  var CLAVE_CONFIG_LS = "dutils-yt-servidor-config";
  var TIMEOUT_INSTANCIA_MS = 11000;

  // Instancias públicas con soporte CORS (se rotan automáticamente si alguna falla)
  var INSTANCIAS_PIPED_PUBLICAS = [
    "https://pipedapi.kavin.rocks",
    "https://api.piped.private.coffee",
    "https://pipedapi.adminforge.de",
    "https://pipedapi.drgns.space",
    "https://pipedapi.leptons.xyz"
  ];

  var INSTANCIAS_INVIDIOUS_PUBLICAS = [
    "https://inv.nadeko.net",
    "https://invidious.nerdvpn.de",
    "https://yewtu.be",
    "https://invidious.f5.si",
    "https://invidious.perennialte.ch"
  ];

  var INSTANCIAS_COBALT_PUBLICAS = [
    "https://api.cobalt.tools"
  ];

  // Caché de sesión para evitar repetir llamadas al cambiar de calidad o armar el ZIP
  var cacheVideos = Object.create(null);
  var ultimoProveedorActivo = {
    tipo: "auto",
    url: "",
    nombre: "Automático (instancias públicas)"
  };

  function limpiarBaseUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function leerConfigServidor() {
    var defecto = { modo: "auto", url: "" };
    try {
      var raw = localStorage.getItem(CLAVE_CONFIG_LS);
      if (!raw) return defecto;
      var parsed = JSON.parse(raw);
      var modosValidos = ["auto", "ytdlp", "cobalt", "piped", "invidious"];
      var modo = modosValidos.indexOf(parsed.modo) !== -1 ? parsed.modo : "auto";
      return {
        modo: modo,
        url: limpiarBaseUrl(parsed.url || "")
      };
    } catch (e) {
      return defecto;
    }
  }

  function guardarConfigServidor(config) {
    var limpio = {
      modo: (config && config.modo) || "auto",
      url: limpiarBaseUrl((config && config.url) || "")
    };
    try {
      localStorage.setItem(CLAVE_CONFIG_LS, JSON.stringify(limpio));
    } catch (e) { /* almacenamiento deshabilitado */ }
    // Al cambiar de servidor conviene limpiar la caché de streams previos
    cacheVideos = Object.create(null);
    return limpio;
  }

  function registrarProveedorActivo(tipo, url, etiqueta) {
    ultimoProveedorActivo = {
      tipo: tipo,
      url: url || "",
      nombre: etiqueta || tipo
    };
  }

  function obtenerProveedorActivo() {
    return {
      tipo: ultimoProveedorActivo.tipo,
      url: ultimoProveedorActivo.url,
      nombre: ultimoProveedorActivo.nombre
    };
  }

  function fetchConTimeout(url, opciones, timeoutMs) {
    var ms = timeoutMs || TIMEOUT_INSTANCIA_MS;
    var controlador = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = null;
    var opts = Object.assign({ mode: "cors" }, opciones || {});
    if (controlador) {
      opts.signal = controlador.signal;
      timer = setTimeout(function () {
        controlador.abort();
      }, ms);
    }
    return fetch(url, opts).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function parsearAlturaDesdeEtiqueta(etiqueta) {
    var m = String(etiqueta || "").match(/(\d{3,4})\s*p/i);
    return m ? parseInt(m[1], 10) : 0;
  }

  function parsearBitrateKbps(valor) {
    if (!valor) return 0;
    if (typeof valor === "number") {
      return valor > 1000 ? Math.round(valor / 1000) : Math.round(valor);
    }
    var m = String(valor).match(/(\d+)/);
    if (!m) return 0;
    var n = parseInt(m[1], 10);
    return n > 1000 ? Math.round(n / 1000) : n;
  }

  function ordenarStreamsMp4(lista) {
    // Deduplicar conservando prioridad: con audio > mayor fps > mayor bitrate
    var porClave = Object.create(null);
    for (var i = 0; i < lista.length; i++) {
      var s = lista[i];
      if (!s || !s.url) continue;
      var altura = s.altura || parsearAlturaDesdeEtiqueta(s.calidad) || 0;
      var calidadNorm = altura ? (altura + "p") : (s.calidad || "MP4");
      var clave = calidadNorm + (s.tieneAudio ? "_av" : "_v");
      var actual = porClave[clave];
      if (
        !actual ||
        (s.fps || 0) > (actual.fps || 0) ||
        ((s.fps || 0) === (actual.fps || 0) && (s.bitrate || 0) > (actual.bitrate || 0))
      ) {
        porClave[clave] = {
          calidad: calidadNorm,
          altura: altura,
          fps: s.fps || 30,
          bitrate: s.bitrate || 0,
          tamano: Number(s.tamano) || 0,
          tieneAudio: !!s.tieneAudio,
          mime: s.mime || "video/mp4",
          url: s.url
        };
      }
    }

    var resultado = Object.keys(porClave).map(function (k) { return porClave[k]; });
    // Si existe versión con audio para la misma altura, ocultar la versión solo-vídeo duplicada
    var alturasConAudio = Object.create(null);
    resultado.forEach(function (s) {
      if (s.tieneAudio && s.altura) alturasConAudio[s.altura] = true;
    });
    resultado = resultado.filter(function (s) {
      return s.tieneAudio || !alturasConAudio[s.altura];
    });

    resultado.sort(function (a, b) {
      if (b.altura !== a.altura) return b.altura - a.altura;
      if (a.tieneAudio !== b.tieneAudio) return a.tieneAudio ? -1 : 1;
      return (b.fps || 0) - (a.fps || 0);
    });
    return resultado;
  }

  function ordenarStreamsAudio(lista) {
    var limpios = [];
    for (var i = 0; i < lista.length; i++) {
      var a = lista[i];
      if (!a || !a.url) continue;
      var mime = String(a.mime || "").toLowerCase();
      var ext = a.ext || (mime.indexOf("webm") !== -1 || mime.indexOf("opus") !== -1 ? "webm" : "m4a");
      var kbps = parsearBitrateKbps(a.bitrate || a.calidad);
      limpios.push({
        calidad: "original",
        etiqueta: a.etiqueta || ("Original (" + ext.toUpperCase() + (kbps ? " · " + kbps + " kbps" : "") + ")"),
        bitrate: kbps,
        ext: ext,
        mime: a.mime || (ext === "webm" ? "audio/webm" : "audio/mp4"),
        tamano: Number(a.tamano) || 0,
        url: a.url
      });
    }
    // Preferir M4A/AAC o mayor bitrate para mejor compatibilidad con decodeAudioData y reproducción
    limpios.sort(function (a, b) {
      var scoreA = (a.ext === "m4a" ? 40 : 0) + (a.bitrate || 0);
      var scoreB = (b.ext === "m4a" ? 40 : 0) + (b.bitrate || 0);
      return scoreB - scoreA;
    });
    return limpios;
  }

  function miniaturaSegura(videoId, candidata) {
    if (candidata && /^https?:\/\//i.test(candidata)) return candidata;
    if (global.DUtilsYtUrls && global.DUtilsYtUrls.miniaturaPorId) {
      return global.DUtilsYtUrls.miniaturaPorId(videoId, "hqdefault");
    }
    return videoId ? ("https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg") : "";
  }

  // ---------- Adaptadores por proveedor ----------

  async function obtenerVideoPiped(baseUrl, videoId) {
    var resp = await fetchConTimeout(baseUrl + "/streams/" + encodeURIComponent(videoId));
    if (!resp.ok) throw new Error("Piped HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error || (!d.title && !Array.isArray(d.videoStreams))) {
      throw new Error((d && d.message) || "Respuesta vacía de Piped");
    }

    var mp4Crudos = (d.videoStreams || []).filter(function (s) {
      var fmt = String(s.format || "").toUpperCase();
      var mime = String(s.mimeType || "").toLowerCase();
      return s.url && (fmt === "MPEG_4" || fmt === "MP4" || mime.indexOf("mp4") !== -1);
    }).map(function (s) {
      return {
        calidad: s.quality || "",
        altura: parsearAlturaDesdeEtiqueta(s.quality),
        fps: s.fps || 30,
        bitrate: parsearBitrateKbps(s.bitrate),
        tamano: Number(s.contentLength) || 0,
        tieneAudio: !s.videoOnly,
        mime: s.mimeType || "video/mp4",
        url: s.url
      };
    });

    var audioCrudos = (d.audioStreams || []).filter(function (s) {
      return !!s.url;
    }).map(function (s) {
      var mime = String(s.mimeType || "").toLowerCase();
      var ext = mime.indexOf("webm") !== -1 ? "webm" : "m4a";
      return {
        bitrate: parsearBitrateKbps(s.bitrate || s.quality),
        ext: ext,
        mime: s.mimeType || (ext === "webm" ? "audio/webm" : "audio/mp4"),
        tamano: Number(s.contentLength) || 0,
        url: s.url
      };
    });

    var streamsMp4 = ordenarStreamsMp4(mp4Crudos);
    var streamsAudio = ordenarStreamsAudio(audioCrudos);
    if (!streamsMp4.length && !streamsAudio.length) {
      throw new Error("Piped no devolvió streams reproducibles");
    }

    registrarProveedorActivo("piped", baseUrl, "Piped (" + new URL(baseUrl).hostname + ")");

    return {
      id: videoId,
      titulo: d.title || ("Vídeo " + videoId),
      canal: d.uploader || "YouTube",
      duracion: Number(d.duration) || 0,
      miniatura: miniaturaSegura(videoId, d.thumbnailUrl),
      urlOriginal: "https://www.youtube.com/watch?v=" + videoId,
      proveedor: "piped",
      instancia: baseUrl,
      streamsMp4: streamsMp4,
      streamsAudio: streamsAudio,
      soportaMp3Directo: false,
      plantillaMp3Url: ""
    };
  }

  async function obtenerVideoInvidious(baseUrl, videoId) {
    var resp = await fetchConTimeout(baseUrl + "/api/v1/videos/" + encodeURIComponent(videoId));
    if (!resp.ok) throw new Error("Invidious HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error || !d.title) {
      throw new Error((d && d.error) || "Respuesta vacía de Invidious");
    }

    var mp4Crudos = [];
    (d.formatStreams || []).forEach(function (s) {
      var tipo = String(s.type || "").toLowerCase();
      if (!s.url || (s.container && s.container !== "mp4" && tipo.indexOf("mp4") === -1)) return;
      mp4Crudos.push({
        calidad: s.qualityLabel || s.resolution || "",
        altura: parsearAlturaDesdeEtiqueta(s.qualityLabel || s.resolution),
        fps: s.fps || 30,
        bitrate: parsearBitrateKbps(s.bitrate),
        tamano: Number(s.clen) || 0,
        tieneAudio: true,
        mime: s.type || "video/mp4",
        url: s.url
      });
    });

    var audioCrudos = [];
    (d.adaptiveFormats || []).forEach(function (s) {
      if (!s.url) return;
      var tipo = String(s.type || "").toLowerCase();
      if (tipo.indexOf("audio/") === 0) {
        var ext = tipo.indexOf("webm") !== -1 ? "webm" : "m4a";
        audioCrudos.push({
          bitrate: parsearBitrateKbps(s.bitrate),
          ext: ext,
          mime: s.type,
          tamano: Number(s.clen) || 0,
          url: s.url
        });
      } else if (tipo.indexOf("video/mp4") === 0) {
        mp4Crudos.push({
          calidad: s.qualityLabel || s.resolution || "",
          altura: parsearAlturaDesdeEtiqueta(s.qualityLabel || s.resolution),
          fps: s.fps || 30,
          bitrate: parsearBitrateKbps(s.bitrate),
          tamano: Number(s.clen) || 0,
          tieneAudio: false,
          mime: s.type,
          url: s.url
        });
      }
    });

    var streamsMp4 = ordenarStreamsMp4(mp4Crudos);
    var streamsAudio = ordenarStreamsAudio(audioCrudos);
    if (!streamsMp4.length && !streamsAudio.length) {
      throw new Error("Invidious no devolvió streams reproducibles");
    }

    var miniatura = "";
    if (Array.isArray(d.videoThumbnails) && d.videoThumbnails.length) {
      var pref = d.videoThumbnails.find(function (t) { return t.quality === "high" || t.quality === "medium"; }) || d.videoThumbnails[0];
      miniatura = pref && pref.url ? pref.url : "";
    }

    registrarProveedorActivo("invidious", baseUrl, "Invidious (" + new URL(baseUrl).hostname + ")");

    return {
      id: videoId,
      titulo: d.title,
      canal: d.author || "YouTube",
      duracion: Number(d.lengthSeconds) || 0,
      miniatura: miniaturaSegura(videoId, miniatura),
      urlOriginal: "https://www.youtube.com/watch?v=" + videoId,
      proveedor: "invidious",
      instancia: baseUrl,
      streamsMp4: streamsMp4,
      streamsAudio: streamsAudio,
      soportaMp3Directo: false,
      plantillaMp3Url: ""
    };
  }

  async function obtenerVideoYtDlpPropio(baseUrl, videoId) {
    var urlVideo = "https://www.youtube.com/watch?v=" + videoId;
    var resp = await fetchConTimeout(baseUrl + "/api/info?url=" + encodeURIComponent(urlVideo), {}, 20000);
    if (!resp.ok) throw new Error("Servidor propio HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error) {
      throw new Error((d && d.error) || "Error en servidor propio");
    }

    var streamsMp4 = ordenarStreamsMp4(Array.isArray(d.streamsMp4) ? d.streamsMp4 : []);
    var streamsAudio = ordenarStreamsAudio(Array.isArray(d.streamsAudio) ? d.streamsAudio : []);

    registrarProveedorActivo("ytdlp", baseUrl, "Servidor propio (" + new URL(baseUrl).hostname + ")");

    return {
      id: d.id || videoId,
      titulo: d.titulo || d.title || ("Vídeo " + videoId),
      canal: d.canal || d.author || "YouTube",
      duracion: Number(d.duracion || d.duration) || 0,
      miniatura: miniaturaSegura(videoId, d.miniatura || d.thumbnail),
      urlOriginal: urlVideo,
      proveedor: "ytdlp",
      instancia: baseUrl,
      streamsMp4: streamsMp4,
      streamsAudio: streamsAudio,
      soportaMp3Directo: !!d.soportaMp3Directo,
      plantillaMp3Url: d.plantillaMp3Url || ""
    };
  }

  async function obtenerMetadatosOembed(videoId) {
    var urlVideo = "https://www.youtube.com/watch?v=" + videoId;
    var endpoints = [
      "https://noembed.com/embed?url=" + encodeURIComponent(urlVideo),
      "https://www.youtube.com/oembed?url=" + encodeURIComponent(urlVideo) + "&format=json"
    ];
    for (var i = 0; i < endpoints.length; i++) {
      try {
        var r = await fetchConTimeout(endpoints[i], {}, 6000);
        if (!r.ok) continue;
        var j = await r.json();
        if (j && j.title) {
          return {
            titulo: j.title,
            canal: j.author_name || "YouTube",
            miniatura: miniaturaSegura(videoId, j.thumbnail_url)
          };
        }
      } catch (e) { /* siguiente respaldo */ }
    }
    return {
      titulo: "Vídeo de YouTube (" + videoId + ")",
      canal: "YouTube",
      miniatura: miniaturaSegura(videoId, "")
    };
  }

  /**
   * Solicita una descarga directa a una instancia Cobalt (propia o pública).
   */
  async function solicitarDescargaCobalt(baseUrl, videoId, opciones) {
    opciones = opciones || {};
    var formato = opciones.formato === "mp3" ? "mp3" : "mp4";
    var calidad = String(opciones.calidad || "original");
    var body = {
      url: "https://www.youtube.com/watch?v=" + videoId
    };

    if (formato === "mp3") {
      body.downloadMode = "audio";
      if (calidad === "original") {
        body.audioFormat = "best";
      } else {
        body.audioFormat = "mp3";
        var kbps = parseInt(calidad, 10) || 192;
        // Cobalt acepta 320, 256, 128, 96, 64, 8
        var admitidos = [320, 256, 128, 96, 64];
        var cercano = admitidos.reduce(function (prev, curr) {
          return Math.abs(curr - kbps) < Math.abs(prev - kbps) ? curr : prev;
        });
        body.audioBitrate = String(cercano);
      }
    } else {
      body.downloadMode = "auto";
      body.youtubeVideoCodec = "h264";
      body.videoQuality = calidad === "original" ? "max" : calidad.replace(/p$/i, "");
    }

    var resp = await fetchConTimeout(
      baseUrl + "/",
      {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      },
      15000
    );

    if (!resp.ok) {
      throw new Error("Cobalt HTTP " + resp.status);
    }
    var data = await resp.json();
    if (!data || data.status === "error" || !data.url) {
      var codigo = data && data.error && data.error.code ? data.error.code : "cobalt_error";
      throw new Error("Cobalt rechazó la solicitud (" + codigo + ")");
    }
    registrarProveedorActivo("cobalt", baseUrl, "Cobalt (" + new URL(baseUrl).hostname + ")");
    return {
      url: data.url,
      nombreSugerido: data.filename || "",
      proveedor: "cobalt"
    };
  }

  /**
   * Construye un objeto VideoNormalizado para el modo Cobalt propio usando oEmbed + calidades estándar.
   */
  async function obtenerVideoCobaltPropio(baseUrl, videoId) {
    var meta = await obtenerMetadatosOembed(videoId);
    registrarProveedorActivo("cobalt", baseUrl, "Cobalt propio (" + new URL(baseUrl).hostname + ")");

    var resoluciones = [2160, 1440, 1080, 720, 480, 360, 240];
    var streamsMp4 = resoluciones.map(function (h) {
      return {
        calidad: h + "p",
        altura: h,
        fps: 30,
        bitrate: 0,
        tamano: 0,
        tieneAudio: true,
        mime: "video/mp4",
        url: "",
        viaCobalt: true
      };
    });

    return {
      id: videoId,
      titulo: meta.titulo,
      canal: meta.canal,
      duracion: 0,
      miniatura: meta.miniatura,
      urlOriginal: "https://www.youtube.com/watch?v=" + videoId,
      proveedor: "cobalt",
      instancia: baseUrl,
      streamsMp4: streamsMp4,
      streamsAudio: [
        {
          calidad: "original",
          etiqueta: "Audio original (vía Cobalt)",
          bitrate: 0,
          ext: "m4a",
          mime: "audio/mp4",
          tamano: 0,
          url: "",
          viaCobalt: true
        }
      ],
      soportaMp3Directo: true,
      soportaCobaltDirecto: true,
      plantillaMp3Url: ""
    };
  }

  /**
   * Obtiene la información completa y streams de un vídeo con failover automático.
   */
  async function obtenerInfoVideo(videoId, opciones) {
    opciones = opciones || {};
    if (!opciones.forzar && cacheVideos[videoId]) {
      return cacheVideos[videoId];
    }

    var config = leerConfigServidor();
    var errores = [];

    // 1. Servidor propio si está configurado
    if (config.modo !== "auto" && config.url) {
      try {
        var resPropio = null;
        if (config.modo === "ytdlp") {
          resPropio = await obtenerVideoYtDlpPropio(config.url, videoId);
        } else if (config.modo === "cobalt") {
          resPropio = await obtenerVideoCobaltPropio(config.url, videoId);
        } else if (config.modo === "piped") {
          resPropio = await obtenerVideoPiped(config.url, videoId);
        } else if (config.modo === "invidious") {
          resPropio = await obtenerVideoInvidious(config.url, videoId);
        }
        if (resPropio) {
          cacheVideos[videoId] = resPropio;
          return resPropio;
        }
      } catch (errPropio) {
        errores.push("Servidor propio: " + errPropio.message);
      }
    }

    // 2. Instancias públicas Piped
    for (var i = 0; i < INSTANCIAS_PIPED_PUBLICAS.length; i++) {
      var instPiped = INSTANCIAS_PIPED_PUBLICAS[i];
      try {
        var resPiped = await obtenerVideoPiped(instPiped, videoId);
        cacheVideos[videoId] = resPiped;
        return resPiped;
      } catch (ePiped) {
        errores.push(instPiped + ": " + ePiped.message);
      }
    }

    // 3. Instancias públicas Invidious
    for (var j = 0; j < INSTANCIAS_INVIDIOUS_PUBLICAS.length; j++) {
      var instInv = INSTANCIAS_INVIDIOUS_PUBLICAS[j];
      try {
        var resInv = await obtenerVideoInvidious(instInv, videoId);
        cacheVideos[videoId] = resInv;
        return resInv;
      } catch (eInv) {
        errores.push(instInv + ": " + eInv.message);
      }
    }

    // 4. Respaldo Cobalt público + oEmbed si ninguna instancia Piped/Invidious respondió
    try {
      var meta = await obtenerMetadatosOembed(videoId);
      // Probar si alguna instancia pública Cobalt responde
      for (var k = 0; k < INSTANCIAS_COBALT_PUBLICAS.length; k++) {
        var instCob = INSTANCIAS_COBALT_PUBLICAS[k];
        try {
          var prueba = await solicitarDescargaCobalt(instCob, videoId, { formato: "mp4", calidad: "720p" });
          if (prueba && prueba.url) {
            var resCob = await obtenerVideoCobaltPropio(instCob, videoId);
            resCob.titulo = meta.titulo;
            resCob.canal = meta.canal;
            resCob.miniatura = meta.miniatura;
            cacheVideos[videoId] = resCob;
            return resCob;
          }
        } catch (eCob) {
          errores.push(instCob + ": " + eCob.message);
        }
      }
    } catch (eMeta) { /* continuar hacia error final */ }

    var errFinal = new Error(
      "Ninguna instancia pública pudo extraer el vídeo ahora mismo (posible bloqueo temporal anti-bot de YouTube). " +
      "Reintenta en unos segundos o configura un servidor propio en «Servidor e instancias»."
    );
    errFinal.detalles = errores;
    throw errFinal;
  }

  // ---------- Playlists paginadas (>100 vídeos) ----------

  function normalizarItemsPiped(lista, indiceInicio) {
    var items = [];
    var idx = indiceInicio || 1;
    (lista || []).forEach(function (it) {
      var vid = global.DUtilsYtUrls ? global.DUtilsYtUrls.extraerVideoIdFlexible(it.url) : null;
      if (!vid) return;
      items.push({
        indice: idx++,
        id: vid,
        titulo: it.title || ("Vídeo #" + (idx - 1)),
        canal: it.uploaderName || "YouTube",
        duracion: Number(it.duration) || 0,
        miniatura: miniaturaSegura(vid, it.thumbnail)
      });
    });
    return items;
  }

  async function obtenerPlaylistPiped(baseUrl, playlistId) {
    var resp = await fetchConTimeout(baseUrl + "/playlists/" + encodeURIComponent(playlistId));
    if (!resp.ok) throw new Error("Piped playlist HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error || !Array.isArray(d.relatedStreams)) {
      throw new Error((d && d.message) || "Playlist no disponible en Piped");
    }

    var items = normalizarItemsPiped(d.relatedStreams, 1);
    registrarProveedorActivo("piped", baseUrl, "Piped (" + new URL(baseUrl).hostname + ")");

    return {
      id: playlistId,
      titulo: d.name || ("Playlist " + playlistId),
      canal: d.uploader || "YouTube",
      miniatura: d.thumbnailUrl || (items[0] ? items[0].miniatura : ""),
      totalEstimado: Math.max(Number(d.videos) || 0, items.length),
      items: items,
      proveedor: "piped",
      instancia: baseUrl,
      siguientePagina: d.nextpage || null,
      paginaActual: 1,
      hayMas: !!d.nextpage
    };
  }

  async function obtenerPlaylistInvidious(baseUrl, playlistId, pagina) {
    var numPag = pagina || 1;
    var resp = await fetchConTimeout(
      baseUrl + "/api/v1/playlists/" + encodeURIComponent(playlistId) + "?page=" + numPag
    );
    if (!resp.ok) throw new Error("Invidious playlist HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error || !Array.isArray(d.videos)) {
      throw new Error((d && d.error) || "Playlist no disponible en Invidious");
    }

    var offset = (numPag - 1) * 100;
    var items = [];
    d.videos.forEach(function (v, idx) {
      if (!v || !v.videoId) return;
      var thumb = "";
      if (Array.isArray(v.videoThumbnails) && v.videoThumbnails.length) {
        thumb = (v.videoThumbnails.find(function (t) { return t.quality === "medium"; }) || v.videoThumbnails[0]).url || "";
      }
      items.push({
        indice: offset + idx + 1,
        id: v.videoId,
        titulo: v.title || ("Vídeo #" + (offset + idx + 1)),
        canal: v.author || d.author || "YouTube",
        duracion: Number(v.lengthSeconds) || 0,
        miniatura: miniaturaSegura(v.videoId, thumb)
      });
    });

    var totalEstimado = Math.max(Number(d.videoCount) || 0, offset + items.length);
    var hayMas = items.length > 0 && (offset + items.length) < totalEstimado;

    registrarProveedorActivo("invidious", baseUrl, "Invidious (" + new URL(baseUrl).hostname + ")");

    return {
      id: playlistId,
      titulo: d.title || ("Playlist " + playlistId),
      canal: d.author || "YouTube",
      miniatura: items[0] ? items[0].miniatura : "",
      totalEstimado: totalEstimado,
      items: items,
      proveedor: "invidious",
      instancia: baseUrl,
      siguientePagina: hayMas ? (numPag + 1) : null,
      paginaActual: numPag,
      hayMas: hayMas
    };
  }

  async function obtenerPlaylistYtDlpPropio(baseUrl, playlistId, pagina) {
    var numPag = pagina || 1;
    var urlPl = "https://www.youtube.com/playlist?list=" + playlistId;
    var resp = await fetchConTimeout(
      baseUrl + "/api/playlist?url=" + encodeURIComponent(urlPl) + "&pagina=" + numPag + "&tamano=100",
      {},
      20000
    );
    if (!resp.ok) throw new Error("Servidor propio playlist HTTP " + resp.status);
    var d = await resp.json();
    if (!d || d.error || !Array.isArray(d.items)) {
      throw new Error((d && d.error) || "Playlist no disponible en servidor propio");
    }

    var offset = (numPag - 1) * 100;
    var items = d.items.map(function (it, idx) {
      return {
        indice: it.indice || (offset + idx + 1),
        id: it.id,
        titulo: it.titulo || it.title || ("Vídeo #" + (offset + idx + 1)),
        canal: it.canal || it.author || d.canal || "YouTube",
        duracion: Number(it.duracion || it.duration) || 0,
        miniatura: miniaturaSegura(it.id, it.miniatura || it.thumbnail)
      };
    });

    registrarProveedorActivo("ytdlp", baseUrl, "Servidor propio (" + new URL(baseUrl).hostname + ")");

    return {
      id: d.id || playlistId,
      titulo: d.titulo || d.title || ("Playlist " + playlistId),
      canal: d.canal || d.author || "YouTube",
      miniatura: items[0] ? items[0].miniatura : "",
      totalEstimado: Math.max(Number(d.total) || 0, offset + items.length),
      items: items,
      proveedor: "ytdlp",
      instancia: baseUrl,
      siguientePagina: d.hayMas ? (numPag + 1) : null,
      paginaActual: numPag,
      hayMas: !!d.hayMas
    };
  }

  /**
   * Carga la primera página de una playlist con failover automático.
   */
  async function obtenerPlaylist(playlistId) {
    var config = leerConfigServidor();
    var errores = [];

    if (config.modo !== "auto" && config.url) {
      try {
        if (config.modo === "ytdlp") {
          return await obtenerPlaylistYtDlpPropio(config.url, playlistId, 1);
        }
        if (config.modo === "piped") {
          return await obtenerPlaylistPiped(config.url, playlistId);
        }
        if (config.modo === "invidious") {
          return await obtenerPlaylistInvidious(config.url, playlistId, 1);
        }
      } catch (ePropio) {
        errores.push("Servidor propio: " + ePropio.message);
      }
    }

    for (var i = 0; i < INSTANCIAS_PIPED_PUBLICAS.length; i++) {
      try {
        return await obtenerPlaylistPiped(INSTANCIAS_PIPED_PUBLICAS[i], playlistId);
      } catch (eP) {
        errores.push(INSTANCIAS_PIPED_PUBLICAS[i] + ": " + eP.message);
      }
    }

    for (var j = 0; j < INSTANCIAS_INVIDIOUS_PUBLICAS.length; j++) {
      try {
        return await obtenerPlaylistInvidious(INSTANCIAS_INVIDIOUS_PUBLICAS[j], playlistId, 1);
      } catch (eI) {
        errores.push(INSTANCIAS_INVIDIOUS_PUBLICAS[j] + ": " + eI.message);
      }
    }

    var err = new Error(
      "No se pudo cargar la playlist desde las instancias públicas. " +
      "Asegúrate de que la lista sea pública o no listada (no privada) o configura un servidor propio en los ajustes."
    );
    err.detalles = errores;
    throw err;
  }

  /**
   * Carga la siguiente página de una playlist ya abierta (>100 vídeos).
   */
  async function cargarSiguientePaginaPlaylist(playlist) {
    if (!playlist || !playlist.hayMas || !playlist.siguientePagina) {
      return { nuevos: [], hayMas: false };
    }

    if (playlist.proveedor === "piped") {
      var resp = await fetchConTimeout(
        playlist.instancia + "/nextpage/playlists/" + encodeURIComponent(playlist.id) +
        "?nextpage=" + encodeURIComponent(playlist.siguientePagina)
      );
      if (!resp.ok) throw new Error("Piped siguiente página HTTP " + resp.status);
      var d = await resp.json();
      var nuevos = normalizarItemsPiped(d.relatedStreams || [], playlist.items.length + 1);
      playlist.items = playlist.items.concat(nuevos);
      playlist.siguientePagina = d.nextpage || null;
      playlist.hayMas = !!d.nextpage && nuevos.length > 0;
      playlist.totalEstimado = Math.max(playlist.totalEstimado, playlist.items.length);
      return { nuevos: nuevos, hayMas: playlist.hayMas };
    }

    if (playlist.proveedor === "invidious") {
      var pag = await obtenerPlaylistInvidious(playlist.instancia, playlist.id, playlist.siguientePagina);
      var inicio = playlist.items.length + 1;
      pag.items.forEach(function (it, idx) { it.indice = inicio + idx; });
      playlist.items = playlist.items.concat(pag.items);
      playlist.paginaActual = pag.paginaActual;
      playlist.siguientePagina = pag.siguientePagina;
      playlist.hayMas = pag.hayMas;
      playlist.totalEstimado = Math.max(playlist.totalEstimado, pag.totalEstimado, playlist.items.length);
      return { nuevos: pag.items, hayMas: playlist.hayMas };
    }

    if (playlist.proveedor === "ytdlp") {
      var pagPropio = await obtenerPlaylistYtDlpPropio(playlist.instancia, playlist.id, playlist.siguientePagina);
      var inicioP = playlist.items.length + 1;
      pagPropio.items.forEach(function (it, idx) { it.indice = inicioP + idx; });
      playlist.items = playlist.items.concat(pagPropio.items);
      playlist.paginaActual = pagPropio.paginaActual;
      playlist.siguientePagina = pagPropio.siguientePagina;
      playlist.hayMas = pagPropio.hayMas;
      playlist.totalEstimado = Math.max(playlist.totalEstimado, pagPropio.totalEstimado, playlist.items.length);
      return { nuevos: pagPropio.items, hayMas: playlist.hayMas };
    }

    playlist.hayMas = false;
    return { nuevos: [], hayMas: false };
  }

  /**
   * Prueba la conectividad del servidor personalizado configurado por el usuario.
   */
  async function probarServidorPropio(modo, url) {
    var base = limpiarBaseUrl(url);
    if (modo === "auto") {
      return { ok: true, mensaje: "Modo automático con instancias públicas activo." };
    }
    if (!base || !/^https?:\/\//i.test(base)) {
      return { ok: false, mensaje: "Introduce una URL válida con http:// o https://." };
    }

    try {
      // Vídeo de prueba oficial de YouTube ("Me at the zoo")
      var idPrueba = "jNQXAC9IVRw";
      if (modo === "piped") {
        await obtenerVideoPiped(base, idPrueba);
      } else if (modo === "invidious") {
        await obtenerVideoInvidious(base, idPrueba);
      } else if (modo === "ytdlp") {
        await obtenerVideoYtDlpPropio(base, idPrueba);
      } else if (modo === "cobalt") {
        await solicitarDescargaCobalt(base, idPrueba, { formato: "mp4", calidad: "360p" });
      }
      return { ok: true, mensaje: "Conexión verificada correctamente con " + base + "." };
    } catch (e) {
      return { ok: false, mensaje: "No se pudo verificar el servidor: " + e.message };
    }
  }

  function limpiarCache() {
    cacheVideos = Object.create(null);
  }

  global.DUtilsYtApi = {
    leerConfigServidor: leerConfigServidor,
    guardarConfigServidor: guardarConfigServidor,
    obtenerProveedorActivo: obtenerProveedorActivo,
    obtenerInfoVideo: obtenerInfoVideo,
    obtenerPlaylist: obtenerPlaylist,
    cargarSiguientePaginaPlaylist: cargarSiguientePaginaPlaylist,
    solicitarDescargaCobalt: solicitarDescargaCobalt,
    probarServidorPropio: probarServidorPropio,
    limpiarCache: limpiarCache
  };
})(window);
