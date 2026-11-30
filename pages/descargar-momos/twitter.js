/* =========================================================
   D-Utils · Descargar momos · Módulo Twitter / X (twitter.js)
   Validación de URLs, extracción vía vxtwitter/fxtwitter y calidades
   ========================================================= */
(function () {
  "use strict";

  window.DUtilsTwitter = {
    id: "twitter",
    nombre: "Twitter / X",
    iconoBoton: "red-x",
    placeholder: "Pega el enlace del tweet / momo (ej. https://x.com/usuario/status/123456789...)",

    /**
     * Valida si una URL corresponde a un post/tweet de Twitter o X
     * @param {string} url - URL ingresada
     * @returns {{ valido: boolean, tweetId: string|null, urlNormalizada: string, error?: string }}
     */
    validarUrl: function (url) {
      if (!url || typeof url !== "string") {
        return { valido: false, tweetId: null, urlNormalizada: "", error: "Introduce un enlace de Twitter o X." };
      }
      var limpia = (window.DUtilsDescargaComun && window.DUtilsDescargaComun.limpiarUrl)
        ? window.DUtilsDescargaComun.limpiarUrl(url)
        : url.trim();

      // Expresión regular que captura status con o sin usuario, en dominios twitter.com, x.com, fixupx, etc.
      var regex = /https?:\/\/(?:(?:www\.|mobile\.)?(?:twitter\.com|x\.com|fixupx\.com|vxtwitter\.com|fxtwitter\.com))\/(?:(?:[a-zA-Z0-9_]+)\/)?status\/(\d+)/i;
      var match = limpia.match(regex);

      if (!match || !match[1]) {
        return {
          valido: false,
          tweetId: null,
          urlNormalizada: limpia,
          error: "El formato de URL no es un enlace válido de Twitter/X. Ejemplo: https://x.com/nombre/status/123456789"
        };
      }

      return {
        valido: true,
        tweetId: match[1],
        urlNormalizada: limpia
      };
    },

    /**
     * Obtiene los medios multimedia (video, fotos, gifs, audio, carátula) del tweet
     * @param {string} url - URL del tweet
     * @returns {Promise<Object>} Datos del medio con carátula y calidades
     */
    obtenerMedios: function (url) {
      var self = this;
      var validacion = this.validarUrl(url);
      if (!validacion.valido) {
        return Promise.reject(new Error(validacion.error));
      }

      var tweetId = validacion.tweetId;
      var apiUrlVx = "https://api.vxtwitter.com/Twitter/status/" + tweetId;

      return fetch(apiUrlVx, { mode: "cors" })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (data) {
          if (!data || data.hasMedia === false) {
            throw new Error("No media");
          }
          return self.procesarDatosVx(data, tweetId, validacion.urlNormalizada);
        })
        .catch(function () {
          // Intento 2: Probar endpoint de FixTweet
          var apiUrlFx = "https://api.fxtwitter.com/i/status/" + tweetId;
          return fetch(apiUrlFx, { mode: "cors" })
            .then(function (res) {
              if (!res.ok) throw new Error("HTTP " + res.status);
              return res.json();
            })
            .then(function (dataFx) {
              if (dataFx && dataFx.code === 200 && dataFx.tweet) {
                return self.procesarDatosFx(dataFx.tweet, tweetId, validacion.urlNormalizada);
              }
              throw new Error("FixTweet no retornó medios");
            })
            .catch(function () {
              // Intento 3: Generar opciones directas de alta velocidad (sin páginas externas)
              return self.generarOpcionesDirectas(tweetId, validacion.urlNormalizada);
            });
        });
    },

    /**
     * Construye la respuesta normalizada de Twitter/X para respuestas vxTwitter y FixTweet
     */
    normalizarTweetAMedio: function (cfg) {
      var tweetId = cfg.tweetId;
      var opciones = [];
      var caratula = "";
      var tipoPrincipal = "video";

      if (cfg.videos && cfg.videos.length > 0) {
        var v = cfg.videos[0];
        tipoPrincipal = v.tipo === "gif" ? "gif" : "video";
        caratula = v.caratula || ("https://d.fxtwitter.com/i/status/" + tweetId + ".jpg");

        opciones.push({
          id: "video_hd",
          etiqueta: tipoPrincipal === "gif" ? "Descargar GIF (MP4)" : "Descargar Vídeo (HD MP4)",
          formato: "MP4",
          resolucion: v.ancho ? (v.ancho + "x" + v.alto) : "1080p / 720p HD",
          url: v.url,
          nombreSugerido: "twitter_" + tweetId + (tipoPrincipal === "gif" ? "_gif.mp4" : "_hd.mp4"),
          esPrimario: true,
          icono: "descarga"
        });

        if (tipoPrincipal !== "gif") {
          opciones.push({
            id: "audio_mp3",
            etiqueta: "Descargar Pista de Audio (MP3)",
            formato: "MP3",
            resolucion: "Audio Original",
            url: v.url,
            nombreSugerido: "twitter_" + tweetId + "_audio.mp3",
            esPrimario: false,
            icono: "musica"
          });
        }

        opciones.push({
          id: "caratula_jpg",
          etiqueta: "Descargar Carátula (HD JPG)",
          formato: "JPG",
          resolucion: "Miniatura Original",
          url: caratula,
          nombreSugerido: "twitter_" + tweetId + "_caratula.jpg",
          esPrimario: false,
          icono: "imagen"
        });
      } else if (cfg.photos && cfg.photos.length > 0) {
        tipoPrincipal = "imagen";
        caratula = cfg.photos[0].url || "";

        cfg.photos.forEach(function (f, idx) {
          opciones.push({
            id: "foto_" + (idx + 1),
            etiqueta: cfg.photos.length > 1 ? ("Descargar Imagen #" + (idx + 1) + " (HD)") : "Descargar Imagen (HD JPG)",
            formato: "JPG",
            resolucion: f.ancho ? (f.ancho + "x" + f.alto) : "Alta Resolución",
            url: f.url,
            nombreSugerido: "twitter_" + tweetId + "_img" + (idx + 1) + ".jpg",
            esPrimario: idx === 0,
            icono: "imagen"
          });
        });
      } else if (cfg.permitirFallbackDirecto) {
        return this.generarOpcionesDirectas(tweetId, cfg.urlOriginal);
      }

      return {
        red: "twitter",
        id: tweetId,
        titulo: cfg.texto || "Momo de Twitter / X",
        tipo: tipoPrincipal,
        autor: cfg.autor,
        fecha: cfg.fecha || "Reciente",
        caratula: caratula,
        previewUrl: (opciones[0] && opciones[0].url) || "",
        opciones: opciones,
        urlOriginal: cfg.urlOriginal
      };
    },

    /**
     * Procesa la respuesta de vxTwitter
     */
    procesarDatosVx: function (data, tweetId, urlOriginal) {
      var mediosExt = Array.isArray(data.media_extended) ? data.media_extended : [];
      var mediosUrls = Array.isArray(data.mediaURLs) ? data.mediaURLs : [];

      var videos = mediosExt
        .filter(function (m) { return m.type === "video" || m.type === "gif"; })
        .map(function (v) {
          return {
            url: v.url,
            tipo: v.type,
            ancho: v.size && v.size.width,
            alto: v.size && v.size.height,
            caratula: v.thumbnail_url || (v.size && v.size.thumbnail_url) || ""
          };
        });

      var photos = mediosExt
        .filter(function (m) { return m.type === "image"; })
        .map(function (f) {
          return {
            url: f.url,
            ancho: f.size && f.size.width,
            alto: f.size && f.size.height
          };
        });

      if (photos.length === 0 && mediosUrls.length > 0) {
        photos = mediosUrls.map(function (u) { return { url: u }; });
      }

      return this.normalizarTweetAMedio({
        tweetId: tweetId,
        urlOriginal: urlOriginal,
        autor: {
          nombre: data.user_name || "Usuario de X",
          handle: data.user_screen_name ? "@" + data.user_screen_name : "@usuario",
          avatar: data.user_profile_image_url || ""
        },
        texto: data.text,
        fecha: data.date,
        videos: videos,
        photos: photos,
        permitirFallbackDirecto: false
      });
    },

    /**
     * Procesa la respuesta de FixTweet
     */
    procesarDatosFx: function (tweet, tweetId, urlOriginal) {
      var videosRaw = (tweet.media && Array.isArray(tweet.media.videos)) ? tweet.media.videos : [];
      var photosRaw = (tweet.media && Array.isArray(tweet.media.photos)) ? tweet.media.photos : [];

      return this.normalizarTweetAMedio({
        tweetId: tweetId,
        urlOriginal: urlOriginal,
        autor: {
          nombre: (tweet.author && tweet.author.name) || "Usuario de X",
          handle: (tweet.author && tweet.author.screen_name) ? "@" + tweet.author.screen_name : "@usuario",
          avatar: (tweet.author && tweet.author.avatar_url) || ""
        },
        texto: tweet.text,
        fecha: tweet.created_at,
        videos: videosRaw.map(function (v) {
          return { url: v.url, tipo: v.type, ancho: v.width, alto: v.height, caratula: v.thumbnail_url || "" };
        }),
        photos: photosRaw.map(function (p) {
          return { url: p.url, ancho: p.width, alto: p.height };
        }),
        permitirFallbackDirecto: true
      });
    },

    /**
     * Generador de opciones directas con fallback a stream de FixTweet
     * (Garantiza descarga directa sin redirigir al usuario fuera de la web)
     */
    generarOpcionesDirectas: function (tweetId, urlOriginal) {
      var directVideoUrl = "https://d.fxtwitter.com/i/status/" + tweetId + ".mp4";
      var directCoverUrl = "https://d.fxtwitter.com/i/status/" + tweetId + ".jpg";

      return {
        red: "twitter",
        id: tweetId,
        titulo: "Publicación de Twitter / X #" + tweetId,
        tipo: "video",
        autor: {
          nombre: "Twitter / X Creator",
          handle: "@status_" + tweetId,
          avatar: ""
        },
        fecha: "Disponible",
        caratula: directCoverUrl,
        previewUrl: directVideoUrl,
        opciones: [
          {
            id: "video_hd",
            etiqueta: "Descargar Vídeo (HD MP4)",
            formato: "MP4",
            resolucion: "1080p / 720p HD",
            url: directVideoUrl,
            nombreSugerido: "twitter_" + tweetId + "_hd.mp4",
            esPrimario: true,
            icono: "descarga"
          },
          {
            id: "audio_mp3",
            etiqueta: "Descargar Pista de Audio (MP3)",
            formato: "MP3",
            resolucion: "Pista de audio",
            url: directVideoUrl,
            nombreSugerido: "twitter_" + tweetId + "_audio.mp3",
            esPrimario: false,
            icono: "musica"
          },
          {
            id: "caratula_hd",
            etiqueta: "Descargar Carátula (HD JPG)",
            formato: "JPG",
            resolucion: "Miniatura Original",
            url: directCoverUrl,
            nombreSugerido: "twitter_" + tweetId + "_caratula.jpg",
            esPrimario: false,
            icono: "imagen"
          }
        ],
        urlOriginal: urlOriginal
      };
    }
  };
})();
