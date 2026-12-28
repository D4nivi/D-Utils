/* =========================================================
   D-Utils · Catálogo de iconos UI y previsualizaciones
   Funciona 100% estático en GitHub Pages y disco local (file://)
   ========================================================= */
(function () {
  "use strict";

  var PREVIEWS_UTILIDADES = {
    "recortar": "Bob Esponja en espátula · Recortar imágenes",
    "simbolos": "Bob Esponja con diamante · Símbolos",
    "ruleta": "Bob Esponja con piruleta · Ruleta",
    "contador-palabras": "Bob Esponja en biblioteca · Contador de palabras",
    "comparador-textos": "Bob Esponja y Arenita · Comparador de textos",
    "ocr": "Nota de Bob Esponja · OCR",
    "indexator": "Apuntes de Bob Esponja · Indexator",
    "superscript": "Bob Esponja sonriendo · Superscript",
    "descargar-momos": "Meme de Bob Esponja · Descargar momos",
    "video-to-gif": "Bob Esponja viendo la tele · Vídeo a GIF",
    "image-to-webp": "Bob Esponja · Imagen a WebP",
    "audio-to-mp3": "Bob Esponja · Audio a MP3",
    "yt-downloader": "Bob Esponja · YouTube Downloader",
    "recortar-video": "Bob Esponja · Recortar y girar vídeo",
    "editor-imagenes": "Bob Esponja · Editor de imágenes",
    "estirar-video": "Bob Esponja · Estirar vídeo",
    "comprimir-video": "Bob Esponja · Comprimir vídeo",
    "cuadrar-imagenes": "Bob Esponja · Cuadrar imágenes",
    "en-construccion": {
      archivo: "en-construccion.webp",
      alt: "Utilidad en construcción"
    }
  };

  window.DUtilsIconos = {
    // Iconos de interfaz (UI)
    "sol":
      '<svg class="switch-icon switch-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="4"></circle>' +
        '<path d="M12 2v2"></path>' +
        '<path d="M12 20v2"></path>' +
        '<path d="m4.93 4.93 1.41 1.41"></path>' +
        '<path d="m17.66 17.66 1.41 1.41"></path>' +
        '<path d="M2 12h2"></path>' +
        '<path d="M20 12h2"></path>' +
        '<path d="m6.34 17.66-1.41 1.41"></path>' +
        '<path d="m19.07 4.93-1.41 1.41"></path>' +
      '</svg>',

    "luna":
      '<svg class="switch-icon switch-icon-moon" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">' +
        '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>' +
      '</svg>',

    "sonido":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
        '<path class="sound-waves" d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>' +
        '<path class="sound-waves" d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' +
      '</svg>',

    "cursorMano":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/>' +
        '<path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/>' +
        '<path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/>' +
        '<path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>' +
      '</svg>',

    // Iconos de la radio integrada
    "radioPlay":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<polygon points="7 5 19 12 7 19 7 5"/>' +
      '</svg>',

    "radioPause":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<rect x="6" y="5" width="4" height="14" rx="1"/>' +
        '<rect x="14" y="5" width="4" height="14" rx="1"/>' +
      '</svg>',

    "radioPrev":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/>' +
      '</svg>',

    "radioNext":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="m6 18 8.5-6L6 6v12zM16 6v12h2V6h-2z"/>' +
      '</svg>',

    "radioMute":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
        '<line x1="23" y1="9" x2="17" y2="15"></line>' +
        '<line x1="17" y1="9" x2="23" y2="15"></line>' +
      '</svg>',

    "radioCola":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="3" y1="6" x2="15" y2="6"></line>' +
        '<line x1="3" y1="12" x2="15" y2="12"></line>' +
        '<line x1="3" y1="18" x2="11" y2="18"></line>' +
        '<path d="M18 18V9l4-1"></path>' +
        '<circle cx="16.5" cy="18" r="1.5" fill="currentColor" stroke="none"></circle>' +
      '</svg>',

    "radioRepetir":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="17 1 21 5 17 9"></polyline>' +
        '<path d="M3 11V9a4 4 0 0 1 4-4h14"></path>' +
        '<polyline points="7 23 3 19 7 15"></polyline>' +
        '<path d="M21 13v2a4 4 0 0 1-4 4H3"></path>' +
      '</svg>',

    "radioAleatorio":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="16 3 21 3 21 8"></polyline>' +
        '<line x1="4" y1="20" x2="21" y2="3"></line>' +
        '<polyline points="21 16 21 21 16 21"></polyline>' +
        '<line x1="15" y1="15" x2="21" y2="21"></line>' +
        '<line x1="4" y1="4" x2="9" y2="9"></line>' +
      '</svg>',

    "chevronAbajo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="6 9 12 15 18 9"/>' +
      '</svg>',

    // Iconos de acciones para herramientas
    "pegar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>' +
        '<rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>' +
      '</svg>',

    "subir":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
        '<polyline points="17 8 12 3 7 8"/>' +
        '<line x1="12" y1="3" x2="12" y2="15"/>' +
      '</svg>',

    "copiar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>' +
        '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
      '</svg>',

    "borrar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="3 6 5 6 21 6"/>' +
        '<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' +
        '<line x1="10" y1="11" x2="10" y2="17"/>' +
        '<line x1="14" y1="11" x2="14" y2="17"/>' +
      '</svg>',

    "reiniciar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>' +
        '<path d="M3 3v5h5"/>' +
      '</svg>',

    "reloj":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10"/>' +
        '<polyline points="12 6 12 12 16 14"/>' +
      '</svg>',

    "habla":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>' +
        '<path d="M19 10v2a7 7 0 0 1-14 0v-2"/>' +
        '<line x1="12" y1="19" x2="12" y2="22"/>' +
      '</svg>',

    "checkCirculo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10"/>' +
        '<polyline points="9 12 11 14 15 10"/>' +
      '</svg>',

    "enlaceExterno":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' +
        '<polyline points="15 3 21 3 21 9"/>' +
        '<line x1="10" y1="14" x2="21" y2="3"/>' +
      '</svg>',

    "escanear":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 7V5a2 2 0 0 1 2-2h2"/>' +
        '<path d="M17 3h2a2 2 0 0 1 2 2v2"/>' +
        '<path d="M21 17v2a2 2 0 0 1-2 2h-2"/>' +
        '<path d="M7 21H5a2 2 0 0 1-2-2v-2"/>' +
        '<line x1="7" y1="12" x2="17" y2="12"/>' +
      '</svg>',

    "ordenar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M11 5h10M11 9h7M11 13h4"/>' +
        '<path d="M3 17l3 3 3-3"/>' +
        '<path d="M6 18V4"/>' +
      '</svg>',

    "mas":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="12" y1="5" x2="12" y2="19"/>' +
        '<line x1="5" y1="12" x2="19" y2="12"/>' +
      '</svg>',

    "girar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19"/>' +
      '</svg>',

    "trofeo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>' +
        '<path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>' +
        '<path d="M4 22h16"/>' +
        '<path d="M10 14.66V17c0 .55-.45 1-1 1H7v4h10v-4h-2c-.55 0-1-.45-1-1v-2.34"/>' +
        '<path d="M6 4h12v5a6 6 0 0 1-12 0V4z"/>' +
      '</svg>',

    "cerrar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="18" y1="6" x2="6" y2="18"/>' +
        '<line x1="6" y1="6" x2="18" y2="18"/>' +
      '</svg>',

    "marcadorRuleta":
      '<svg viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<polygon points="3,2 21,2 12,26" fill="var(--accent-sec)" stroke="rgba(255,255,255,0.7)" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<circle cx="12" cy="8" r="3" fill="#ffffff"/>' +
      '</svg>',

    "descarga":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
        '<polyline points="7 10 12 15 17 10"/>' +
        '<line x1="12" y1="15" x2="12" y2="3"/>' +
      '</svg>',

    "red-x":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>' +
      '</svg>',

    "red-instagram":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="none"/>' +
        '<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" fill="none"/>' +
        '<circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none"/>' +
      '</svg>',

    "red-tiktok":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.49 6.27 6.27 0 0 0 1.86-4.49V8.78a8.18 8.18 0 0 0 3.91 1z"/>' +
      '</svg>',

    "video":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polygon points="23 7 16 12 23 17 23 7" fill="none"/>' +
        '<rect x="1" y="5" width="15" height="14" rx="2" ry="2" fill="none"/>' +
      '</svg>',

    "imagen":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" fill="none"/>' +
        '<circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" stroke="none"/>' +
        '<polyline points="21 15 16 10 5 21" fill="none"/>' +
      '</svg>',

    "musica":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 18V5l12-2v13" fill="none"/>' +
        '<circle cx="6" cy="18" r="3" fill="currentColor" stroke="none"/>' +
        '<circle cx="18" cy="16" r="3" fill="currentColor" stroke="none"/>' +
      '</svg>',

    "enlace":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>' +
        '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>' +
      '</svg>',

    "lupa":
      '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="11" cy="11" r="8"></circle>' +
        '<line x1="21" y1="21" x2="16.65" y2="16.65"></line>' +
      '</svg>',

    "chevronIzq":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="15 18 9 12 15 6"/>' +
      '</svg>',

    "chevronDer":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="9 18 15 12 9 6"/>' +
      '</svg>',

    "red-youtube":
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/>' +
      '</svg>',

    "playlist":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="3" y1="6" x2="15" y2="6"/>' +
        '<line x1="3" y1="12" x2="15" y2="12"/>' +
        '<line x1="3" y1="18" x2="11" y2="18"/>' +
        '<polygon points="16 14 22 17.5 16 21 16 14" fill="currentColor" stroke="none"/>' +
      '</svg>',

    "zip":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 8v13H3V8"/>' +
        '<path d="M1 3h22v5H1z"/>' +
        '<path d="M10 12h4"/>' +
        '<path d="M12 12v5"/>' +
      '</svg>',

    "ajustes":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="3"/>' +
        '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 .99-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51.99H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' +
      '</svg>',

    "tijeras":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="6" cy="6" r="3"/>' +
        '<circle cx="6" cy="18" r="3"/>' +
        '<line x1="20" y1="4" x2="8.12" y2="15.88"/>' +
        '<line x1="14.47" y1="14.48" x2="20" y2="20"/>' +
        '<line x1="8.12" y1="8.12" x2="12" y2="12"/>' +
      '</svg>',

    "rotarIzq":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>' +
        '<path d="M3 3v5h5"/>' +
      '</svg>',

    "rotarDer":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/>' +
        '<path d="M21 3v5h-5"/>' +
      '</svg>',

    // Iconos específicos del Editor de imágenes
    "reflejarH":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2 2"/>' +
        '<polygon points="8 7 3 12 8 17 8 7"/>' +
        '<polygon points="16 7 21 12 16 17 16 7"/>' +
      '</svg>',

    "voltearV":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="3" y1="12" x2="21" y2="12" stroke-dasharray="2 2"/>' +
        '<polygon points="7 8 12 3 17 8 7 8"/>' +
        '<polygon points="7 16 12 21 17 16 7 16"/>' +
      '</svg>',

    "redimensionar":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="15 3 21 3 21 9"/>' +
        '<polyline points="9 21 3 21 3 15"/>' +
        '<line x1="21" y1="3" x2="14" y2="10"/>' +
        '<line x1="3" y1="21" x2="10" y2="14"/>' +
      '</svg>',

    "recortarMarco":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M6 2v14a2 2 0 0 0 2 2h14"/>' +
        '<path d="M18 22V8a2 2 0 0 0-2-2H2"/>' +
      '</svg>',

    "candado":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="5" y="11" width="14" height="10" rx="2" ry="2"/>' +
        '<path d="M8 11V7a4 4 0 0 1 8 0v4"/>' +
      '</svg>',

    "candadoAbierto":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="5" y="11" width="14" height="10" rx="2" ry="2"/>' +
        '<path d="M8 11V7a4 4 0 0 1 7.46-2"/>' +
      '</svg>',

    "punteroSeleccion":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 4l7 16 2.5-6.5L20 11 4 4z"/>' +
      '</svg>',

    "rectangulo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="4" y="5" width="16" height="14" rx="1.5"/>' +
      '</svg>',

    "circulo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="8.5"/>' +
      '</svg>',

    "flecha":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="5" y1="19" x2="19" y2="5"/>' +
        '<polyline points="10 5 19 5 19 14"/>' +
      '</svg>',

    "lapiz":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 20h9"/>' +
        '<path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>' +
      '</svg>',

    "texto":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="4 7 4 4 20 4 20 7"/>' +
        '<line x1="9" y1="20" x2="15" y2="20"/>' +
        '<line x1="12" y1="4" x2="12" y2="20"/>' +
      '</svg>',

    "numeroCirculo":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9"/>' +
        '<path d="M10.5 9.5L12.5 8v8"/>' +
        '<line x1="10" y1="16" x2="14.5" y2="16"/>' +
      '</svg>',

    "deshacer":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 14L4 9l5-5"/>' +
        '<path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>' +
      '</svg>',

    "rehacer":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M15 14l5-5-5-5"/>' +
        '<path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>' +
      '</svg>',

    "zoomMas":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="11" cy="11" r="7"/>' +
        '<line x1="21" y1="21" x2="16.65" y2="16.65"/>' +
        '<line x1="11" y1="8" x2="11" y2="14"/>' +
        '<line x1="8" y1="11" x2="14" y2="11"/>' +
      '</svg>',

    "zoomMenos":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="11" cy="11" r="7"/>' +
        '<line x1="21" y1="21" x2="16.65" y2="16.65"/>' +
        '<line x1="8" y1="11" x2="14" y2="11"/>' +
      '</svg>',

    "ajustarVista":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 8V4h4"/>' +
        '<path d="M20 8V4h-4"/>' +
        '<path d="M4 16v4h4"/>' +
        '<path d="M20 16v4h-4"/>' +
      '</svg>',

    "comprimir":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polyline points="4 14 10 14 10 20"/>' +
        '<polyline points="20 10 14 10 14 4"/>' +
        '<line x1="14" y1="10" x2="21" y2="3"/>' +
        '<line x1="3" y1="21" x2="10" y2="14"/>' +
      '</svg>',

    "cuentagotas":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m2 22 1-1h3l9-9"/>' +
        '<path d="M3 21v-3l9-9"/>' +
        '<path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>' +
      '</svg>',

    "varita":
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m15 4-1 1 5 5 1-1a2.83 2.83 0 0 0-4-4Z"/>' +
        '<path d="m14 5-9.5 9.5a2.12 2.12 0 1 0 3 3L17 8"/>' +
        '<path d="M5 3v4"/>' +
        '<path d="M3 5h4"/>' +
        '<path d="M19 15v4"/>' +
        '<path d="M17 17h4"/>' +
      '</svg>'
  };

  // Alias compartidos para evitar duplicar SVGs idénticos
  window.DUtilsIconos.radioVol = window.DUtilsIconos.sonido;
  window.DUtilsIconos.mezclar = window.DUtilsIconos.radioAleatorio;
  window.DUtilsIconos.rotar180 = window.DUtilsIconos.radioRepetir;
  window.DUtilsIconos.intercambiar = window.DUtilsIconos.radioRepetir;

  // Genera un contorno SVG sinusoidal cerrado (8 ondas suaves alrededor de la burbuja)
  function generarBordeOndaBurbuja() {
    var puntos = [];
    var pasos = 180;
    var radioBase = 94.5;
    var amplitud = 1.45;
    var ondas = 8;

    for (var i = 0; i < pasos; i++) {
      var ang = (i / pasos) * Math.PI * 2;
      var r = radioBase + Math.sin(ang * ondas) * amplitud;
      var x = (100 + Math.cos(ang) * r).toFixed(2);
      var y = (100 + Math.sin(ang) * r).toFixed(2);
      puntos.push((i === 0 ? "M" : "L") + x + "," + y);
    }
    puntos.push("Z");
    var d = puntos.join(" ");

    return (
      '<svg class="burbuja-onda-svg" viewBox="0 0 200 200" aria-hidden="true">' +
        '<path d="' + d + '" fill="rgba(165, 236, 255, 0.16)" stroke="rgba(255, 255, 255, 0.90)" stroke-width="2.6" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  window.DUtilsIconos.bordeOndaBurbuja = generarBordeOndaBurbuja();

  // Filtro SVG sutil de refracción submarina (color-interpolation-filters="sRGB" para preservar contraste)
  window.DUtilsIconos.filtroAguaSubmarina =
    '<svg id="dutils-svg-filtro-agua" class="dutils-svg-defs" width="0" height="0" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<filter id="dutils-filtro-agua" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
          '<feTurbulence id="dutils-turb-agua" type="fractalNoise" baseFrequency="0.0075 0.0135" numOctaves="2" seed="3" result="ruido"/>' +
          '<feDisplacementMap in="SourceGraphic" in2="ruido" scale="4.5" xChannelSelector="R" yChannelSelector="G"/>' +
        '</filter>' +
      '</defs>' +
    '</svg>';

  var ADORNOS_IMAGEN = {
    "corazonBob": {
      archivo: "personajes/bob-esponja/img/corazon.webp",
      alt: ""
    }
  };

  window.DUtilsIconos.obtener = function (id) {
    var baseAssets = (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
    if (PREVIEWS_UTILIDADES[id]) {
      var preview = PREVIEWS_UTILIDADES[id];
      var archivoPreview = typeof preview === "string" ? (id + ".webp") : (preview.archivo || (id + ".webp"));
      var altPreview = typeof preview === "string" ? preview : (preview.alt || "");
      var src = baseAssets + "img/previews-burbujas/" + archivoPreview;
      return '<img class="tool-preview-img" src="' + src + '" alt="' + altPreview + '" loading="lazy">';
    }
    if (ADORNOS_IMAGEN[id]) {
      var adorno = ADORNOS_IMAGEN[id];
      return '<img class="adorno-img" src="' + baseAssets + adorno.archivo + '" alt="' + adorno.alt + '" draggable="false">';
    }
    return window.DUtilsIconos[id] || "";
  };
})();
