/* =========================================================
   D-Utils · Controlador principal de Conversor de Audio a MP3
   Soporta carga múltiple, URLs remotas, preescucha en cola,
   conversión por lotes en el navegador y descarga individual o ZIP.
   ========================================================= */
(function () {
  "use strict";

  var ns = window.DUtilsAudioMp3 || {};
  var siguienteId = 1;

  var DESCRIPCIONES_BITRATE = {
    64: "muy ligero, ideal para notas de voz",
    80: "compresión alta para voz",
    96: "ligero para locuciones o efectos",
    112: "compacto con claridad media",
    128: "estándar clásico web y podcasts",
    160: "buena fidelidad con peso contenido",
    192: "equilibrio óptimo entre fidelidad sonora y peso",
    224: "alta transparencia musical",
    256: "muy alta fidelidad",
    320: "calidad máxima del estándar MP3"
  };

  var estado = {
    cola: [], // { id, fuente, nombreBase, nombreCompleto, mime, pesoOriginal, conversor, duracion, sampleRate, canales, previewUrl, esObjectUrl }
    resultados: [], // { nombre, blob, url, duracion, sampleRate, canales, kbps, pesoOriginal }
    presetBitrate: "192",
    bitrate: 192,
    modoCanales: "original",
    senalCancelacion: null,
    reproductorCola: null,
    idReproduciendoCola: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function obtenerIcono(idIcono) {
    if (window.DUtilsIconos && typeof window.DUtilsIconos.obtener === "function") {
      return window.DUtilsIconos.obtener(idIcono) || "";
    }
    return (window.DUtilsIconos && window.DUtilsIconos[idIcono]) || "";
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

  function formatearDuracion(segundos) {
    if (!isFinite(segundos) || segundos <= 0) return "0:00";
    var total = Math.round(segundos);
    var mins = Math.floor(total / 60);
    var segs = total % 60;
    return mins + ":" + (segs < 10 ? "0" + segs : segs);
  }

  function calcularTextoAhorro(pesoOrig, pesoFinal) {
    if (!pesoOrig || pesoOrig <= 0) return "MP3";
    var dif = ((pesoOrig - pesoFinal) / pesoOrig) * 100;
    if (dif >= 0) {
      return "-" + dif.toFixed(1) + "%";
    }
    return "+" + Math.abs(dif).toFixed(1) + "%";
  }

  function nombreBaseSinExtension(nombre) {
    var limpio = (nombre || "audio").split("?")[0].split("#")[0];
    var partes = limpio.split("/");
    var ultimo = "";
    try {
      ultimo = decodeURIComponent(partes[partes.length - 1] || "audio");
    } catch (e) {
      ultimo = partes[partes.length - 1] || "audio";
    }
    return ultimo.replace(/\.[^.]+$/, "") || "audio";
  }

  function crearNombreUnico(base, usados) {
    var candidato = base + ".mp3";
    var idx = 2;
    while (usados[candidato]) {
      candidato = base + "_" + idx + ".mp3";
      idx++;
    }
    usados[candidato] = true;
    return candidato;
  }

  function detenerPreescuchaCola() {
    if (estado.reproductorCola) {
      try {
        estado.reproductorCola.pause();
        estado.reproductorCola.currentTime = 0;
      } catch (e) {}
    }
    estado.idReproduciendoCola = null;
    actualizarBotonesPlayCola();
  }

  function actualizarBotonesPlayCola() {
    var botones = document.querySelectorAll(".cola-btn-play");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var idItem = Number(btn.getAttribute("data-item-id"));
      var activo = idItem === estado.idReproduciendoCola;
      btn.innerHTML = obtenerIcono(activo ? "radioPause" : "radioPlay");
      btn.setAttribute("aria-label", activo ? "Pausar preescucha" : "Escuchar archivo de la cola");
      btn.title = activo ? "Pausar" : "Escuchar";
    }
  }

  function alternarPreescuchaCola(item) {
    if (!item || !item.previewUrl) return;
    if (!estado.reproductorCola) {
      estado.reproductorCola = new Audio();
      estado.reproductorCola.addEventListener("ended", function () {
        estado.idReproduciendoCola = null;
        actualizarBotonesPlayCola();
      });
      estado.reproductorCola.addEventListener("error", function () {
        estado.idReproduciendoCola = null;
        actualizarBotonesPlayCola();
      });
    }

    if (estado.idReproduciendoCola === item.id) {
      detenerPreescuchaCola();
      return;
    }

    estado.reproductorCola.src = item.previewUrl;
    estado.idReproduciendoCola = item.id;
    actualizarBotonesPlayCola();
    estado.reproductorCola.play().catch(function () {
      estado.idReproduciendoCola = null;
      actualizarBotonesPlayCola();
    });
  }

  function liberarItemCola(item) {
    if (item && estado.idReproduciendoCola === item.id) {
      detenerPreescuchaCola();
    }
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

  // ---------- Controles de parámetros ----------

  function actualizarControlesBitrate(preset) {
    estado.presetBitrate = preset;
    var botones = document.querySelectorAll("[data-preset-bitrate]");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var activo = btn.getAttribute("data-preset-bitrate") === preset;
      btn.classList.toggle("activo", activo);
      btn.setAttribute("aria-checked", activo ? "true" : "false");
    }

    var cajaManual = $("caja-bitrate-manual");
    var selectBitrate = $("select-bitrate");
    if (preset === "manual") {
      cajaManual.classList.remove("oculto");
      estado.bitrate = Number(selectBitrate.value) || 192;
    } else {
      cajaManual.classList.add("oculto");
      estado.bitrate = Number(preset) || 192;
      selectBitrate.value = String(estado.bitrate);
    }

    var mbMin = ((estado.bitrate * 60) / 8000).toFixed(2);
    var desc = DESCRIPCIONES_BITRATE[estado.bitrate] || "calidad CBR constante";
    $("pista-bitrate").textContent = estado.bitrate + " kbps (~" + mbMin + " MB/min): " + desc + ".";
  }

  function actualizarControlesCanales(modo) {
    estado.modoCanales = modo;
    var botones = document.querySelectorAll("[data-modo-canales]");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var activo = btn.getAttribute("data-modo-canales") === modo;
      btn.classList.toggle("activo", activo);
      btn.setAttribute("aria-checked", activo ? "true" : "false");
    }

    var freq = $("select-frecuencia").value;
    var textoFreq = freq === "original" ? "la frecuencia compatible original" : (freq + " Hz");
    var textoCanales = "los canales originales (máx. estéreo)";
    if (modo === "estereo") textoCanales = "audio estéreo (2 canales)";
    else if (modo === "mono") textoCanales = "audio mono (1 canal, menor peso)";

    $("pista-canales").textContent = "Se exportará con " + textoCanales + " a " + textoFreq + ".";
  }

  function actualizarPistaNormalizar() {
    var activo = $("check-normalizar").checked;
    $("pista-normalizar").textContent = activo
      ? "Activado: ajusta el pico máximo a -1 dBFS para igualar pistas con volumen bajo sin distorsión."
      : "Desactivado: mantiene el volumen dinámico original de cada archivo.";
  }

  // ---------- Cola de entrada y metadatos ----------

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
    badgeCantidad.textContent = n + (n === 1 ? " audio" : " audios");
    infoTotal.textContent = pesoTotal > 0 ? (formatearTamano(pesoTotal) + " en total") : "Tamaño pendiente";
    btnConvertir.textContent = n === 1 ? "Convertir a MP3" : ("Convertir " + n + " audios a MP3");

    estado.cola.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "cola-item";

      var icono = document.createElement("div");
      icono.className = "cola-icono-audio";
      icono.setAttribute("aria-hidden", "true");
      icono.innerHTML = obtenerIcono("musica");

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
      badgeFmt.textContent = item.conversor.nombre;

      var partesMeta = [];
      if (item.errorLectura) {
        partesMeta.push("Sin metadatos previos");
      } else if (item.duracion > 0) {
        partesMeta.push(formatearDuracion(item.duracion));
        if (item.sampleRate) partesMeta.push((item.sampleRate / 1000).toFixed(1).replace(/\.0$/, "") + " kHz");
        if (item.canales) partesMeta.push(item.canales === 1 ? "Mono" : (item.canales === 2 ? "Estéreo" : item.canales + " ch"));
      } else {
        partesMeta.push("Leyendo...");
      }
      if (item.pesoOriginal > 0) {
        partesMeta.push(formatearTamano(item.pesoOriginal));
      }

      var infoSpan = document.createElement("span");
      infoSpan.textContent = partesMeta.join(" · ");

      detalle.appendChild(badgeFmt);
      detalle.appendChild(infoSpan);
      meta.appendChild(nombreEl);
      meta.appendChild(detalle);

      var acciones = document.createElement("div");
      acciones.className = "cola-acciones-item";

      var btnPlay = document.createElement("button");
      btnPlay.type = "button";
      btnPlay.className = "btn-tactico cola-btn-play";
      btnPlay.setAttribute("data-item-id", String(item.id));
      btnPlay.addEventListener("click", function () {
        alternarPreescuchaCola(item);
      });

      var btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "btn-tactico cola-quitar";
      btnQuitar.textContent = "Quitar";
      btnQuitar.setAttribute("aria-label", "Quitar " + item.nombreCompleto + " de la cola");
      btnQuitar.addEventListener("click", function () {
        quitarDeCola(item.id);
      });

      acciones.appendChild(btnPlay);
      acciones.appendChild(btnQuitar);

      li.appendChild(icono);
      li.appendChild(meta);
      li.appendChild(acciones);
      lista.appendChild(li);
    });

    actualizarBotonesPlayCola();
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
    var audio = document.createElement("audio");
    audio.preload = "metadata";
    var terminado = false;

    function finalizarConAudio() {
      if (terminado) return;
      if (isFinite(audio.duration) && audio.duration > 0) {
        terminado = true;
        item.duracion = audio.duration;
        renderizarCola();
      }
    }

    audio.addEventListener("loadedmetadata", finalizarConAudio);
    audio.addEventListener("error", function () {
      if (terminado) return;
      // Si <audio> no lo previsualiza, intentamos decodificar metadatos con el conversor
      item.conversor.cargarAudio(item.fuente).then(function (info) {
        terminado = true;
        item.duracion = info.duracion;
        item.sampleRate = info.sampleRate;
        item.canales = info.canales;
        renderizarCola();
      }).catch(function () {
        terminado = true;
        item.errorLectura = true;
        renderizarCola();
      });
    });

    audio.src = item.previewUrl;

    // También leemos frecuencia y canales en segundo plano para archivos ligeros (< 35 MB)
    if (item.pesoOriginal <= 35 * 1024 * 1024) {
      item.conversor.cargarAudio(item.fuente).then(function (info) {
        item.duracion = info.duracion;
        item.sampleRate = info.sampleRate;
        item.canales = info.canales;
        item.errorLectura = false;
        renderizarCola();
      }).catch(function () {
        if (!item.duracion) {
          item.errorLectura = true;
          renderizarCola();
        }
      });
    }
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
        nombreCompleto: archivo.name || ("audio-" + siguienteId),
        mime: archivo.type || "",
        pesoOriginal: archivo.size || 0,
        conversor: conversor,
        duracion: 0,
        sampleRate: 0,
        canales: 0,
        errorLectura: false,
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
      mostrarError("Introduce al menos una URL válida de audio.");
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
          duracion: 0,
          sampleRate: 0,
          canales: 0,
          errorLectura: false,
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
      $("input-urls-audio").value = "";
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
    a.download = "audios_mp3.zip";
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

    var nombreEl = document.createElement("div");
    nombreEl.className = "resultado-nombre";
    nombreEl.textContent = res.nombre;
    nombreEl.title = res.nombre;

    var reproductor = document.createElement("audio");
    reproductor.className = "resultado-reproductor";
    reproductor.controls = true;
    reproductor.preload = "metadata";
    reproductor.src = res.url;
    reproductor.setAttribute("aria-label", "Reproducir " + res.nombre);

    var meta = document.createElement("div");
    meta.className = "resultado-meta";
    var infoSpan = document.createElement("span");
    var canalTxt = res.canales === 1 ? "Mono" : "Estéreo";
    infoSpan.textContent = formatearDuracion(res.duracion) + " · " + res.kbps + " kbps · " + canalTxt + " · " + formatearTamano(res.blob.size);

    var badgeAhorro = document.createElement("span");
    badgeAhorro.className = "hud-badge " + (res.blob.size <= res.pesoOriginal ? "hud-badge-ok" : "hud-badge-tag");
    badgeAhorro.textContent = calcularTextoAhorro(res.pesoOriginal, res.blob.size);

    meta.appendChild(infoSpan);
    meta.appendChild(badgeAhorro);

    var enlace = document.createElement("a");
    enlace.className = "btn-tactico btn-tactico-sm";
    enlace.href = res.url;
    enlace.download = res.nombre;
    enlace.textContent = "Descargar .mp3";

    card.appendChild(nombreEl);
    card.appendChild(reproductor);
    card.appendChild(meta);
    card.appendChild(enlace);
    grid.appendChild(card);
  }

  async function iniciarConversionLote() {
    if (!estado.cola.length) return;
    detenerPreescuchaCola();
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
      bitrate: estado.bitrate,
      canales: estado.modoCanales,
      frecuencia: $("select-frecuencia").value,
      normalizar: $("check-normalizar").checked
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
          var indiceActual = i;
          var conv = await item.conversor.convertir(
            item.fuente,
            opciones,
            function (fraccionArchivo) {
              var globalPct = Math.round(((indiceActual + fraccionArchivo) / total) * 100);
              relleno.style.width = globalPct + "%";
              txtPorcentaje.textContent = globalPct + "%";
            },
            senal
          );
          if (senal.cancelado) break;

          var nombreSalida = crearNombreUnico(item.nombreBase, usados);
          var urlSalida = URL.createObjectURL(conv.blob);
          var resItem = {
            nombre: nombreSalida,
            blob: conv.blob,
            url: urlSalida,
            duracion: conv.duracion,
            sampleRate: conv.sampleRate,
            canales: conv.canales,
            kbps: conv.kbps,
            pesoOriginal: item.pesoOriginal || 0
          };
          estado.resultados.push(resItem);
          pesoOrigTotal += item.pesoOriginal || 0;
          pesoFinalTotal += conv.blob.size;
          agregarTarjetaResultado(resItem);
        } catch (errItem) {
          if (senal.cancelado) break;
          agregarTarjetaResultado({
            nombre: item.nombreCompleto,
            error: (errItem && errItem.message) ? errItem.message : "No se pudo convertir este audio."
          });
        }

        var pct = Math.round(((i + 1) / total) * 100);
        relleno.style.width = pct + "%";
        txtPorcentaje.textContent = pct + "%";
        await new Promise(function (r) { window.setTimeout(r, 0); });
      }

      var convertidos = estado.resultados.length;
      $("res-cantidad").textContent = convertidos + (convertidos === 1 ? " convertido" : " convertidos");
      $("res-peso-total").textContent = formatearTamano(pesoOrigTotal) + " → " + formatearTamano(pesoFinalTotal);
      $("res-ahorro-total").textContent = calcularTextoAhorro(pesoOrigTotal, pesoFinalTotal);
      $("btn-descargar-zip").disabled = convertidos === 0;

      if (convertidos > 0) {
        panelResultado.scrollIntoView({ behavior: "smooth", block: "nearest" });
        reproducirSonido("exito");
      } else if (!senal.cancelado) {
        mostrarError("No se pudo convertir ningún audio del lote.");
      }
    } finally {
      btnConvertir.disabled = false;
      btnCancelar.classList.add("oculto");
      cajaProgreso.classList.add("oculto");
      estado.senalCancelacion = null;
    }
  }

  function vaciarCola() {
    detenerPreescuchaCola();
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
    $("input-urls-audio").value = "";
    mostrarError("");
  }

  function inicializar() {
    if (window.DUtilsDropzone) {
      window.DUtilsDropzone.crear({
        contenedor: "#drop-audio",
        id: "drop-audio",
        idInput: "input-audio-file",
        accept: ".wav,.wave,.ogg,.oga,.opus,.flac,.m4a,.aac,.mp4,.m4b,.webm,.weba,.mp3,.aiff,.aif,audio/*,video/mp4,video/webm",
        multiple: true,
        icono: "subir",
        texto: "Arrastra varios audios aquí o <strong>haz clic para elegirlos</strong>",
        pista: "WAV, OGG, FLAC, M4A, WebM, MP4 y más · Lote 100% local en tu navegador",
        ariaLabel: "Seleccionar o soltar archivos de audio para convertir a MP3",
        soportaPegado: false,
        onArchivos: anadirArchivosACola,
        onError: function (msg) {
          mostrarError(msg);
        }
      });
    }

    $("btn-cargar-urls").addEventListener("click", function () {
      anadirUrlsACola($("input-urls-audio").value);
    });

    $("btn-anadir-mas").addEventListener("click", function () {
      var inputFile = $("input-audio-file");
      if (inputFile) inputFile.click();
    });

    $("btn-vaciar-cola").addEventListener("click", vaciarCola);

    // Presets y selector manual de bitrate
    var botonesBitrate = document.querySelectorAll("[data-preset-bitrate]");
    for (var i = 0; i < botonesBitrate.length; i++) {
      botonesBitrate[i].addEventListener("click", function () {
        actualizarControlesBitrate(this.getAttribute("data-preset-bitrate"));
      });
    }

    $("select-bitrate").addEventListener("change", function () {
      actualizarControlesBitrate("manual");
    });

    // Canales y frecuencia de muestreo
    var botonesCanales = document.querySelectorAll("[data-modo-canales]");
    for (var j = 0; j < botonesCanales.length; j++) {
      botonesCanales[j].addEventListener("click", function () {
        actualizarControlesCanales(this.getAttribute("data-modo-canales"));
      });
    }

    $("select-frecuencia").addEventListener("change", function () {
      actualizarControlesCanales(estado.modoCanales);
    });

    $("check-normalizar").addEventListener("change", actualizarPistaNormalizar);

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
