/* =========================================================
   D-Utils · YouTube Downloader · Parser y validador de URLs
   Soporta múltiples enlaces de vídeo y una playlist a la vez
   ========================================================= */
(function (global) {
  "use strict";

  var REGEX_ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;
  var REGEX_ID_PLAYLIST = /^[A-Za-z0-9_-]{10,}$/;

  /**
   * Comprueba si el host corresponde a un dominio válido de YouTube.
   */
  function esHostYoutube(host) {
    var h = String(host || "").toLowerCase().replace(/^www\./, "");
    return (
      h === "youtube.com" ||
      h === "m.youtube.com" ||
      h === "music.youtube.com" ||
      h === "youtube-nocookie.com" ||
      h === "youtu.be"
    );
  }

  /**
   * Normaliza un texto candidato a URL añadiendo protocolo si falta.
   */
  function normalizarCandidato(crudo) {
    var texto = String(crudo || "").trim();
    if (!texto) return "";
    // Quitar signos envolventes habituales al copiar listas (<url>, "url", url,)
    texto = texto.replace(/^[<("']+|[>)"',;]+$/g, "").trim();
    if (!texto) return "";
    if (!/^https?:\/\//i.test(texto)) {
      if (/^(?:(?:www\.|m\.|music\.)?youtube\.com|youtu\.be)\//i.test(texto)) {
        texto = "https://" + texto;
      } else {
        return "";
      }
    }
    return texto;
  }

  /**
   * Analiza una única URL de YouTube y extrae videoId y/o playlistId.
   * @param {string} urlCruda
   * @returns {{ valido: boolean, tipo: "video"|"playlist"|null, videoId: string|null, playlistId: string|null, esMixAutomatico: boolean, urlCanon: string, urlOriginal: string, error?: string }}
   */
  function analizarUrl(urlCruda) {
    var normal = normalizarCandidato(urlCruda);
    if (!normal) {
      return {
        valido: false,
        tipo: null,
        videoId: null,
        playlistId: null,
        esMixAutomatico: false,
        urlCanon: "",
        urlOriginal: String(urlCruda || "").trim(),
        error: "Enlace no reconocido como URL de YouTube."
      };
    }

    var obj;
    try {
      obj = new URL(normal);
    } catch (e) {
      return {
        valido: false,
        tipo: null,
        videoId: null,
        playlistId: null,
        esMixAutomatico: false,
        urlCanon: "",
        urlOriginal: normal,
        error: "Formato de URL inválido."
      };
    }

    if (!esHostYoutube(obj.hostname)) {
      return {
        valido: false,
        tipo: null,
        videoId: null,
        playlistId: null,
        esMixAutomatico: false,
        urlCanon: "",
        urlOriginal: normal,
        error: "El enlace no pertenece a YouTube."
      };
    }

    var host = obj.hostname.toLowerCase().replace(/^www\./, "");
    var ruta = obj.pathname || "/";
    var partes = ruta.split("/").filter(Boolean);
    var videoId = null;
    var playlistId = obj.searchParams.get("list") || null;

    if (host === "youtu.be") {
      if (partes[0] && REGEX_ID_VIDEO.test(partes[0])) {
        videoId = partes[0];
      }
    } else {
      if (ruta === "/watch" || ruta === "/watch/") {
        var v = obj.searchParams.get("v");
        if (v && REGEX_ID_VIDEO.test(v)) videoId = v;
      } else if (
        partes.length >= 2 &&
        (partes[0] === "shorts" || partes[0] === "embed" || partes[0] === "live" || partes[0] === "v")
      ) {
        if (REGEX_ID_VIDEO.test(partes[1])) {
          videoId = partes[1];
        }
      }
    }

    if (playlistId && !REGEX_ID_PLAYLIST.test(playlistId)) {
      playlistId = null;
    }

    // Los Mix generados automáticamente por YouTube (RD...) no son playlists públicas estándar
    var esMixAutomatico = !!(playlistId && /^RD/i.test(playlistId));

    // Determinar tipo principal
    var esRutaPlaylist = ruta.indexOf("/playlist") === 0;
    if (esRutaPlaylist && playlistId) {
      return {
        valido: true,
        tipo: "playlist",
        videoId: null,
        playlistId: playlistId,
        esMixAutomatico: esMixAutomatico,
        urlCanon: "https://www.youtube.com/playlist?list=" + playlistId,
        urlOriginal: normal
      };
    }

    if (videoId) {
      return {
        valido: true,
        tipo: "video",
        videoId: videoId,
        playlistId: esMixAutomatico ? null : playlistId,
        esMixAutomatico: esMixAutomatico,
        urlCanon: "https://www.youtube.com/watch?v=" + videoId,
        urlOriginal: normal
      };
    }

    if (playlistId) {
      return {
        valido: true,
        tipo: "playlist",
        videoId: null,
        playlistId: playlistId,
        esMixAutomatico: esMixAutomatico,
        urlCanon: "https://www.youtube.com/playlist?list=" + playlistId,
        urlOriginal: normal
      };
    }

    return {
      valido: false,
      tipo: null,
      videoId: null,
      playlistId: null,
      esMixAutomatico: false,
      urlCanon: "",
      urlOriginal: normal,
      error: "No se encontró un ID válido de vídeo o playlist en el enlace."
    };
  }

  /**
   * Extrae múltiples URLs desde un texto pegado (por líneas, espacios o comas).
   * Separa vídeos únicos, playlists únicas y fragmentos inválidos.
   * @param {string} texto
   */
  function extraerLoteDesdeTexto(texto) {
    var crudo = String(texto || "").trim();
    if (!crudo) {
      return { videos: [], playlists: [], invalidos: [], duplicados: 0 };
    }

    // Extraer tokens separados por saltos de línea, espacios o comas
    var tokens = crudo.split(/[\s,;]+/).map(function (t) { return t.trim(); }).filter(Boolean);
    var videos = [];
    var playlists = [];
    var invalidos = [];
    var vistosVideos = Object.create(null);
    var vistasPlaylists = Object.create(null);
    var duplicados = 0;

    for (var i = 0; i < tokens.length; i++) {
      var res = analizarUrl(tokens[i]);
      if (!res.valido) {
        invalidos.push(tokens[i]);
        continue;
      }
      if (res.tipo === "playlist") {
        if (vistasPlaylists[res.playlistId]) {
          duplicados++;
        } else {
          vistasPlaylists[res.playlistId] = true;
          playlists.push(res);
        }
      } else if (res.tipo === "video") {
        if (vistosVideos[res.videoId]) {
          duplicados++;
        } else {
          vistosVideos[res.videoId] = true;
          videos.push(res);
        }
      }
    }

    return {
      videos: videos,
      playlists: playlists,
      invalidos: invalidos,
      duplicados: duplicados
    };
  }

  /**
   * Construye la miniatura estándar fiable de YouTube para un videoId.
   */
  function miniaturaPorId(videoId, calidad) {
    if (!videoId) return "";
    var variante = calidad || "hqdefault";
    return "https://i.ytimg.com/vi/" + encodeURIComponent(videoId) + "/" + variante + ".jpg";
  }

  /**
   * Extrae un videoId a partir de una ruta relativa o absoluta (/watch?v=...)
   */
  function extraerVideoIdFlexible(valor) {
    if (!valor) return null;
    var s = String(valor).trim();
    if (REGEX_ID_VIDEO.test(s)) return s;
    var match = s.match(/(?:v=|\/vi\/|\/shorts\/|youtu\.be\/|\/embed\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  global.DUtilsYtUrls = {
    analizarUrl: analizarUrl,
    extraerLoteDesdeTexto: extraerLoteDesdeTexto,
    miniaturaPorId: miniaturaPorId,
    extraerVideoIdFlexible: extraerVideoIdFlexible
  };
})(window);
