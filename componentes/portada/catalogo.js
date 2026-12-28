/* =========================================================
   D-Utils · Catálogo central de datos de utilidades
   ========================================================= */
(function () {
  "use strict";

  window.DUtilsCatalogo = [
    // Página 1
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
      icono: "indexator",
      keywords: "indexator indexar obsidian markdown indice contenidos encabezados titulos wikilinks notas reindexar jerarquia subdivision"
    },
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
      tags: ["100% LOCAL", "ZIP BATCH", "JPG/PNG/WEBP"],
      icono: "recortar",
      keywords: "imagen foto recortar recorte fondo blanco margen lote batch jpg png webp transparente autocrop"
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
      icono: "simbolos",
      keywords: "simbolos caracteres texto glifos copiar pegar unicode flechas matematicas latex kaomoji emoticonos iconos portapapeles clipboard alt codigos oem"
    },
    {
      id: "cuadrar-imagenes",
      titulo: "Cuadrar imágenes",
      url: "pages/cuadrar-imagenes/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-imagen",
      categoriaTexto: "IMAGEN",
      descripcion: "Rellena imágenes y logos en un cuadrado 1:1 con color de fondo personalizable, detección automática del borde y cuentagotas de precisión.",
      tags: ["100% LOCAL", "CUENTAGOTAS", "LOTE / ZIP"],
      icono: "cuadrar-imagenes",
      keywords: "cuadrar encuadrar cuadrado 1:1 rellenar fondo color blanco logo logos logotipo silueta margen padding cuentagotas pipeta detectar borde imagen foto lote batch zip png jpg webp"
    },
    {
      id: "image-to-webp",
      titulo: "Imagen a WebP",
      url: "pages/image-to-webp/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-conversor",
      categoriaTexto: "CONVERSORES",
      descripcion: "Convierte lotes de imágenes PNG, JPG, GIF o SVG a formato WebP ligero en tu navegador, con calidad, redimensionado, alfa y descarga ZIP.",
      tags: ["100% LOCAL", "LOTE / ZIP", "ALFA / CALIDAD"],
      icono: "image-to-webp",
      keywords: "imagen a webp convertir png jpg jpeg gif svg bmp avif ico lote zip comprimir reducir peso transparencia alfa"
    },
    {
      id: "editor-imagenes",
      titulo: "Editor de imágenes",
      url: "pages/editor-imagenes/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-imagen",
      categoriaTexto: "IMAGEN",
      descripcion: "Edita y anota imágenes en tu navegador: rota, refleja, voltea, redimensiona, recorta y añade formas, flechas, texto, lápiz y pasos numerados.",
      tags: ["100% LOCAL", "OPERACIONES", "ANOTAR"],
      icono: "editor-imagenes",
      keywords: "editor imagenes editar foto rotar girar reflejar voltear redimensionar cambiar tamano recortar crop anotar flecha rectangulo circulo lapiz pincel texto numeros gwenview paint png jpg webp"
    },

    // Página 2
    {
      id: "recortar-video",
      titulo: "Recortar y girar vídeo",
      url: "pages/recortar-video/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-video",
      categoriaTexto: "VÍDEO",
      descripcion: "Recorta tramos exactos de un vídeo (hasta el milisegundo) y gíralo en tiempo real en tu navegador. Exporta a MP4, MOV, MKV o audio MP3 sin subir archivos.",
      tags: ["100% LOCAL", "MP4 / MOV / MKV", "MP3 / MS"],
      icono: "recortar-video",
      keywords: "recortar video cortar tramo editar girar rotar 90 180 270 grados milisegundos mp4 mov mkv mp3 audio extraer ffmpeg wasm local navegador"
    },
    {
      id: "comprimir-video",
      titulo: "Comprimir vídeo",
      url: "pages/comprimir-video/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-video",
      categoriaTexto: "VÍDEO",
      descripcion: "Reduce el peso de tus vídeos por tamaño objetivo en MB (Discord, WhatsApp, correo) o por calidad CRF directamente en tu navegador. Controla resolución, FPS, audio y formato.",
      tags: ["100% LOCAL", "MB / CRF", "MP4 / MOV / MKV"],
      icono: "comprimir-video",
      keywords: "comprimir video compresor reducir peso tamano mb megas discord whatsapp correo crf bitrate resolucion 1080p 720p 480p 360p fps audio mp4 mov mkv ffmpeg wasm navegador local"
    },
    {
      id: "estirar-video",
      titulo: "Estirar vídeo",
      url: "pages/estirar-video/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-video",
      categoriaTexto: "VÍDEO",
      descripcion: "Estira o redimensiona vídeos arrastrando sus bordes y esquinas con el ratón directamente en tu navegador. Exporta a MP4, MOV o MKV sin subir archivos.",
      tags: ["100% LOCAL", "TRANSFORMAR", "MP4 / MOV / MKV"],
      icono: "estirar-video",
      keywords: "estirar video transformar redimensionar cambiar dimensiones tamano aspecto cuadrado 1:1 16:9 9:16 ancho alto wide deformar mp4 mov mkv ffmpeg wasm navegador local"
    },
    {
      id: "video-to-gif",
      titulo: "Vídeo a GIF",
      url: "pages/video-to-gif/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-video",
      categoriaTexto: "VÍDEO",
      descripcion: "Convierte vídeos MP4, WebM, AVI, MOV, FLV o WMV a GIF animado en tu navegador. Recorte de tiempo, FPS, repeticiones y transparencia.",
      tags: ["GIF89A LOCAL", "ALFA / LOOP", "1–25 FPS"],
      icono: "video-to-gif",
      keywords: "video a gif convertir mp4 webm avi mov flv wmv transparente alfa alpha recortar tiempo fps loop repeticiones animacion"
    },
    {
      id: "audio-to-mp3",
      titulo: "Audio a MP3",
      url: "pages/audio-to-mp3/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-conversor",
      categoriaTexto: "CONVERSORES",
      descripcion: "Convierte lotes de audio WAV, OGG, FLAC, M4A o WebM a MP3 en tu navegador, con bitrate configurable, canales, normalización y descarga ZIP.",
      tags: ["100% LOCAL", "LOTE / ZIP", "64–320 KBPS"],
      icono: "audio-to-mp3",
      keywords: "audio a mp3 convertir wav ogg opus flac m4a aac webm mp4 sonido musica bitrate cbr mono estereo normalizar lote zip"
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
      icono: "descargar-momos",
      keywords: "descargar momos memes videos fotos imagenes gifs twitter x instagram tiktok reels shorts tikwm vxtwitter extractor multimedia calidad"
    },

    // Página 3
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
      icono: "comparador-textos",
      keywords: "comparador textos diferencias diff comparar codigo version texto cambios resaltar lineas cotejo myers lcs"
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
      icono: "superscript",
      keywords: "superscript superindice texto letras pequeñas elevar exponente unicode caracteres copiar pegar transformador conversor"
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
      icono: "ocr",
      keywords: "ocr reconocimiento texto imagen capturas escanear extraer letras optical character recognition fotos tesseract wasm"
    },
    {
      id: "yt-downloader",
      titulo: "YouTube Downloader",
      url: "pages/yt-downloader/",
      estado: "disponibles",
      badgeClase: "hud-badge-ok",
      badgeTexto: "DISPONIBLE",
      categoria: "cat-utilidad",
      categoriaTexto: "UTILIDAD",
      descripcion: "Descargador de vídeos y playlists de YouTube en MP3 y MP4. Permite adjuntar varios enlaces a la vez, elegir calidades y descargar lotes o rangos en ZIP.",
      tags: ["MP3 / MP4", "PLAYLISTS", "LOTE / ZIP"],
      icono: "yt-downloader",
      keywords: "youtube yt downloader descargar video videos playlist lista reproduccion mp3 mp4 audio musica zip lote calidades bitrate 320kbps shorts"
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
      icono: "ruleta",
      keywords: "ruleta sorteos sorteo azar aleatorio nombres decisiones ganador premios arcade wheel spinner probabilidad"
    }
  ];

  // Rellena con utilidades en construcción hasta completar 5 páginas de 6 burbujas (30 en total)
  var TOTAL_BURBUJAS_OBJETIVO = 30;
  var faltantes = Math.max(0, TOTAL_BURBUJAS_OBJETIVO - window.DUtilsCatalogo.length);
  for (var i = 1; i <= faltantes; i++) {
    window.DUtilsCatalogo.push({
      id: "proximamente-" + i,
      titulo: "Próximamente",
      url: "en-construccion.html",
      estado: "construccion",
      badgeClase: "hud-badge-warn",
      badgeTexto: "EN CONSTRUCCIÓN",
      categoria: "cat-pendiente",
      categoriaTexto: "PRÓXIMAMENTE",
      descripcion: "Nueva utilidad en desarrollo. Próximamente disponible en D-Utils.",
      tags: ["EN CONSTRUCCIÓN", "PRÓXIMAMENTE"],
      icono: "en-construccion",
      keywords: "en construccion proximamente pendiente tbd nueva utilidad"
    });
  }

  function escaparAtributo(texto) {
    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Renderiza cada utilidad como burbuja en la constelación de portada
  window.DUtilsRenderizarCatalogo = function (contenedorId) {
    var contenedor = document.getElementById(contenedorId || "lista");
    if (!contenedor) return;

    var html = window.DUtilsCatalogo.map(function (item, idx) {
      var iconoHtml = (window.DUtilsIconos && window.DUtilsIconos.obtener)
        ? window.DUtilsIconos.obtener(item.icono)
        : ((window.DUtilsIconos && window.DUtilsIconos[item.icono]) || "");
      var esConstruccion = item.estado === "construccion" ? " en-construccion" : "";
      var urlDestino = item.url;
      if (typeof location !== "undefined" && location.protocol === "file:" && !/\.html([?#].*)?$/i.test(urlDestino)) {
        urlDestino = item.url.replace(/\/?$/, "/index.html");
      }

      var textoIndexado = [
        item.titulo,
        item.categoriaTexto,
        item.descripcion,
        (item.tags || []).join(" "),
        item.keywords
      ].join(" ");

      var ondaHtml = (window.DUtilsIconos && window.DUtilsIconos.bordeOndaBurbuja)
        ? window.DUtilsIconos.bordeOndaBurbuja
        : "";

      return (
        '<li class="burbuja-item"' +
            ' data-id="' + escaparAtributo(item.id) + '"' +
            ' data-indice="' + idx + '"' +
            ' data-estado="' + escaparAtributo(item.estado) + '"' +
            ' data-categoria="' + escaparAtributo(item.categoria) + '"' +
            ' data-keywords="' + escaparAtributo(textoIndexado) + '">' +
          '<a class="burbuja-card' + esConstruccion + '"' +
             ' href="' + escaparAtributo(urlDestino) + '"' +
             ' data-sonido-propio="true"' +
             ' title="' + escaparAtributo(item.titulo + " — " + item.descripcion) + '"' +
             ' aria-label="' + escaparAtributo(item.titulo + ". " + item.descripcion) + '">' +
            '<div class="burbuja-esfera">' +
              iconoHtml +
              '<span class="burbuja-arco" aria-hidden="true"></span>' +
              '<span class="burbuja-piel" aria-hidden="true">' + ondaHtml + '</span>' +
              '<span class="burbuja-brillo" aria-hidden="true"></span>' +
              '<div class="burbuja-detalle">' +
                '<div class="burbuja-detalle-top">' +
                  '<span class="hud-badge ' + escaparAtributo(item.badgeClase) + '"><span class="pulse-dot"></span>' + item.badgeTexto + '</span>' +
                  '<span class="burbuja-cat">' + item.categoriaTexto + '</span>' +
                '</div>' +
                '<h2 class="burbuja-detalle-titulo">' + item.titulo + '</h2>' +
                '<p class="burbuja-detalle-desc">' + item.descripcion + '</p>' +
              '</div>' +
            '</div>' +
            '<span class="burbuja-etiqueta">' +
              '<span class="burbuja-estado-dot" aria-hidden="true"></span>' +
              '<span class="burbuja-titulo">' + item.titulo + '</span>' +
            '</span>' +
          '</a>' +
        '</li>'
      );
    }).join("");

    contenedor.innerHTML = html;
  };
})();
