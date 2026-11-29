/* =========================================================
   D-Utils · Controlador principal de Conversor de Imagen a WebP
   Soporta carga múltiple, URLs remotas, pegado, vista previa de cola,
   conversión por lotes en el navegador y descarga individual o ZIP.
   ========================================================= */
(function () {
  "use strict";

  var ns = window.DUtilsImageWebp || {};
  var siguienteId = 1;

  var estado = {
    cola: [], // { id, fuente, nombreBase, nombreCompleto, mime, pesoOriginal, conversor, ancho, alto, previewUrl, esObjectUrl }
    resultados: [], // { nombre, blob, url, ancho, alto, pesoOriginal }
    modoCalidad: "con-perdida",
    modoDimension: "original",
    senalCancelacion: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function reproducirSonido(tipo) {
    if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio[tipo] === "function") {
      try {
        window.DUtils.audio[tipo]();
      } catch (e) { /* audio silenciado */ }
    }
  }

  function mostrarError(mensaje) {
    var caja = $("aviso-error");
    var texto = $("aviso-error-texto");
    if (!caja || !texto) return;
    if (!mensaje) {
      caja.classList.add("oculto");
      texto.textContent = "";
      return;
    }
    texto.textContent = mensaje;
    caja.classList.remove("oculto");
    reproducirSonido("error");
  }

  function formatearTamano(bytes) {
    if (!isFinite(bytes) || bytes <= 0) return "0 B";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function calcularTextoAhorro(pesoOrig, pesoFinal) {
    if (!pesoOrig || pesoOrig <= 0) return "WebP";
    var dif = ((pesoOrig - pesoFinal) / pesoOrig) * 100;
    if (dif >= 0) {
      return "-" + dif.toFixed(1) + "%";
    }
    return "+" + Math.abs(dif).toFixed(1) + "%";
  }

  function nombreBaseSinExtension(nombre) {
    var limpio = (nombre || "imagen").split("?")[0].split("#")[0];
    var partes = limpio.split("/");
    var ultimo = "";
    try {
      ultimo = decodeURIComponent(partes[partes.length - 1] || "imagen");
    } catch (e) {
      ultimo = partes[partes.length - 1] || "imagen";
    }
    return ultimo.replace(/\.[^.]+$/, "") || "imagen";
  }

  function crearNombreUnico(base, usados) {
    var candidato = base + ".webp";
    var idx = 2;
    while (usados[candidato]) {
      candidato = base + "_" + idx + ".webp";
      idx++;
    }
    usados[candidato] = true;
    return candidato;
  }

  function liberarItemCola(item) {
    if (item && item.previewUrl && item.esObjectUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }

  function liberarResultados() {
    for (var i = 0; i < estado.resultados.length; i++) {
      if (estado.resultados[i].url) {
        URL.revokeObjectURL(estado.resultados[i].url);
      }
    }
    estado.resultados = [];
    var grid = $("grid-resultados");
    if (grid) grid.innerHTML = "";
    $("btn-descargar-zip").disabled = true;
  }

  // ---------- Cola de entrada y metadatos ----------

  function actualizarPistaDimensiones() {
    var pista = $("pista-dimensiones");
    var inputVal = $("input-valor-dim");
    if (!pista) return;

    if (estado.modoDimension === "original") {
      pista.textContent = "Se mantendrá la resolución original de cada imagen.";
      return;
    }

    var valor = inputVal ? Math.max(16, Math.round(Number(inputVal.value) || 0)) : 1280;
    var muestra = null;
    for (var i = 0; i < estado.cola.length; i++) {
      if (estado.cola[i].ancho > 0 && estado.cola[i].alto > 0) {
        muestra = estado.cola[i];
        break;
      }
    }

    if (muestra) {
      var dims = muestra.conversor.calcularDimensiones(muestra.ancho, muestra.alto, {
        modoDimension: estado.modoDimension,
        valorDimension: valor
      });
      var sufijo = estado.cola.length > 1 ? " (ejemplo con la primera imagen)" : "";
      pista.textContent = "Salida estimada: " + dims.ancho + " × " + dims.alto + " px" + sufijo + ". Las imágenes raster más pequeñas no se ampliarán.";
    } else {
      var eje = estado.modoDimension === "ancho" ? "ancho" : "alto";
      pista.textContent = "Se ajustará el " + eje + " máximo a " + valor + " px manteniendo la proporción.";
    }
  }

  function actualizarControlesCalidad(modo) {
    estado.modoCalidad = modo;
    var botones = document.querySelectorAll("[data-modo-calidad]");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var activo = btn.getAttribute("data-modo-calidad") === modo;
      btn.classList.toggle("activo", activo);
      btn.setAttribute("aria-checked", activo ? "true" : "false");
    }

    var cajaSlider = $("caja-calidad-slider");
    var pista = $("pista-calidad");
    if (modo === "maxima") {
      cajaSlider.classList.add("oculto");
      pista.textContent = "Exporta al 100% de calidad WebP para conservar el máximo detalle.";
    } else {
      cajaSlider.classList.remove("oculto");
      var q = Math.min(100, Math.max(1, Math.round(Number($("input-calidad").value) || 85)));
      pista.textContent = q + "% ofrece compresión WebP configurable entre peso reducido y fidelidad visual.";
    }
  }

  function actualizarControlesDimension(modo) {
    estado.modoDimension = modo;
    var botones = document.querySelectorAll("[data-modo-dim]");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var activo = btn.getAttribute("data-modo-dim") === modo;
      btn.classList.toggle("activo", activo);
      btn.setAttribute("aria-checked", activo ? "true" : "false");
    }

    var cajaVal = $("caja-valor-dim");
    var labelVal = $("label-valor-dim");
    if (modo === "original") {
      cajaVal.classList.add("oculto");
    } else {
      cajaVal.classList.remove("oculto");
      labelVal.textContent = modo === "ancho" ? "Ancho máximo (px)" : "Alto máximo (px)";
    }

    actualizarPistaDimensiones();
  }

  function actualizarControlesTransparencia() {
    var check = $("check-transparencia");
    var cajaColor = $("caja-color-fondo");
    var pista = $("pista-transparencia");
    if (!check || !cajaColor || !pista) return;

    var hayAlfa = estado.cola.some(function (it) { return it.conversor && it.conversor.soportaAlfa; });
    if (estado.cola.length > 0 && !hayAlfa) {
      check.checked = false;
      check.disabled = true;
      cajaColor.classList.add("oculto");
      pista.textContent = "Las imágenes actuales del lote (JPG/opacas) no tienen canal alfa.";
      return;
    }

    check.disabled = false;
    if (check.checked) {
      cajaColor.classList.add("oculto");
      pista.textContent = "PNG, GIF y SVG conservarán su fondo transparente; los formatos opacos se mantienen opacos.";
    } else {
      cajaColor.classList.remove("oculto");
      pista.textContent = "Las zonas transparentes de PNG, GIF o SVG se rellenarán con el color elegido.";
    }
  }

  function renderizarCola() {
    var panel = $("panel-editor");
    var lista = $("lista-cola");
    var badgeCantidad = $("badge-cantidad");
    var infoTotal = $("info-lote-origen");
    var btnConvertir = $("btn-convertir");

    if (!estado.cola.length) {
      panel.classList.add("oculto");
      lista.innerHTML = "";
      return;
    }

    panel.classList.remove("oculto");
    lista.innerHTML = "";

    var pesoTotal = 0;
    for (var i = 0; i < estado.cola.length; i++) {
      pesoTotal += estado.cola[i].pesoOriginal || 0;
    }

    var n = estado.cola.length;
    badgeCantidad.textContent = n + (n === 1 ? " imagen" : " imágenes");
    infoTotal.textContent = pesoTotal > 0 ? (formatearTamano(pesoTotal) + " en total") : "Tamaño pendiente";
    btnConvertir.textContent = n === 1 ? "Convertir a WebP" : ("Convertir " + n + " imágenes a WebP");

    estado.cola.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "cola-item";

      var thumb = document.createElement("div");
      thumb.className = "cola-thumb";
      var img = document.createElement("img");
      img.alt = "";
      img.src = item.previewUrl;
      thumb.appendChild(img);

      var meta = document.createElement("div");
      meta.className = "cola-meta";

      var nombreEl = document.createElement("div");
      nombreEl.className = "cola-nombre";
      nombreEl.textContent = item.nombreCompleto;
      nombreEl.title = item.nombreCompleto;

      var detalle = document.createElement("div");
      detalle.className = "cola-detalle";

      var badgeFmt = document.createElement("span");
      badgeFmt.className = "hud-badge hud-badge-tag";
      badgeFmt.textContent = item.conversor.nombre + (item.conversor.soportaAlfa ? " · ALFA" : "");

      var dimsTxt = (item.ancho && item.alto) ? (item.ancho + " × " + item.alto + " px") : "Cargando...";
      var pesoTxt = item.pesoOriginal > 0 ? (" · " + formatearTamano(item.pesoOriginal)) : "";
      var infoSpan = document.createElement("span");
      infoSpan.textContent = dimsTxt + pesoTxt;

      detalle.appendChild(badgeFmt);
      detalle.appendChild(infoSpan);
      meta.appendChild(nombreEl);
      meta.appendChild(detalle);

      var btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "btn-tactico cola-quitar";
      btnQuitar.textContent = "Quitar";
      btnQuitar.setAttribute("aria-label", "Quitar " + item.nombreCompleto + " de la cola");
      btnQuitar.addEventListener("click", function () {
        quitarDeCola(item.id);
      });

      li.appendChild(thumb);
      li.appendChild(meta);
      li.appendChild(btnQuitar);
      lista.appendChild(li);
    });

    actualizarControlesTransparencia();
    actualizarPistaDimensiones();
  }

  function quitarDeCola(id) {
    var nuevaCola = [];
    for (var i = 0; i < estado.cola.length; i++) {
      if (estado.cola[i].id === id) {
        liberarItemCola(estado.cola[i]);
      } else {
        nuevaCola.push(estado.cola[i]);
      }
    }
    estado.cola = nuevaCola;
    renderizarCola();
  }

  function leerMetadatosItem(item) {
    item.conversor.cargarImagen(item.fuente).then(function (info) {
      item.ancho = info.ancho;
      item.alto = info.alto;
      if (typeof info.cerrar === "function") info.cerrar();
      renderizarCola();
    }).catch(function () {
      item.ancho = 0;
      item.alto = 0;
      renderizarCola();
    });
  }

  function anadirArchivosACola(archivos) {
    if (!archivos || !archivos.length) return;
    mostrarError("");

    for (var i = 0; i < archivos.length; i++) {
      var archivo = archivos[i];
      var conversor = ns.RegistroConversores.obtenerPara(archivo.name, archivo.type);
      var previewUrl = URL.createObjectURL(archivo);
      var item = {
        id: siguienteId++,
        fuente: archivo,
        nombreBase: nombreBaseSinExtension(archivo.name),
        nombreCompleto: archivo.name || ("imagen-" + siguienteId),
        mime: archivo.type || "",
        pesoOriginal: archivo.size || 0,
        conversor: conversor,
        ancho: 0,
        alto: 0,
        previewUrl: previewUrl,
        esObjectUrl: true
      };
      estado.cola.push(item);
      leerMetadatosItem(item);
    }

    renderizarCola();
    reproducirSonido("accion");
  }

  async function anadirUrlsACola(textoUrls) {
    var lineas = (textoUrls || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) {
      return l && l.charAt(0) !== "#";
    });
    if (!lineas.length) {
      mostrarError("Introduce al menos una URL válida de imagen.");
      return;
    }

    mostrarError("");
    var errores = [];

    for (var i = 0; i < lineas.length; i++) {
      var url = lineas[i];
      try {
        var resp = await fetch(url);
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        var blob = await resp.blob();
        var mime = (blob.type || resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        var nombreBase = nombreBaseSinExtension(url);
        var conversor = ns.RegistroConversores.obtenerPara(url, mime);
        var previewUrl = URL.createObjectURL(blob);
        var item = {
          id: siguienteId++,
          fuente: blob,
          nombreBase: nombreBase,
          nombreCompleto: nombreBase,
          mime: mime,
          pesoOriginal: blob.size || 0,
          conversor: conversor,
          ancho: 0,
          alto: 0,
          previewUrl: previewUrl,
          esObjectUrl: true
        };
        estado.cola.push(item);
        leerMetadatosItem(item);
      } catch (e) {
        errores.push(url + " (CORS o URL inaccesible)");
      }
    }

    renderizarCola();
    if (errores.length) {
      mostrarError("No se pudieron cargar algunas URLs: " + errores.join("; "));
    } else {
      $("input-urls-imagen").value = "";
      reproducirSonido("accion");
    }
  }

  // ---------- ZIP mínimo sin dependencias externas (STORE, como pages/recortar) ----------

  var TABLA_CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  async function crearZip(archivos) {
    var enc = new TextEncoder();
    var partes = [];
    var central = [];
    var offset = 0;
    var ahora = new Date();
    var hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
    var fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();

    for (var i = 0; i < archivos.length; i++) {
      var a = archivos[i];
      var nombre = enc.encode(a.nombre);
      var datos = new Uint8Array(await a.blob.arrayBuffer());
      var crc = crc32(datos);

      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint16(10, hora, true);
      lh.setUint16(12, fecha, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, datos.length, true);
      lh.setUint32(22, datos.length, true);
      lh.setUint16(26, nombre.length, true);
      lh.setUint16(28, 0, true);
      partes.push(lh.buffer, nombre, datos);

      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, hora, true);
      ch.setUint16(14, fecha, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, datos.length, true);
      ch.setUint32(24, datos.length, true);
      ch.setUint16(28, nombre.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, nombre);

      offset += 30 + nombre.length + datos.length;
    }

    var tamCentral = central.reduce(function (s, p) {
      return s + (p.byteLength || p.length);
    }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);
    fin.setUint16(8, archivos.length, true);
    fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true);
    fin.setUint32(16, offset, true);

    return new Blob(partes.concat(central, [fin.buffer]), { type: "application/zip" });
  }

  async function descargarZip() {
    if (!estado.resultados.length) return;
    var zip = await crearZip(estado.resultados);
    var urlZip = URL.createObjectURL(zip);
    var a = document.createElement("a");
    a.href = urlZip;
    a.download = "imagenes_webp.zip";
    a.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(urlZip);
    }, 10000);
  }

  // ---------- Conversión por lotes y tarjetas de resultado ----------

  function agregarTarjetaResultado(res) {
    var grid = $("grid-resultados");
    var card = document.createElement("article");
    card.className = "resultado-card" + (res.error ? " es-error" : "");

    if (res.error) {
      var tituloErr = document.createElement("div");
      tituloErr.className = "resultado-nombre";
      tituloErr.textContent = res.nombre;

      var msgErr = document.createElement("p");
      msgErr.className = "resultado-error-texto";
      msgErr.textContent = res.error;

      card.appendChild(tituloErr);
      card.appendChild(msgErr);
      grid.appendChild(card);
      return;
    }

    var thumb = document.createElement("div");
    thumb.className = "resultado-thumb";
    var img = document.createElement("img");
    img.src = res.url;
    img.alt = "Vista previa de " + res.nombre;
    thumb.appendChild(img);

    var nombreEl = document.createElement("div");
    nombreEl.className = "resultado-nombre";
    nombreEl.textContent = res.nombre;
    nombreEl.title = res.nombre;

    var meta = document.createElement("div");
    meta.className = "resultado-meta";
    var dimsSpan = document.createElement("span");
    dimsSpan.textContent = res.ancho + " × " + res.alto + " px · " + formatearTamano(res.blob.size);

    var badgeAhorro = document.createElement("span");
    badgeAhorro.className = "hud-badge " + (res.blob.size <= res.pesoOriginal ? "hud-badge-ok" : "hud-badge-tag");
    badgeAhorro.textContent = calcularTextoAhorro(res.pesoOriginal, res.blob.size);

    meta.appendChild(dimsSpan);
    meta.appendChild(badgeAhorro);

    var enlace = document.createElement("a");
    enlace.className = "btn-tactico btn-tactico-sm";
    enlace.href = res.url;
    enlace.download = res.nombre;
    enlace.textContent = "Descargar .webp";

    card.appendChild(thumb);
    card.appendChild(nombreEl);
    card.appendChild(meta);
    card.appendChild(enlace);
    grid.appendChild(card);
  }

  async function iniciarConversionLote() {
    if (!estado.cola.length) return;
    mostrarError("");
    liberarResultados();

    var btnConvertir = $("btn-convertir");
    var btnCancelar = $("btn-cancelar");
    var cajaProgreso = $("barra-progreso-caja");
    var relleno = $("progreso-relleno");
    var txtProgreso = $("progreso-texto");
    var txtPorcentaje = $("progreso-porcentaje");

    var senal = { cancelado: false };
    estado.senalCancelacion = senal;

    btnConvertir.disabled = true;
    btnCancelar.classList.remove("oculto");
    cajaProgreso.classList.remove("oculto");
    relleno.style.width = "0%";
    txtPorcentaje.textContent = "0%";

    var opciones = {
      modoCalidad: estado.modoCalidad,
      calidad: $("input-calidad").value,
      modoDimension: estado.modoDimension,
      valorDimension: $("input-valor-dim").value,
      transparencia: $("check-transparencia").checked,
      colorFondo: $("input-color-fondo").value || "#ffffff"
    };

    var usados = {};
    var pesoOrigTotal = 0;
    var pesoFinalTotal = 0;
    var total = estado.cola.length;
    var panelResultado = $("panel-resultado");
    panelResultado.classList.remove("oculto");

    try {
      for (var i = 0; i < total; i++) {
        if (senal.cancelado) break;
        var item = estado.cola[i];
        txtProgreso.textContent = "Convirtiendo " + (i + 1) + " de " + total + ": " + item.nombreCompleto;

        try {
          var conv = await item.conversor.convertir(item.fuente, opciones);
          if (senal.cancelado) break;

          var nombreSalida = crearNombreUnico(item.nombreBase, usados);
          var urlSalida = URL.createObjectURL(conv.blob);
          var resItem = {
            nombre: nombreSalida,
            blob: conv.blob,
            url: urlSalida,
            ancho: conv.ancho,
            alto: conv.alto,
            pesoOriginal: item.pesoOriginal || 0
          };
          estado.resultados.push(resItem);
          pesoOrigTotal += item.pesoOriginal || 0;
          pesoFinalTotal += conv.blob.size;
          agregarTarjetaResultado(resItem);
        } catch (errItem) {
          agregarTarjetaResultado({
            nombre: item.nombreCompleto,
            error: (errItem && errItem.message) ? errItem.message : "No se pudo convertir esta imagen."
          });
        }

        var pct = Math.round(((i + 1) / total) * 100);
        relleno.style.width = pct + "%";
        txtPorcentaje.textContent = pct + "%";
        await new Promise(function (r) { window.setTimeout(r, 0); });
      }

      var convertidas = estado.resultados.length;
      $("res-cantidad").textContent = convertidas + (convertidas === 1 ? " convertida" : " convertidas");
      $("res-peso-total").textContent = formatearTamano(pesoOrigTotal) + " → " + formatearTamano(pesoFinalTotal);
      $("res-ahorro-total").textContent = calcularTextoAhorro(pesoOrigTotal, pesoFinalTotal);
      $("btn-descargar-zip").disabled = convertidas === 0;

      if (convertidas > 0) {
        panelResultado.scrollIntoView({ behavior: "smooth", block: "nearest" });
        reproducirSonido("exito");
      } else if (!senal.cancelado) {
        mostrarError("No se pudo convertir ninguna imagen del lote.");
      }
    } finally {
      btnConvertir.disabled = false;
      btnCancelar.classList.add("oculto");
      cajaProgreso.classList.add("oculto");
      estado.senalCancelacion = null;
    }
  }

  function vaciarCola() {
    for (var i = 0; i < estado.cola.length; i++) {
      liberarItemCola(estado.cola[i]);
    }
    estado.cola = [];
    renderizarCola();
  }

  function limpiarTodo() {
    if (estado.senalCancelacion) {
      estado.senalCancelacion.cancelado = true;
    }
    vaciarCola();
    liberarResultados();
    $("panel-resultado").classList.add("oculto");
    $("input-urls-imagen").value = "";
    mostrarError("");
  }

  function inicializar() {
    if (window.DUtilsDropzone) {
      window.DUtilsDropzone.crear({
        contenedor: "#drop-imagen",
        id: "drop-imagen",
        idInput: "input-imagen-file",
        accept: ".png,.jpg,.jpeg,.jfif,.gif,.svg,.webp,.bmp,.avif,.ico,image/*",
        multiple: true,
        icono: "subir",
        texto: "Arrastra varias imágenes aquí o <strong>haz clic para elegirlas</strong>",
        pista: "PNG, JPG, GIF, SVG y más · Lote 100% en tu navegador (también Ctrl+V)",
        ariaLabel: "Seleccionar o soltar imágenes para convertir a WebP",
        soportaPegado: true,
        onArchivos: anadirArchivosACola,
        onError: function (msg) {
          mostrarError(msg);
        }
      });
    }

    $("btn-cargar-urls").addEventListener("click", function () {
      anadirUrlsACola($("input-urls-imagen").value);
    });

    $("btn-anadir-mas").addEventListener("click", function () {
      var inputFile = $("input-imagen-file");
      if (inputFile) inputFile.click();
    });

    $("btn-vaciar-cola").addEventListener("click", vaciarCola);

    // Modo de calidad WebP
    var botonesCalidad = document.querySelectorAll("[data-modo-calidad]");
    for (var i = 0; i < botonesCalidad.length; i++) {
      botonesCalidad[i].addEventListener("click", function () {
        actualizarControlesCalidad(this.getAttribute("data-modo-calidad"));
      });
    }

    $("rango-calidad").addEventListener("input", function () {
      $("input-calidad").value = this.value;
      actualizarControlesCalidad(estado.modoCalidad);
    });

    $("input-calidad").addEventListener("input", function () {
      var v = Math.min(100, Math.max(1, Math.round(Number(this.value) || 85)));
      $("rango-calidad").value = v;
      actualizarControlesCalidad(estado.modoCalidad);
    });

    $("input-calidad").addEventListener("blur", function () {
      var v = Math.min(100, Math.max(1, Math.round(Number(this.value) || 85)));
      this.value = v;
      $("rango-calidad").value = v;
      actualizarControlesCalidad(estado.modoCalidad);
    });

    // Modo de dimensiones
    var botonesDim = document.querySelectorAll("[data-modo-dim]");
    for (var j = 0; j < botonesDim.length; j++) {
      botonesDim[j].addEventListener("click", function () {
        actualizarControlesDimension(this.getAttribute("data-modo-dim"));
      });
    }

    $("input-valor-dim").addEventListener("input", actualizarPistaDimensiones);
    $("check-transparencia").addEventListener("change", actualizarControlesTransparencia);

    // Acciones de conversión y descarga
    $("btn-convertir").addEventListener("click", iniciarConversionLote);
    $("btn-cancelar").addEventListener("click", function () {
      if (estado.senalCancelacion) {
        estado.senalCancelacion.cancelado = true;
      }
    });
    $("btn-descargar-zip").addEventListener("click", descargarZip);
    $("btn-limpiar-todo").addEventListener("click", limpiarTodo);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializar);
  } else {
    inicializar();
  }
})();
