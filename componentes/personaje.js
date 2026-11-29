/* =========================================================
   D-Utils · Personaje central con seguimiento ocular en tiempo real
   - Arquitectura declarativa por coordenadas porcentuales
   - Soporta variantes automáticas Día / Noche para sprite e iris
   - Soporta cuencas transparentes ("detras") y sólidas ("encima")
   ========================================================= */
(function () {
  "use strict";

  var PERSONAJES = {
    "bob-esponja": {
      id: "bob-esponja",
      nombre: "Bob Esponja",
      archivo: "bob-esponja.webp",
      archivosPorMomento: {
        dia: "bob-esponja-dia.webp",
        noche: "bob-esponja.webp"
      },
      anchoBase: 2122,
      altoBase: 1984,
      modoOjos: "detras",
      miradaReposo: { x: 0, y: 0.14 },
      adorno: {
        icono: "corazonBob",
        etiqueta: "Corazón de Bob Esponja",
        efecto: "bobbing",
        audio: {
          normales: ["corazon-1.mp3", "corazon-2.mp3", "corazon-3.mp3"],
          secreto: "corazon-secreto.mp3",
          volumenNormal: 0.32,
          volumenSecreto: 0.46
        }
      },
      ojos: [
        {
          id: "izquierdo",
          cx: 37.37,
          cy: 39.92,
          ancho: 26.6,
          alto: 28.2,
          tamanoIris: 38,
          maxDespX: 25,
          maxDespY: 24,
          // Reposo por ojo: mira ligeramente hacia la nariz (x positivo = derecha hacia el centro)
          reposo: { x: 0.44, y: 0.16 },
          irisArchivo: "iris-bob-esponja.png",
          irisPorMomento: {
            dia: "iris-bob-esponja-dia.png",
            noche: "iris-bob-esponja.png"
          },
          colorIris: "#42b8f5",
          colorBordeIris: "#16618a"
        },
        {
          id: "derecho",
          cx: 63.10,
          cy: 41.63,
          ancho: 25.3,
          alto: 27.6,
          tamanoIris: 39,
          maxDespX: 25,
          maxDespY: 24,
          // Reposo por ojo: mira ligeramente hacia la nariz (x negativo = izquierda hacia el centro)
          reposo: { x: -0.44, y: 0.16 },
          irisArchivo: "iris-bob-esponja.png",
          irisPorMomento: {
            dia: "iris-bob-esponja-dia.png",
            noche: "iris-bob-esponja.png"
          },
          colorIris: "#42b8f5",
          colorBordeIris: "#16618a"
        }
      ]
    },
    "patricio": {
      id: "patricio",
      nombre: "Patricio",
      archivo: "patricio-dia.png",
      archivosPorMomento: {
        dia: "patricio-dia.png",
        noche: "patricio-dia.png"
      },
      anchoBase: 1754,
      altoBase: 1979,
      // Tamaño visual respecto al contenedor .escenario-personaje (1 = 100%)
      escalaAncho: 1.12,
      modoOjos: "detras",
      miradaReposo: { x: 0.35, y: 0.05 },
      // Tiempo quieto (ms) para mirar la hamburguesa y duración (ms) de esa transición
      mirarAdornoTrasInactividadMs: 1000,
      duracionMiradaAdornoMs: 800,
      adorno: {
        archivo: "cangreburguer.png",
        imagenesSecretas: [
          "cangreburguer-secreta-1.png",
          "cangreburguer-secreta-2.png",
          "cangreburguer-secreta-3.png",
          "cangreburguer-secreta-4.png"
        ],
        etiqueta: "Cangreburguer de Patricio",
        efecto: "bobbing",
        audio: {
          normales: ["cangreburguer-1.mp3", "cangreburguer-2.mp3", "cangreburguer-3.mp3"],
          secretos: ["cangreburguer-secreto-1.mp3", "cangreburguer-secreto-2.mp3", "cangreburguer-secreto-3.mp3"],
          volumenNormal: 0.34,
          volumenSecreto: 0.46
        }
      },
      ojos: [
        {
          id: "izquierdo",
          cx: 46.09,
          cy: 38.82,
          ancho: 11.9,
          alto: 15.0,
          radioEsclera: "36%",
          tamanoIris: 33,
          tamanoIrisAlto: 36,
          // Sesgo hacia el centro ("nariz") y amplitud del recorrido
          centroX: 16,
          centroY: 4,
          maxDespX: 25,
          maxDespY: 22,
          // Límites absolutos (% de la cuenca): minY = techo bajo el párpado
          limites: { minX: -34, maxX: 23, minY: -8, maxY: 25 },
          reposo: { x: 0.35, y: 0.05 },
          irisArchivo: "iris-patricio.png"
        },
        {
          id: "derecho",
          cx: 56.98,
          cy: 38.85,
          ancho: 11.7,
          alto: 15.0,
          radioEsclera: "36%",
          tamanoIris: 33,
          tamanoIrisAlto: 36,
          // Sesgo hacia el centro ("nariz") y amplitud del recorrido
          centroX: -16,
          centroY: 4,
          maxDespX: 25,
          maxDespY: 22,
          // Límites absolutos (% de la cuenca): minY = techo bajo el párpado
          limites: { minX: -23, maxX: 14, minY: -8, maxY: 25 },
          reposo: { x: -0.35, y: 0.05 },
          irisArchivo: "iris-patricio.png"
        }
      ]
    }
  };

  var hostActual = null;
  var adornoHostActual = null;
  var escenaEl = null;
  var spriteEl = null;
  var personajeActual = null;
  var ojosDOM = [];
  var animId = null;
  var listenersActivos = false;
  var mediaReducirMovimiento = null;
  var modoDepuracion = false;

  var objetivoPuntero = null; // { x, y } en coordenadas de viewport
  var estadoOjos = [];        // [{ curX, curY, targetX, targetY }]
  var ultimoIndiceAudioAdorno = -1;
  var ultimoIndiceAudioSecreto = -1;
  var ultimoIndiceImagenSecreta = -1;
  var timerInactividad = null;
  var timerCambioPersonaje = null;
  var timerCambioAdorno = null;
  var enIdleAdorno = false;
  var idleAnimInicioMs = 0;
  var idleAnimOrigen = [];

  // Estado compartido del adorno interactivo (se reinicia al cambiar de personaje)
  var estadoAdorno = {
    clics: 0,
    metaSecreta: 10 + Math.floor(Math.random() * 10), // Entre 10 y 20 clics
    enSecretoVisual: false
  };

  function rutaPersonajeImg(personajeId) {
    var baseAssets = (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
    return baseAssets + "personajes/" + (personajeId || "bob-esponja") + "/img/";
  }

  function obtenerMomentoActual() {
    return document.documentElement.getAttribute("data-bob-momento") === "dia" ? "dia" : "noche";
  }

  function resolverArchivoSprite(cfg, momento) {
    if (cfg.archivosPorMomento && cfg.archivosPorMomento[momento]) {
      return cfg.archivosPorMomento[momento];
    }
    return cfg.archivo;
  }

  function resolverArchivoIris(ojoCfg, momento) {
    if (ojoCfg.irisPorMomento && ojoCfg.irisPorMomento[momento]) {
      return ojoCfg.irisPorMomento[momento];
    }
    return ojoCfg.irisArchivo || null;
  }

  function reducirMovimientoActivo() {
    return !!(mediaReducirMovimiento && mediaReducirMovimiento.matches);
  }

  function crearCapaOjo(ojoCfg, baseRuta, momento) {
    var cuenca = document.createElement("div");
    cuenca.className = "personaje-cuenca";
    cuenca.setAttribute("data-ojo", ojoCfg.id);
    cuenca.style.left = ojoCfg.cx + "%";
    cuenca.style.top = ojoCfg.cy + "%";
    cuenca.style.width = ojoCfg.ancho + "%";
    cuenca.style.height = ojoCfg.alto + "%";

    var esclera = document.createElement("div");
    esclera.className = "personaje-esclera";
    if (ojoCfg.radioEsclera) {
      esclera.style.borderRadius = ojoCfg.radioEsclera;
    }

    var iris = document.createElement("div");
    iris.className = "personaje-iris";
    iris.style.width = ojoCfg.tamanoIris + "%";
    if (ojoCfg.tamanoIrisAlto) {
      iris.style.height = ojoCfg.tamanoIrisAlto + "%";
      iris.style.aspectRatio = "auto";
    }

    var archivoIris = resolverArchivoIris(ojoCfg, momento);
    var imgIris = null;

    if (archivoIris) {
      imgIris = document.createElement("img");
      imgIris.className = "personaje-iris-img";
      imgIris.src = baseRuta + archivoIris;
      imgIris.alt = "";
      imgIris.draggable = false;
      iris.appendChild(imgIris);
    } else {
      iris.classList.add("es-css");
      iris.style.setProperty("--iris-color", ojoCfg.colorIris || "#42b8f5");
      iris.style.setProperty("--iris-borde", ojoCfg.colorBordeIris || "#16618a");
      var pupila = document.createElement("div");
      pupila.className = "personaje-pupila";
      iris.appendChild(pupila);
    }

    esclera.appendChild(iris);
    cuenca.appendChild(esclera);

    var debugEl = document.createElement("div");
    debugEl.className = "personaje-debug-cuenca";
    debugEl.style.left = ojoCfg.cx + "%";
    debugEl.style.top = ojoCfg.cy + "%";
    debugEl.style.width = ojoCfg.ancho + "%";
    debugEl.style.height = ojoCfg.alto + "%";
    debugEl.setAttribute("data-label", ojoCfg.id + " (" + ojoCfg.cx + "%, " + ojoCfg.cy + "%)");

    var debugRango = document.createElement("div");
    debugRango.className = "personaje-debug-rango";
    var rMinX = (ojoCfg.limites && typeof ojoCfg.limites.minX === "number") ? ojoCfg.limites.minX : -ojoCfg.maxDespX;
    var rMaxX = (ojoCfg.limites && typeof ojoCfg.limites.maxX === "number") ? ojoCfg.limites.maxX : ojoCfg.maxDespX;
    var rMinY = (ojoCfg.limites && typeof ojoCfg.limites.minY === "number") ? ojoCfg.limites.minY : -ojoCfg.maxDespY;
    var rMaxY = (ojoCfg.limites && typeof ojoCfg.limites.maxY === "number") ? ojoCfg.limites.maxY : ojoCfg.maxDespY;
    debugRango.style.left = (50 + (rMinX + rMaxX) * 0.5) + "%";
    debugRango.style.top = (50 + (rMinY + rMaxY) * 0.5) + "%";
    debugRango.style.width = (rMaxX - rMinX) + "%";
    debugRango.style.height = (rMaxY - rMinY) + "%";
    debugEl.appendChild(debugRango);

    return {
      cfg: ojoCfg,
      cuenca: cuenca,
      iris: iris,
      imgIris: imgIris,
      debugEl: debugEl
    };
  }

  function limitarDesplazamientoOjo(cfg, x, y) {
    var lim = cfg.limites;
    var minX = (lim && typeof lim.minX === "number") ? lim.minX : -cfg.maxDespX;
    var maxX = (lim && typeof lim.maxX === "number") ? lim.maxX : cfg.maxDespX;
    var minY = (lim && typeof lim.minY === "number") ? lim.minY : -cfg.maxDespY;
    var maxY = (lim && typeof lim.maxY === "number") ? lim.maxY : cfg.maxDespY;
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y))
    };
  }

  function calcularObjetivoReposo() {
    var reposoBase = (personajeActual && personajeActual.miradaReposo) || { x: 0, y: 0 };
    for (var i = 0; i < ojosDOM.length; i++) {
      var cfg = ojosDOM[i].cfg;
      var reposoOjo = cfg.reposo || reposoBase;
      var baseX = typeof cfg.centroX === "number" ? cfg.centroX : 0;
      var baseY = typeof cfg.centroY === "number" ? cfg.centroY : 0;
      var acotado = limitarDesplazamientoOjo(
        cfg,
        baseX + reposoOjo.x * cfg.maxDespX,
        baseY + reposoOjo.y * cfg.maxDespY
      );
      estadoOjos[i].targetX = acotado.x;
      estadoOjos[i].targetY = acotado.y;
    }
  }

  function actualizarObjetivosDesdePuntero(px, py) {
    if (!ojosDOM.length) return;
    if (reducirMovimientoActivo()) {
      calcularObjetivoReposo();
      return;
    }

    for (var i = 0; i < ojosDOM.length; i++) {
      var item = ojosDOM[i];
      var cfg = item.cfg;
      var rect = item.cuenca.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;

      var baseX = typeof cfg.centroX === "number" ? cfg.centroX : 0;
      var baseY = typeof cfg.centroY === "number" ? cfg.centroY : 0;
      var centroX = rect.left + rect.width * 0.5;
      var centroY = rect.top + rect.height * 0.5;
      var dx = px - centroX;
      var dy = py - centroY;
      var dist = Math.hypot(dx, dy);

      if (dist < 0.001) {
        var centroAcotado = limitarDesplazamientoOjo(cfg, baseX, baseY);
        estadoOjos[i].targetX = centroAcotado.x;
        estadoOjos[i].targetY = centroAcotado.y;
        continue;
      }

      // Respuesta suave: escala progresiva cerca del ojo y límite dentro de la cuenca
      var radioReferencia = Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.24);
      var intensidad = Math.tanh(dist / radioReferencia);
      var nx = dx / dist;
      var ny = dy / dist;

      var acotado = limitarDesplazamientoOjo(
        cfg,
        baseX + nx * intensidad * cfg.maxDespX,
        baseY + ny * intensidad * cfg.maxDespY
      );
      estadoOjos[i].targetX = acotado.x;
      estadoOjos[i].targetY = acotado.y;
    }
  }

  function aplicarTransformacionesOjos(instantaneo) {
    var seguirAnimando = false;
    var duracionIdle = (enIdleAdorno && personajeActual && personajeActual.duracionMiradaAdornoMs) || 0;
    var usarAnimacionIdle = !instantaneo && enIdleAdorno && duracionIdle > 0 && idleAnimOrigen.length === ojosDOM.length;
    var tIdle = 1;
    var easeIdle = 1;

    if (usarAnimacionIdle) {
      var ahora = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      tIdle = Math.min(1, Math.max(0, (ahora - idleAnimInicioMs) / duracionIdle));
      easeIdle = tIdle < 0.5
        ? 2 * tIdle * tIdle
        : 1 - Math.pow(-2 * tIdle + 2, 2) / 2;
      if (tIdle < 1) {
        seguirAnimando = true;
      }
    }

    var factor = instantaneo ? 1 : 0.24;

    for (var i = 0; i < ojosDOM.length; i++) {
      var est = estadoOjos[i];
      var cfg = ojosDOM[i].cfg;

      if (usarAnimacionIdle) {
        var origen = idleAnimOrigen[i];
        est.curX = origen.x + (est.targetX - origen.x) * easeIdle;
        est.curY = origen.y + (est.targetY - origen.y) * easeIdle;
      } else {
        var diffX = est.targetX - est.curX;
        var diffY = est.targetY - est.curY;

        if (instantaneo || (Math.abs(diffX) < 0.05 && Math.abs(diffY) < 0.05)) {
          est.curX = est.targetX;
          est.curY = est.targetY;
        } else {
          est.curX += diffX * factor;
          est.curY += diffY * factor;
          seguirAnimando = true;
        }
      }

      // translate(%) es relativo al tamaño del propio iris; convertimos desde % de la cuenca
      var escalaIrisX = 100 / (cfg.tamanoIris || 38);
      var escalaIrisY = 100 / (cfg.tamanoIrisAlto || cfg.tamanoIris || 38);
      var tx = est.curX * escalaIrisX;
      var ty = est.curY * escalaIrisY;

      ojosDOM[i].iris.style.transform =
        "translate(calc(-50% + " + tx.toFixed(2) + "%), calc(-50% + " + ty.toFixed(2) + "%))";
    }

    return seguirAnimando;
  }

  function paginaConFoco() {
    if (document.hidden) return false;
    if (typeof document.hasFocus === "function") {
      return document.hasFocus();
    }
    return true;
  }

  function limpiarTemporizadorInactividad() {
    if (timerInactividad) {
      window.clearTimeout(timerInactividad);
      timerInactividad = null;
    }
  }

  function aplicarMiradaHaciaAdorno() {
    if (!ojosDOM.length || reducirMovimientoActivo()) return;
    if (adornoHostActual && !adornoHostActual.hidden) {
      var rect = adornoHostActual.getBoundingClientRect();
      if (rect.width || rect.height) {
        actualizarObjetivosDesdePuntero(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
        return;
      }
    }
    for (var i = 0; i < ojosDOM.length; i++) {
      var cfg = ojosDOM[i].cfg;
      var baseX = typeof cfg.centroX === "number" ? cfg.centroX : 0;
      var acotado = limitarDesplazamientoOjo(cfg, baseX, -0.85 * cfg.maxDespY);
      estadoOjos[i].targetX = acotado.x;
      estadoOjos[i].targetY = acotado.y;
    }
  }

  function programarInactividadAdorno() {
    limpiarTemporizadorInactividad();
    if (!personajeActual || !personajeActual.mirarAdornoTrasInactividadMs) return;
    if (!objetivoPuntero || !paginaConFoco() || reducirMovimientoActivo()) return;

    timerInactividad = window.setTimeout(function () {
      timerInactividad = null;
      if (!personajeActual || !personajeActual.mirarAdornoTrasInactividadMs) return;
      if (!objetivoPuntero || !paginaConFoco() || reducirMovimientoActivo()) return;

      idleAnimInicioMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      idleAnimOrigen = estadoOjos.map(function (est) {
        return { x: est.curX, y: est.curY };
      });
      enIdleAdorno = true;
      aplicarMiradaHaciaAdorno();
      programarActualizacion();
    }, personajeActual.mirarAdornoTrasInactividadMs);
  }

  function pasoAnimacion() {
    animId = null;
    if (!reducirMovimientoActivo()) {
      if (enIdleAdorno && paginaConFoco()) {
        aplicarMiradaHaciaAdorno();
      } else if (objetivoPuntero) {
        actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
      }
    }
    var continuar = aplicarTransformacionesOjos(false);
    if (continuar) {
      animId = window.requestAnimationFrame(pasoAnimacion);
    }
  }

  function programarActualizacion() {
    if (!animId && ojosDOM.length) {
      animId = window.requestAnimationFrame(pasoAnimacion);
    }
  }

  function actualizarMomentoVisual() {
    if (!personajeActual || !spriteEl) return;
    var momento = obtenerMomentoActual();
    var baseRuta = rutaPersonajeImg(personajeActual.id);
    var nuevoSprite = baseRuta + resolverArchivoSprite(personajeActual, momento);
    if (spriteEl.getAttribute("data-src-actual") !== nuevoSprite) {
      spriteEl.setAttribute("data-src-actual", nuevoSprite);
      spriteEl.classList.remove("sin-sprite");
      spriteEl.src = nuevoSprite;
    }

    for (var i = 0; i < ojosDOM.length; i++) {
      var item = ojosDOM[i];
      if (!item.imgIris) continue;
      var archivoIris = resolverArchivoIris(item.cfg, momento);
      if (archivoIris) {
        var nuevoIris = baseRuta + archivoIris;
        if (item.imgIris.getAttribute("data-src-actual") !== nuevoIris) {
          item.imgIris.setAttribute("data-src-actual", nuevoIris);
          item.imgIris.src = nuevoIris;
        }
      }
    }
  }

  function onPointerMove(e) {
    enIdleAdorno = false;
    objetivoPuntero = { x: e.clientX, y: e.clientY };
    programarActualizacion();
    programarInactividadAdorno();
  }

  function onPointerLeave() {
    limpiarTemporizadorInactividad();
    enIdleAdorno = false;
    objetivoPuntero = null;
    calcularObjetivoReposo();
    programarActualizacion();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      onPointerLeave();
    }
  }

  function onResize() {
    if (enIdleAdorno && paginaConFoco()) {
      aplicarMiradaHaciaAdorno();
      programarActualizacion();
    } else if (objetivoPuntero) {
      actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
      programarActualizacion();
    }
  }

  function vincularEventos() {
    if (listenersActivos) return;
    listenersActivos = true;

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave, { passive: true });
    window.addEventListener("blur", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("dutils:bob-momento-cambiado", actualizarMomentoVisual);

    mediaReducirMovimiento = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (mediaReducirMovimiento && mediaReducirMovimiento.addEventListener) {
      mediaReducirMovimiento.addEventListener("change", function () {
        if (reducirMovimientoActivo()) {
          limpiarTemporizadorInactividad();
          enIdleAdorno = false;
          objetivoPuntero = null;
          calcularObjetivoReposo();
          aplicarTransformacionesOjos(true);
        }
      });
    }
  }

  function renderizarPersonaje(id, animarEntrada) {
    if (!hostActual) return null;
    var cfg = PERSONAJES[id] || PERSONAJES["bob-esponja"];
    personajeActual = cfg;
    limpiarTemporizadorInactividad();
    enIdleAdorno = false;

    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }

    hostActual.innerHTML = "";
    ojosDOM = [];
    estadoOjos = [];

    var momento = obtenerMomentoActual();
    var baseRuta = rutaPersonajeImg(cfg.id);
    var escena = document.createElement("div");
    escena.className = "personaje-escena modo-ojos-" + (cfg.modoOjos || "detras");
    if (animarEntrada && !reducirMovimientoActivo()) {
      escena.classList.add("cambiando-entrada");
      window.setTimeout(function () {
        escena.classList.remove("cambiando-entrada");
      }, 360);
    }
    if (modoDepuracion) {
      escena.classList.add("depurar-ojos");
    }
    escena.style.aspectRatio = cfg.anchoBase + " / " + cfg.altoBase;
    if (cfg.escalaAncho) {
      escena.style.width = (cfg.escalaAncho * 100) + "%";
    }
    escena.setAttribute("data-personaje", cfg.id);
    escena.setAttribute("aria-hidden", "true");

    var capaOjos = document.createElement("div");
    capaOjos.className = "personaje-capa-ojos";

    var capaDebug = document.createElement("div");
    capaDebug.className = "personaje-capa-debug";

    for (var i = 0; i < cfg.ojos.length; i++) {
      var ojoRender = crearCapaOjo(cfg.ojos[i], baseRuta, momento);
      capaOjos.appendChild(ojoRender.cuenca);
      capaDebug.appendChild(ojoRender.debugEl);
      ojosDOM.push(ojoRender);
      estadoOjos.push({ curX: 0, curY: 0, targetX: 0, targetY: 0 });
    }

    var rutaSprite = baseRuta + resolverArchivoSprite(cfg, momento);
    var imgSprite = document.createElement("img");
    imgSprite.className = "personaje-sprite";
    imgSprite.setAttribute("data-src-actual", rutaSprite);
    imgSprite.src = rutaSprite;
    imgSprite.alt = cfg.nombre;
    imgSprite.draggable = false;
    imgSprite.loading = "eager";
    imgSprite.addEventListener("error", function () {
      escena.classList.add("sin-sprite");
    });
    spriteEl = imgSprite;

    if (cfg.modoOjos === "encima") {
      escena.appendChild(imgSprite);
      escena.appendChild(capaOjos);
    } else {
      escena.appendChild(capaOjos);
      escena.appendChild(imgSprite);
    }
    escena.appendChild(capaDebug);

    hostActual.appendChild(escena);
    escenaEl = escena;

    if (objetivoPuntero && !reducirMovimientoActivo()) {
      actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
      programarInactividadAdorno();
    } else {
      calcularObjetivoReposo();
    }
    aplicarTransformacionesOjos(true);
    actualizarAdornoPersonaje(cfg);
    return escena;
  }

  function fijarImagenAdorno(cfg, archivo) {
    if (!adornoHostActual || !cfg || !archivo) return;
    var img = adornoHostActual.querySelector(".adorno-img");
    var src = rutaPersonajeImg(cfg.id) + archivo;
    if (img) {
      img.src = src;
    } else {
      var nuevaImg = document.createElement("img");
      nuevaImg.className = "adorno-img";
      nuevaImg.src = src;
      nuevaImg.alt = "";
      nuevaImg.draggable = false;
      adornoHostActual.innerHTML = "";
      adornoHostActual.appendChild(nuevaImg);
    }
  }

  function actualizarAdornoPersonaje(cfg) {
    if (!adornoHostActual || !cfg) return;
    estadoAdorno.clics = 0;
    estadoAdorno.enSecretoVisual = false;
    estadoAdorno.metaSecreta = 10 + Math.floor(Math.random() * 10);

    var adornoCfg = cfg.adorno;
    if (!adornoCfg) {
      adornoHostActual.hidden = true;
      adornoHostActual.innerHTML = "";
      return;
    }

    adornoHostActual.hidden = false;
    adornoHostActual.setAttribute("data-efecto", adornoCfg.efecto || "bobbing");
    adornoHostActual.setAttribute("aria-label", adornoCfg.etiqueta || cfg.nombre);
    if (adornoCfg.archivo) {
      adornoHostActual.innerHTML = "";
      fijarImagenAdorno(cfg, adornoCfg.archivo);
    } else if (window.DUtilsIconos && typeof window.DUtilsIconos.obtener === "function") {
      adornoHostActual.innerHTML = window.DUtilsIconos.obtener(adornoCfg.icono);
    }
  }

  function elegirIndiceSinRepetir(longitud, ultimoIndice) {
    var indice = Math.floor(Math.random() * longitud);
    if (longitud > 1 && indice === ultimoIndice) {
      indice = (indice + 1 + Math.floor(Math.random() * (longitud - 1))) % longitud;
    }
    return indice;
  }

  function reproducirAudioAdorno(cfg, esSecreto) {
    var audioApi = window.DUtils && window.DUtils.audio;
    if (!audioApi) return;

    var audioCfg = cfg && cfg.adorno && cfg.adorno.audio;
    if (audioCfg && typeof audioApi.reproducirArchivo === "function") {
      if (esSecreto) {
        var listaSecretos = Array.isArray(audioCfg.secretos) ? audioCfg.secretos : [];
        if (listaSecretos.length > 0) {
          var idxSec = elegirIndiceSinRepetir(listaSecretos.length, ultimoIndiceAudioSecreto);
          ultimoIndiceAudioSecreto = idxSec;
          audioApi.reproducirArchivo(
            "personajes/" + cfg.id + "/audio/" + listaSecretos[idxSec],
            typeof audioCfg.volumenSecreto === "number" ? audioCfg.volumenSecreto : 0.46
          );
          return;
        }
        if (audioCfg.secreto) {
          audioApi.reproducirArchivo(
            "personajes/" + cfg.id + "/audio/" + audioCfg.secreto,
            typeof audioCfg.volumenSecreto === "number" ? audioCfg.volumenSecreto : 0.46
          );
          return;
        }
      }

      var listaNormales = Array.isArray(audioCfg.normales) ? audioCfg.normales : [];
      if (listaNormales.length > 0) {
        var indice = elegirIndiceSinRepetir(listaNormales.length, ultimoIndiceAudioAdorno);
        ultimoIndiceAudioAdorno = indice;
        audioApi.reproducirArchivo(
          "personajes/" + cfg.id + "/audio/" + listaNormales[indice],
          typeof audioCfg.volumenNormal === "number" ? audioCfg.volumenNormal : 0.32
        );
        return;
      }
    }

    if (esSecreto && typeof audioApi.corazonSecreto === "function") {
      audioApi.corazonSecreto();
    } else if (typeof audioApi.corazon === "function") {
      audioApi.corazon();
    }
  }

  function montarAdorno(contenedorId, personajeId) {
    var el = typeof contenedorId === "string"
      ? document.getElementById(contenedorId)
      : contenedorId;
    if (!el) return null;

    adornoHostActual = el;
    var cfgInicial = PERSONAJES[personajeId || (personajeActual && personajeActual.id) || "bob-esponja"];
    actualizarAdornoPersonaje(cfgInicial);

    if (!el.getAttribute("data-adorno-vinculado")) {
      el.setAttribute("data-adorno-vinculado", "1");
      var timerTocado = null;

      el.addEventListener("click", function () {
        var cfgActivo = personajeActual || cfgInicial;
        var adornoCfg = cfgActivo && cfgActivo.adorno;
        var tieneImagenesSecretas = !!(
          adornoCfg &&
          Array.isArray(adornoCfg.imagenesSecretas) &&
          adornoCfg.imagenesSecretas.length > 0
        );

        enIdleAdorno = false;
        mirarHaciaElemento(el);
        programarInactividadAdorno();

        if (tieneImagenesSecretas && estadoAdorno.enSecretoVisual) {
          estadoAdorno.enSecretoVisual = false;
          estadoAdorno.clics = 0;
          estadoAdorno.metaSecreta = 10 + Math.floor(Math.random() * 10);
          fijarImagenAdorno(cfgActivo, adornoCfg.archivo);

          el.classList.remove("adorno-tocado", "adorno-secreto");
          void el.offsetWidth;
          el.classList.add("adorno-tocado");
          reproducirAudioAdorno(cfgActivo, false);
        } else {
          estadoAdorno.clics++;
          var esSecreto = estadoAdorno.clics >= estadoAdorno.metaSecreta;

          el.classList.remove("adorno-tocado", "adorno-secreto");
          void el.offsetWidth;
          el.classList.add(esSecreto ? "adorno-secreto" : "adorno-tocado");
          reproducirAudioAdorno(cfgActivo, esSecreto);

          if (esSecreto) {
            if (tieneImagenesSecretas) {
              var idxImg = elegirIndiceSinRepetir(adornoCfg.imagenesSecretas.length, ultimoIndiceImagenSecreta);
              ultimoIndiceImagenSecreta = idxImg;
              fijarImagenAdorno(cfgActivo, adornoCfg.imagenesSecretas[idxImg]);
              estadoAdorno.enSecretoVisual = true;
            } else {
              estadoAdorno.clics = 0;
              estadoAdorno.metaSecreta = 15 + Math.floor(Math.random() * 16);
            }
          }
        }

        if (timerTocado) window.clearTimeout(timerTocado);
        timerTocado = window.setTimeout(function () {
          el.classList.remove("adorno-tocado", "adorno-secreto");
        }, 540);
      });
    }
    return el;
  }

  function montar(contenedorId, personajeId) {
    var contenedor = typeof contenedorId === "string"
      ? document.getElementById(contenedorId)
      : contenedorId;
    if (!contenedor) return null;

    hostActual = contenedor;
    if (typeof location !== "undefined" && location.search.indexOf("debugOjos=1") !== -1) {
      modoDepuracion = true;
    }

    vincularEventos();
    return renderizarPersonaje(personajeId || "bob-esponja");
  }

  function cambiarPersonaje(personajeId) {
    if (!hostActual) return null;
    var destinoId = PERSONAJES[personajeId] ? personajeId : "bob-esponja";
    if (personajeActual && personajeActual.id === destinoId) {
      return escenaEl;
    }

    if (timerCambioPersonaje) {
      window.clearTimeout(timerCambioPersonaje);
      timerCambioPersonaje = null;
    }
    if (timerCambioAdorno) {
      window.clearTimeout(timerCambioAdorno);
      timerCambioAdorno = null;
    }

    if (!escenaEl || reducirMovimientoActivo()) {
      return renderizarPersonaje(destinoId, false);
    }

    escenaEl.classList.remove("cambiando-entrada");
    escenaEl.classList.add("cambiando-salida");

    if (adornoHostActual && !adornoHostActual.hidden) {
      adornoHostActual.classList.remove("cambiando-adorno");
      void adornoHostActual.offsetWidth;
      adornoHostActual.classList.add("cambiando-adorno");
      timerCambioAdorno = window.setTimeout(function () {
        if (adornoHostActual) adornoHostActual.classList.remove("cambiando-adorno");
      }, 360);
    }

    timerCambioPersonaje = window.setTimeout(function () {
      timerCambioPersonaje = null;
      renderizarPersonaje(destinoId, true);
    }, 180);
    return escenaEl;
  }

  function mirarHaciaElemento(el) {
    if (!el || !ojosDOM.length || reducirMovimientoActivo()) return;
    var rect = el.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    enIdleAdorno = false;
    objetivoPuntero = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5
    };
    programarActualizacion();
  }

  function centrarMirada() {
    limpiarTemporizadorInactividad();
    enIdleAdorno = false;
    objetivoPuntero = null;
    calcularObjetivoReposo();
    programarActualizacion();
  }

  function registrarPersonaje(config) {
    if (!config || !config.id) return;
    PERSONAJES[config.id] = config;
  }

  function depurar(activo) {
    modoDepuracion = !!activo;
    if (escenaEl) {
      escenaEl.classList.toggle("depurar-ojos", modoDepuracion);
    }
  }

  window.DUtilsPersonaje = {
    montar: montar,
    montarAdorno: montarAdorno,
    cambiarPersonaje: cambiarPersonaje,
    mirarHaciaElemento: mirarHaciaElemento,
    centrarMirada: centrarMirada,
    registrarPersonaje: registrarPersonaje,
    depurar: depurar
  };
})();
