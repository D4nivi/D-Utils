/* =========================================================
   D-Utils · Catálogo central de datos de utilidades
   ========================================================= */
(function () {
  "use strict";

  window.DUtilsCatalogo = [
    {
      id: "recortar",
      titulo: "Recortar imágenes",
      url: "pages/recortar/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-imagen",
      categoriaTexto: "IMAGEN",
      descripcion: "Quita el fondo blanco sobrante y deja un margen fijo exacto en lotes de imágenes. Soporte para arrastrar archivos o URLs con CORS.",
      tags: ["100% LOCAL", "ZIP BATCH", "JPG/PNG"],
      accionTexto: "Abrir →",
      icono: "recortar",
      keywords: "imagen foto recortar recorte fondo blanco margen lote batch jpg png transparente autocrop"
    },
    {
      id: "simbolos",
      titulo: "Símbolos para copiar/pegar",
      url: "pages/simbolos/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-texto",
      categoriaTexto: "TEXTO",
      descripcion: "Colección de símbolos técnicos, glifos estéticos y caracteres frecuentes listos para transferir al portapapeles con un solo toque.",
      tags: ["PORTAPAPELES", "UNICODE", "GLIFOS"],
      accionTexto: "Abrir →",
      icono: "simbolos",
      keywords: "simbolos caracteres texto glifos copiar pegar unicode flechas matematicas latex kaomoji emoticonos iconos portapapeles clipboard alt codigos oem"
    },
    {
      id: "ruleta",
      titulo: "Ruleta para sorteos",
      url: "pages/ruleta/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-utilidad",
      categoriaTexto: "UTILIDAD",
      descripcion: "Ruleta visual interactiva estilo arcade para sorteos justos, rifas y toma de decisiones aleatorias en vivo sin registros.",
      tags: ["SORTEOS", "ANIMACIÓN", "PROBABILIDAD"],
      accionTexto: "Abrir →",
      icono: "ruleta",
      keywords: "ruleta sorteos sorteo azar aleatorio nombres decisiones ganador premios arcade wheel spinner probabilidad"
    },
    {
      id: "contador-palabras",
      titulo: "Contador de palabras",
      url: "pages/contador-palabras/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-texto",
      categoriaTexto: "TEXTO",
      descripcion: "Métricas avanzadas de redacción en tiempo real: palabras, caracteres, tiempos estimados, lectura/habla y densidad léxica.",
      tags: ["MÉTRICAS", "LECTURA/HABLA", "DENSIDAD"],
      accionTexto: "Abrir →",
      icono: "contador-palabras",
      keywords: "contador palabras caracteres texto longitud parrafos tiempo lectura frecuencia densidad analisis estadisticas wpm bigramas stopwords oraciones lineas paginas habla"
    },
    {
      id: "comparador-textos",
      titulo: "Comparador de textos",
      url: "pages/comparador-textos/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-texto",
      categoriaTexto: "TEXTO",
      descripcion: "Inspección lado a lado con diff en dos niveles (líneas y caracteres) para identificar inserciones, supresiones y modificaciones.",
      tags: ["DIFF 2 NIVELES", "SIN NUBE", "UNICODE"],
      accionTexto: "Abrir →",
      icono: "comparador-textos",
      keywords: "comparador textos diferencias diff comparar codigo version texto cambios resaltar lineas cotejo myers lcs"
    },
    {
      id: "ocr",
      titulo: "OCR (Extracción de texto)",
      url: "pages/ocr/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-imagen",
      categoriaTexto: "IMAGEN",
      descripcion: "Convierte imágenes, fotos y capturas en texto editable con Tesseract WebAssembly 100% en local. Modelos fast y best para español e inglés.",
      tags: ["TESSERACT WASM", "100% LOCAL", "SPA / ENG"],
      accionTexto: "Abrir →",
      icono: "ocr",
      keywords: "ocr reconocimiento texto imagen capturas escanear extraer letras optical character recognition fotos tesseract wasm"
    },
    {
      id: "indexator",
      titulo: "Indexator",
      url: "pages/indexator/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-texto",
      categoriaTexto: "TEXTO",
      descripcion: "Indexador jerárquico de notas Markdown para Obsidian. Genera índices navegables automáticos, numera apartados y soporta wikilinks.",
      tags: ["OBSIDIAN", "MARKDOWN", "ÍNDICES"],
      accionTexto: "Abrir →",
      icono: "indexator",
      keywords: "indexator indexar obsidian markdown indice contenidos encabezados titulos wikilinks notas reindexar jerarquia subdivision"
    },
    {
      id: "superscript",
      titulo: "Superscript",
      url: "pages/superscript/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-texto",
      categoriaTexto: "TEXTO",
      descripcion: "Transforma texto normal al instante en caracteres superíndice Unicode (Superscript) listos para copiar en cualquier chat o red social.",
      tags: ["SUPERÍNDICE", "UNICODE", "INSTANTÁNEO"],
      accionTexto: "Abrir →",
      icono: "superscript",
      keywords: "superscript superindice texto letras pequeñas elevar exponente unicode caracteres copiar pegar transformador conversor"
    },
    {
      id: "descargar-momos",
      titulo: "Descargar momos",
      url: "pages/descargar-momos/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-utilidad",
      categoriaTexto: "UTILIDAD",
      descripcion: "Descargador de vídeos, imágenes y GIFs de Twitter / X, Instagram y TikTok con selección de calidades.",
      tags: ["REDES SOCIALES", "VÍDEOS/GIFS", "CALIDADES"],
      accionTexto: "Abrir →",
      icono: "descargar-momos",
      keywords: "descargar momos memes videos fotos imagenes gifs twitter x instagram tiktok reels shorts tikwm vxtwitter extractor multimedia calidad"
    },
    {
      id: "video-to-gif",
      titulo: "Vídeo a GIF",
      url: "pages/video-to-gif/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-imagen",
      categoriaTexto: "IMAGEN",
      descripcion: "Convierte vídeos MP4, WebM, AVI, MOV, FLV o WMV a GIF animado en tu navegador. Recorte de tiempo, FPS, repeticiones y transparencia.",
      tags: ["GIF89A LOCAL", "ALFA / LOOP", "1–25 FPS"],
      accionTexto: "Abrir →",
      icono: "video-to-gif",
      keywords: "video a gif convertir mp4 webm avi mov flv wmv transparente alfa alpha recortar tiempo fps loop repeticiones animacion"
    }
  ];

  // Renderiza el HTML de cada tarjeta en el contenedor indicado
  window.DUtilsRenderizarCatalogo = function (contenedorId) {
    var contenedor = document.getElementById(contenedorId || "lista");
    if (!contenedor) return;

    var html = window.DUtilsCatalogo.map(function (item) {
      var iconoHtml = (window.DUtilsIconos && window.DUtilsIconos.obtener)
        ? window.DUtilsIconos.obtener(item.icono)
        : ((window.DUtilsIconos && window.DUtilsIconos[item.icono]) || "");
      var esConstruccion = item.estado === "construccion" ? " en-construccion" : "";
      var tagsHtml = item.tags.map(function (t) {
        return '<span class="tool-tag-mini">' + t + '</span>';
      }).join("");

      var urlDestino = item.url;
      if (typeof location !== "undefined" && location.protocol === "file:") {
        urlDestino = item.url.replace(/\/?$/, "/index.html");
      }

      return (
        '<li class="tool-item"' +
            ' data-estado="' + item.estado + '"' +
            ' data-categoria="' + item.categoria + '"' +
            ' data-keywords="' + item.keywords + '">' +
          '<a class="tool-card' + esConstruccion + '" href="' + urlDestino + '">' +
            '<div class="tool-preview">' +
              '<div class="preview-hud"></div>' +
              iconoHtml +
            '</div>' +
            '<div class="tool-content">' +
              '<div class="tool-header">' +
                '<span class="hud-badge ' + item.badgeClase + '"><span class="pulse-dot"></span>' + item.badgeTexto + '</span>' +
                '<span class="tool-cat">' + item.categoriaTexto + '</span>' +
              '</div>' +
              '<div>' +
                '<h2 class="tool-title">' + item.titulo + '</h2>' +
                '<p class="tool-desc">' + item.descripcion + '</p>' +
              '</div>' +
              '<div class="tool-footer">' +
                '<div class="tool-tags">' + tagsHtml + '</div>' +
                '<span class="tool-action">' + item.accionTexto + '</span>' +
              '</div>' +
            '</div>' +
          '</a>' +
        '</li>'
      );
    }).join("");

    contenedor.innerHTML = html;
  };
})();
