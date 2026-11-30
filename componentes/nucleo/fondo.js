/* =========================================================
   D-Utils · Fondo Dinámico de Burbujas y Motor de Transiciones
   - Burbujas iridiscentes ascendentes sobre <canvas> transparente
   - Motor extensible de transiciones coordinadas (punto ciego,
     precarga en paralelo, tiempo mínimo, timeout seguro y cancelación)
   - Transición inicial con burbujas.gif al entrar a cualquier página
   - Detección de DPR, resize, visibilidad y prefers-reduced-motion
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsFondo && window.DUtilsFondo._inicializado) return;

  var TIMEOUT_SEGURO_DEFECTO_MS = 4500;

  var canvas = null;
  var ctx = null;
  var animId = null;
  var ejecutando = false;

  var ancho = 0;
  var alto = 0;
  var dpr = 1;

  var ultimoTiempo = 0;
  var tiempoAcumulado = 0;
  var mediaReducirMovimiento = null;

  var burbujas = [];
  var anchoBurbujas = 0;
  var transicionInicialReproducida = false;
  var contadorTransiciones = 0;
  var transicionActiva = null;
  var blobGifBurbujas = null;
  var precargaGifIniciada = false;
  var TRANSICIONES = {};

  function crearOEncontrarCanvas() {
    canvas = document.getElementById("dutils-fondo-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "dutils-fondo-canvas";
      canvas.setAttribute("aria-hidden", "true");
      if (document.body) {
        document.body.insertBefore(canvas, document.body.firstChild);
      } else {
        document.documentElement.appendChild(canvas);
      }
    }
    ctx = canvas.getContext("2d", { alpha: true });
  }

  function redimensionar() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;

    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    canvas.style.width = ancho + "px";
    canvas.style.height = alto + "px";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
      renderizarFotogramaEstatico();
    }
  }

  // ---------- MOTOR DE BURBUJAS ASCENDENTES ----------

  function crearBurbuja(desdeAbajo) {
    var r = 8 + Math.pow(Math.random(), 1.35) * 26;
    var profundidad = 0.45 + ((r - 8) / 26) * 0.55;
    return {
      r: r,
      xBase: Math.random() * Math.max(ancho, 320),
      y: desdeAbajo
        ? (alto + r * (1.4 + Math.random() * 4))
        : (Math.random() * (alto + r * 2) - r),
      vy: 30 + (r * 1.15) + Math.random() * 20,
      wobbleAmp: 6 + Math.random() * 18,
      wobbleFreq: 0.0008 + Math.random() * 0.0014,
      wobblePhase: Math.random() * Math.PI * 2,
      squishFreq: 0.002 + Math.random() * 0.0025,
      squishPhase: Math.random() * Math.PI * 2,
      squishAmp: 0.03 + Math.random() * 0.045,
      profundidad: profundidad
    };
  }

  function asegurarBurbujas() {
    var objetivo = Math.max(20, Math.min(44, Math.round(ancho / 38)));
    if (burbujas.length === 0) {
      for (var i = 0; i < objetivo; i++) {
        burbujas.push(crearBurbuja(false));
      }
    } else if (burbujas.length < objetivo) {
      while (burbujas.length < objetivo) {
        burbujas.push(crearBurbuja(true));
      }
    } else if (burbujas.length > objetivo) {
      burbujas.length = objetivo;
    }

    if (anchoBurbujas > 0 && anchoBurbujas !== ancho) {
      var ratioX = ancho / anchoBurbujas;
      for (var j = 0; j < burbujas.length; j++) {
        burbujas[j].xBase *= ratioX;
      }
    }
    anchoBurbujas = ancho;
  }

  function actualizarYRenderizarBurbujas(deltaMs, estatico) {
    ctx.clearRect(0, 0, ancho, alto);
    asegurarBurbujas();

    var esNoche = document.documentElement.getAttribute("data-bob-momento") === "noche";
    var dt = estatico ? 0 : (deltaMs / 1000);
    var t = tiempoAcumulado;

    for (var i = 0; i < burbujas.length; i++) {
      var b = burbujas[i];
      if (!estatico) {
        b.y -= b.vy * dt;
        if (b.y < -b.r * 2.3) {
          burbujas[i] = crearBurbuja(true);
          b = burbujas[i];
        }
      }

      var bx = b.xBase + Math.sin(t * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
      var squish = Math.sin(t * b.squishFreq + b.squishPhase) * b.squishAmp;
      var alfa = b.profundidad * (esNoche ? 0.92 : 0.82);

      ctx.save();
      ctx.translate(bx, b.y);
      ctx.scale(1 + squish, 1 - squish * 0.8);

      // Cuerpo translúcido de la burbuja con brillo iridiscente interior
      var grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.08, 0, 0, b.r);
      grad.addColorStop(0.0, "rgba(255, 255, 255, " + (0.14 * alfa) + ")");
      grad.addColorStop(0.55, "rgba(170, 240, 255, " + (0.07 * alfa) + ")");
      grad.addColorStop(0.84, "rgba(255, 196, 236, " + (0.15 * alfa) + ")");
      grad.addColorStop(1.0, "rgba(255, 255, 255, " + (0.42 * alfa) + ")");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      // Contorno exterior fino luminoso
      ctx.lineWidth = Math.max(1, b.r * 0.065);
      ctx.strokeStyle = "rgba(230, 250, 255, " + (0.62 * alfa) + ")";
      ctx.stroke();

      // Arco iridiscente superior (cian / violeta)
      ctx.lineWidth = Math.max(1.2, b.r * 0.09);
      ctx.strokeStyle = "rgba(110, 235, 255, " + (0.58 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.9, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();

      // Arco iridiscente inferior (rosa / ámbar)
      ctx.strokeStyle = "rgba(255, 175, 210, " + (0.52 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.88, Math.PI * 0.15, Math.PI * 0.82);
      ctx.stroke();

      // Reflejo especular principal
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.85 * alfa) + ")";
      ctx.save();
      ctx.translate(-b.r * 0.36, -b.r * 0.36);
      ctx.rotate(-0.68);
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 0.24, b.r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Punto secundario de brillo
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.65 * alfa) + ")";
      ctx.beginPath();
      ctx.arc(-b.r * 0.16, -b.r * 0.56, Math.max(1.1, b.r * 0.065), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // ---------- MOTOR DE TRANSICIONES COORDINADAS ----------

  function debeReducirMovimiento() {
    if (mediaReducirMovimiento) return !!mediaReducirMovimiento.matches;
    if (window.matchMedia) {
      mediaReducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
      return !!mediaReducirMovimiento.matches;
    }
    return false;
  }

  function esThenable(valor) {
    return !!(valor && (typeof valor === "object" || typeof valor === "function") && typeof valor.then === "function");
  }

  function obtenerRutaAssets() {
    return (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
  }

  function limpiarOverlayResidual() {
    var previo = document.getElementById("dutils-bob-transicion");
    if (previo && previo.parentNode) {
      previo.parentNode.removeChild(previo);
    }
  }

  function precargarGifBurbujas() {
    if (precargaGifIniciada || blobGifBurbujas) return;
    if (typeof window.fetch !== "function" || !window.URL || typeof window.URL.createObjectURL !== "function") {
      return;
    }
    var protocolo = (window.location && window.location.protocol) || "";
    if (protocolo !== "http:" && protocolo !== "https:") {
      return;
    }
    precargaGifIniciada = true;

    var urlGif = obtenerRutaAssets() + "img/burbujas.gif";
    window.fetch(urlGif, { cache: "force-cache" })
      .then(function (resp) {
        if (!resp || !resp.ok) return null;
        return resp.blob();
      })
      .then(function (blob) {
        if (blob && blob.size > 0) {
          blobGifBurbujas = blob;
        }
      })
      .catch(function () {
        /* fallback silencioso a URL directa con marca temporal */
      });
  }

  function normalizarDefinicionTransicion(nombre, def) {
    if (!nombre || typeof nombre !== "string" || !def || typeof def.montar !== "function") {
      return null;
    }
    return {
      nombre: nombre,
      puntoCiegoMs: (typeof def.puntoCiegoMs === "number" && def.puntoCiegoMs >= 0) ? def.puntoCiegoMs : 420,
      inicioSalidaMs: (typeof def.inicioSalidaMs === "number" && def.inicioSalidaMs >= 0) ? def.inicioSalidaMs : 1150,
      maxInicioSalidaMs: (typeof def.maxInicioSalidaMs === "number" && def.maxInicioSalidaMs >= 0) ? def.maxInicioSalidaMs : null,
      duracionSalidaMs: (typeof def.duracionSalidaMs === "number" && def.duracionSalidaMs >= 0) ? def.duracionSalidaMs : 240,
      esperaVisualMaxMs: (typeof def.esperaVisualMaxMs === "number" && def.esperaVisualMaxMs >= 0) ? def.esperaVisualMaxMs : 350,
      montar: def.montar
    };
  }

  function registrarTransicion(nombre, definicion) {
    var normalizada = normalizarDefinicionTransicion(nombre, definicion);
    if (!normalizada) return false;
    TRANSICIONES[normalizada.nombre] = normalizada;
    return true;
  }

  // Transición por defecto: cortina de burbujas (burbujas.gif, 22 fotogramas / 1360 ms).
  // maxInicioSalidaMs fija una única pasada visual para evitar que el GIF vuelva a arrancar en bucle.
  registrarTransicion("burbujas", {
    puntoCiegoMs: 420,
    inicioSalidaMs: 1150,
    maxInicioSalidaMs: 1150,
    duracionSalidaMs: 240,
    esperaVisualMaxMs: 350,
    montar: function (entorno) {
      limpiarOverlayResidual();

      var overlay = document.createElement("div");
      overlay.id = "dutils-bob-transicion";
      overlay.setAttribute("data-transicion-tipo", "burbujas");
      overlay.setAttribute("aria-hidden", "true");

      var img = document.createElement("img");
      img.alt = "";
      img.decoding = "sync";

      var urlBlobCreada = null;
      var srcGif = "";
      if (blobGifBurbujas && window.URL && typeof window.URL.createObjectURL === "function") {
        try {
          urlBlobCreada = window.URL.createObjectURL(blobGifBurbujas);
          srcGif = urlBlobCreada;
        } catch (e) {
          urlBlobCreada = null;
        }
      }
      if (!srcGif) {
        srcGif = entorno.rutaAssets + "img/burbujas.gif?t=" + Date.now();
      }

      var notificado = false;
      var timerEsperaImg = null;
      function notificarLista() {
        if (notificado) return;
        notificado = true;
        if (timerEsperaImg) {
          window.clearTimeout(timerEsperaImg);
          timerEsperaImg = null;
        }
        img.onload = null;
        img.onerror = null;
        if (typeof entorno.alEstarListaVisual === "function") {
          entorno.alEstarListaVisual();
        }
      }

      img.onload = notificarLista;
      img.onerror = notificarLista;
      img.src = srcGif;

      overlay.appendChild(img);
      document.body.appendChild(overlay);

      if (!entorno.silencioso && window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.transicionBurbujas === "function") {
        window.DUtils.audio.transicionBurbujas();
      }

      if (img.complete && img.naturalWidth > 0) {
        notificarLista();
      } else {
        timerEsperaImg = window.setTimeout(notificarLista, entorno.esperaVisualMaxMs);
      }

      return {
        overlay: overlay,
        iniciarSalida: function () {
          overlay.classList.add("saliendo");
        },
        desmontar: function () {
          if (timerEsperaImg) {
            window.clearTimeout(timerEsperaImg);
            timerEsperaImg = null;
          }
          img.onload = null;
          img.onerror = null;
          if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }
          if (urlBlobCreada && window.URL && typeof window.URL.revokeObjectURL === "function") {
            try {
              window.URL.revokeObjectURL(urlBlobCreada);
            } catch (e) { /* ignorar */ }
            urlBlobCreada = null;
          }
        }
      };
    }
  });

  function programarTimerEstado(estado, fn, delayMs) {
    var id = window.setTimeout(function () {
      var idx = estado.timers.indexOf(id);
      if (idx !== -1) estado.timers.splice(idx, 1);
      fn();
    }, delayMs);
    estado.timers.push(id);
    return id;
  }

  function limpiarTimersEstado(estado) {
    while (estado.timers.length) {
      window.clearTimeout(estado.timers.pop());
    }
  }

  function esperarThenables(lista, alCompletar) {
    var pendientes = [];
    for (var i = 0; i < lista.length; i++) {
      if (esThenable(lista[i])) {
        pendientes.push(lista[i]);
      }
    }
    if (!pendientes.length) {
      alCompletar();
      return;
    }

    var restantes = pendientes.length;
    var llamado = false;
    function marcarUno(err, esError) {
      if (esError && typeof console !== "undefined" && console.error) {
        console.error("[D-Utils] Error en promesa de transición:", err);
      }
      restantes -= 1;
      if (restantes <= 0 && !llamado) {
        llamado = true;
        alCompletar();
      }
    }

    for (var j = 0; j < pendientes.length; j++) {
      (function (thenable) {
        var yaResuelta = false;
        thenable.then(
          function () {
            if (yaResuelta) return;
            yaResuelta = true;
            marcarUno(null, false);
          },
          function (err) {
            if (yaResuelta) return;
            yaResuelta = true;
            marcarUno(err, true);
          }
        );
      })(pendientes[j]);
    }
  }

  function cancelarEstado(estado) {
    if (!estado || estado.cancelada || estado.terminada) return;
    estado.cancelada = true;
    estado.terminada = true;
    limpiarTimersEstado(estado);

    if (transicionActiva === estado) {
      transicionActiva = null;
    }

    var listeners = estado.listenersCancelar.slice();
    estado.listenersCancelar.length = 0;
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i]();
      } catch (err) {
        if (typeof console !== "undefined" && console.error) {
          console.error("[D-Utils] Error en alCancelar de transición:", err);
        }
      }
    }

    if (estado.instanciaVisual && typeof estado.instanciaVisual.desmontar === "function") {
      try {
        estado.instanciaVisual.desmontar();
      } catch (e) { /* ignorar */ }
    } else {
      limpiarOverlayResidual();
    }

    if (typeof estado.resolverPromesa === "function") {
      var resolver = estado.resolverPromesa;
      estado.resolverPromesa = null;
      resolver({
        completada: false,
        cancelada: true,
        porTimeout: false,
        reducida: estado.reducida,
        tipo: estado.tipo
      });
    }
  }

  function cancelarTransicion() {
    if (transicionActiva) {
      cancelarEstado(transicionActiva);
    } else {
      limpiarOverlayResidual();
    }
  }

  function enTransicion() {
    return !!(transicionActiva && !transicionActiva.cancelada && !transicionActiva.terminada);
  }

  function ejecutarTransicion(opciones) {
    var opts = opciones || {};
    var tipoSolicitado = (typeof opts.tipo === "string" && opts.tipo) ? opts.tipo : "burbujas";
    var def = TRANSICIONES[tipoSolicitado] || TRANSICIONES.burbujas;

    // Cancelar limpiamente cualquier transición previa en curso (navegaciones rápidas)
    if (transicionActiva) {
      cancelarEstado(transicionActiva);
    }

    contadorTransiciones += 1;
    var reducida = debeReducirMovimiento() || !document.body;
    var timeoutBase = (typeof opts.timeoutSeguroMs === "number" && opts.timeoutSeguroMs > 0)
      ? opts.timeoutSeguroMs
      : TIMEOUT_SEGURO_DEFECTO_MS;
    var timeoutSeguroMs = reducida
      ? timeoutBase
      : Math.max(timeoutBase, def.puntoCiegoMs + 400);

    var estado = {
      id: contadorTransiciones,
      tipo: def.nombre,
      reducida: reducida,
      cancelada: false,
      saliendo: false,
      visualTerminada: false,
      trabajoTerminado: false,
      terminada: false,
      porTimeout: false,
      yaEjecutoAlCubrir: false,
      timers: [],
      listenersCancelar: [],
      instanciaVisual: null,
      resolverPromesa: null
    };

    var contexto = {
      id: estado.id,
      tipo: estado.tipo,
      reducida: estado.reducida,
      cancelada: function () {
        return estado.cancelada;
      },
      alCancelar: function (fn) {
        if (typeof fn !== "function") return;
        if (estado.cancelada) {
          try { fn(); } catch (err) { /* ignorar */ }
          return;
        }
        if (!estado.terminada) {
          estado.listenersCancelar.push(fn);
        }
      }
    };

    transicionActiva = estado;

    return new Promise(function (resolve) {
      estado.resolverPromesa = resolve;

      function desmontarVisualSiSigueActiva() {
        if (estado.instanciaVisual && typeof estado.instanciaVisual.desmontar === "function") {
          var inst = estado.instanciaVisual;
          estado.instanciaVisual = null;
          try {
            inst.desmontar();
          } catch (e) { /* ignorar */ }
        }
      }

      function finalizarCompletada() {
        if (estado.cancelada || estado.terminada) return;
        estado.terminada = true;
        limpiarTimersEstado(estado);
        estado.listenersCancelar.length = 0;

        desmontarVisualSiSigueActiva();
        if (transicionActiva === estado) {
          transicionActiva = null;
        }

        var resolver = estado.resolverPromesa;
        estado.resolverPromesa = null;
        if (typeof resolver === "function") {
          resolver({
            completada: true,
            cancelada: false,
            porTimeout: estado.porTimeout,
            reducida: estado.reducida,
            tipo: estado.tipo
          });
        }
      }

      function intentarFinalizar() {
        if (estado.cancelada || estado.terminada) return;
        if (estado.visualTerminada && estado.trabajoTerminado) {
          finalizarCompletada();
        }
      }

      function completarSalidaVisual() {
        if (estado.cancelada || estado.terminada || estado.visualTerminada) return;
        estado.visualTerminada = true;
        desmontarVisualSiSigueActiva();
        intentarFinalizar();
      }

      function iniciarSalidaVisual() {
        if (estado.cancelada || estado.saliendo || estado.terminada) return;
        estado.saliendo = true;

        if (estado.instanciaVisual && typeof estado.instanciaVisual.iniciarSalida === "function") {
          try {
            estado.instanciaVisual.iniciarSalida();
          } catch (e) { /* ignorar */ }
        }

        if (def.duracionSalidaMs <= 0) {
          completarSalidaVisual();
          return;
        }
        programarTimerEstado(estado, completarSalidaVisual, def.duracionSalidaMs);
      }

      function invocarAlCubrirSeguro() {
        if (estado.cancelada || estado.yaEjecutoAlCubrir) return null;
        estado.yaEjecutoAlCubrir = true;
        if (typeof opts.alCubrir !== "function") return null;
        try {
          return opts.alCubrir(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alCubrir de transición:", err);
          }
          return null;
        }
      }

      function invocarAlTimeoutSeguro() {
        if (estado.cancelada || typeof opts.alTimeout !== "function") return;
        try {
          opts.alTimeout(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alTimeout de transición:", err);
          }
        }
      }

      // 1. Callback de inicio en paralelo (t = 0 ms, p. ej. precarga de iframe)
      var promesaInicio = null;
      if (typeof opts.alIniciar === "function") {
        try {
          promesaInicio = opts.alIniciar(contexto);
        } catch (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[D-Utils] Error en alIniciar de transición:", err);
          }
        }
        if (estado.cancelada) return;
      }

      // 2. Camino inmediato para prefers-reduced-motion: reduce (o sin body)
      if (reducida) {
        var promesaCubrirReducida = invocarAlCubrirSeguro();
        if (estado.cancelada) return;

        var promesasReducidas = [promesaInicio, promesaCubrirReducida];
        var hayPromesasReducidas = esThenable(promesaInicio) || esThenable(promesaCubrirReducida);

        if (!hayPromesasReducidas) {
          finalizarCompletada();
          return;
        }

        programarTimerEstado(estado, function () {
          if (estado.cancelada || estado.terminada) return;
          estado.porTimeout = true;
          invocarAlTimeoutSeguro();
          if (estado.cancelada) return;
          finalizarCompletada();
        }, timeoutSeguroMs);

        esperarThenables(promesasReducidas, function () {
          if (estado.cancelada || estado.terminada) return;
          finalizarCompletada();
        });
        return;
      }

      // 3. Camino visual coordinado (cortina animada)
      var marcaInicioVisual = 0;
      var cronometroArrancado = false;
      var visualLista = false;
      var montajeTerminado = false;

      // Timeout de seguridad global desde t = 0 ms
      programarTimerEstado(estado, function () {
        if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;
        estado.porTimeout = true;
        estado.trabajoTerminado = true;
        if (!estado.yaEjecutoAlCubrir) {
          invocarAlCubrirSeguro();
          if (estado.cancelada) return;
        }
        invocarAlTimeoutSeguro();
        if (estado.cancelada) return;
        if (estado.visualTerminada) {
          intentarFinalizar();
        } else {
          iniciarSalidaVisual();
        }
      }, timeoutSeguroMs);

      function arrancarCronometroVisual() {
        if (cronometroArrancado || estado.cancelada || estado.terminada) return;
        cronometroArrancado = true;
        marcaInicioVisual = Date.now();

        // Evita que GIFs en bucle infinito inicien una segunda pasada si la carga tarda más
        if (def.maxInicioSalidaMs !== null) {
          programarTimerEstado(estado, iniciarSalidaVisual, def.maxInicioSalidaMs);
        }

        function enPuntoCiego() {
          if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;

          var promesaCubrir = invocarAlCubrirSeguro();
          if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;

          esperarThenables([promesaInicio, promesaCubrir], function () {
            if (estado.cancelada || estado.terminada || estado.trabajoTerminado) return;
            estado.trabajoTerminado = true;

            if (estado.visualTerminada) {
              intentarFinalizar();
              return;
            }
            if (estado.saliendo) return;

            var transcurrido = Date.now() - marcaInicioVisual;
            var restante = Math.max(0, def.inicioSalidaMs - transcurrido);
            if (restante > 0) {
              programarTimerEstado(estado, iniciarSalidaVisual, restante);
            } else {
              iniciarSalidaVisual();
            }
          });
        }

        if (def.puntoCiegoMs <= 0) {
          enPuntoCiego();
        } else {
          programarTimerEstado(estado, enPuntoCiego, def.puntoCiegoMs);
        }
      }

      function marcarVisualLista() {
        if (visualLista || estado.cancelada || estado.saliendo || estado.terminada) return;
        visualLista = true;
        if (montajeTerminado) {
          arrancarCronometroVisual();
        }
      }

      try {
        estado.instanciaVisual = def.montar({
          rutaAssets: obtenerRutaAssets(),
          silencioso: !!opts.silencioso,
          esperaVisualMaxMs: def.esperaVisualMaxMs,
          alEstarListaVisual: marcarVisualLista
        });
      } catch (err) {
        if (typeof console !== "undefined" && console.error) {
          console.error("[D-Utils] Error al montar transición:", err);
        }
        visualLista = true;
      }

      montajeTerminado = true;
      if (estado.cancelada || estado.terminada) return;

      // Si el montaje ya avisó (o si una transición personalizada no llama a alEstarListaVisual),
      // garantizamos que el cronómetro arranque como máximo tras esperaVisualMaxMs.
      if (visualLista) {
        arrancarCronometroVisual();
      } else {
        programarTimerEstado(estado, marcarVisualLista, def.esperaVisualMaxMs);
      }
    });
  }

  function reproducirTransicionBurbujas(forzar) {
    if (!document.body) return null;
    if (debeReducirMovimiento()) return null;
    if (!forzar && transicionInicialReproducida) return null;
    transicionInicialReproducida = true;
    return ejecutarTransicion({ tipo: "burbujas" });
  }

  function bucleAnimacion(marcaTiempo) {
    if (!ejecutando) return;

    if (!ultimoTiempo) ultimoTiempo = marcaTiempo;
    var delta = Math.min(marcaTiempo - ultimoTiempo, 50);
    ultimoTiempo = marcaTiempo;

    tiempoAcumulado += delta;
    actualizarYRenderizarBurbujas(delta, false);

    animId = window.requestAnimationFrame(bucleAnimacion);
  }

  function renderizarFotogramaEstatico() {
    actualizarYRenderizarBurbujas(0, true);
  }

  function onVisibilidadCambiada() {
    if (document.hidden) {
      pausar();
    } else {
      reanudar();
    }
  }

  function onPreferenciaMovimientoCambiada(e) {
    if (e.matches) {
      pausar();
      renderizarFotogramaEstatico();
    } else {
      reanudar();
    }
  }

  function pausar() {
    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }
    ejecutando = false;
  }

  function reanudar() {
    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
      renderizarFotogramaEstatico();
      return;
    }
    if (!ejecutando) {
      ejecutando = true;
      ultimoTiempo = 0;
      animId = window.requestAnimationFrame(bucleAnimacion);
    }
  }

  var listenerMovimientoRegistrado = false;

  function iniciar() {
    if (window.DUtilsFondo && window.DUtilsFondo._inicializado && canvas) {
      return;
    }
    crearOEncontrarCanvas();
    redimensionar();

    if (!mediaReducirMovimiento && window.matchMedia) {
      mediaReducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
    }
    if (!listenerMovimientoRegistrado && mediaReducirMovimiento && mediaReducirMovimiento.addEventListener) {
      listenerMovimientoRegistrado = true;
      mediaReducirMovimiento.addEventListener("change", onPreferenciaMovimientoCambiada);
    }

    window.addEventListener("resize", redimensionar, { passive: true });
    document.addEventListener("visibilitychange", onVisibilidadCambiada);
    window.addEventListener("pageshow", function (e) {
      if (e && e.persisted) {
        cancelarTransicion();
        if (debeReducirMovimiento()) {
          renderizarFotogramaEstatico();
        } else if (!document.hidden) {
          reanudar();
        }
      }
    });

    precargarGifBurbujas();

    if (debeReducirMovimiento()) {
      renderizarFotogramaEstatico();
    } else {
      reanudar();
      if (document.documentElement.getAttribute("data-shell-arranque") !== "herramienta") {
        reproducirTransicionBurbujas(false);
      }
    }
  }

  window.DUtilsFondo = {
    _inicializado: true,
    iniciar: iniciar,
    pausar: pausar,
    reanudar: reanudar,
    redimensionar: redimensionar,
    reproducirTransicionBurbujas: reproducirTransicionBurbujas,
    ejecutarTransicion: ejecutarTransicion,
    cancelarTransicion: cancelarTransicion,
    enTransicion: enTransicion,
    registrarTransicion: registrarTransicion
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (!canvas) iniciar();
    });
  } else {
    iniciar();
  }
})();
