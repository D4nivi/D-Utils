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

    var iris = document.createElement("div");
    iris.className = "personaje-iris";
    iris.style.width = ojoCfg.tamanoIris + "%";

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
    debugRango.style.width = (ojoCfg.maxDespX * 2) + "%";
    debugRango.style.height = (ojoCfg.maxDespY * 2) + "%";
    debugEl.appendChild(debugRango);

    return {
      cfg: ojoCfg,
      cuenca: cuenca,
      iris: iris,
      imgIris: imgIris,
      debugEl: debugEl
    };
  }

  function calcularObjetivoReposo() {
    var reposoBase = (personajeActual && personajeActual.miradaReposo) || { x: 0, y: 0 };
    for (var i = 0; i < ojosDOM.length; i++) {
      var cfg = ojosDOM[i].cfg;
      var reposoOjo = cfg.reposo || reposoBase;
      estadoOjos[i].targetX = reposoOjo.x * cfg.maxDespX;
      estadoOjos[i].targetY = reposoOjo.y * cfg.maxDespY;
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
      var rect = item.cuenca.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;

      var centroX = rect.left + rect.width * 0.5;
      var centroY = rect.top + rect.height * 0.5;
      var dx = px - centroX;
      var dy = py - centroY;
      var dist = Math.hypot(dx, dy);

      if (dist < 0.001) {
        estadoOjos[i].targetX = 0;
        estadoOjos[i].targetY = 0;
        continue;
      }

      // Respuesta suave: escala progresiva cerca del ojo y límite elíptico dentro de la cuenca
      var radioReferencia = Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.24);
      var intensidad = Math.tanh(dist / radioReferencia);
      var nx = dx / dist;
      var ny = dy / dist;

      estadoOjos[i].targetX = nx * intensidad * item.cfg.maxDespX;
      estadoOjos[i].targetY = ny * intensidad * item.cfg.maxDespY;
    }
  }

  function aplicarTransformacionesOjos(instantaneo) {
    var seguirAnimando = false;
    var factor = instantaneo ? 1 : 0.24;

    for (var i = 0; i < ojosDOM.length; i++) {
      var est = estadoOjos[i];
      var cfg = ojosDOM[i].cfg;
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

      // translate(%) es relativo al tamaño del propio iris; convertimos desde % de la cuenca
      var escalaIris = 100 / (cfg.tamanoIris || 38);
      var tx = est.curX * escalaIris;
      var ty = est.curY * escalaIris;

      ojosDOM[i].iris.style.transform =
        "translate(calc(-50% + " + tx.toFixed(2) + "%), calc(-50% + " + ty.toFixed(2) + "%))";
    }

    return seguirAnimando;
  }

  function pasoAnimacion() {
    animId = null;
    if (objetivoPuntero && !reducirMovimientoActivo()) {
      actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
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
    objetivoPuntero = { x: e.clientX, y: e.clientY };
    programarActualizacion();
  }

  function onPointerLeave() {
    objetivoPuntero = null;
    calcularObjetivoReposo();
    programarActualizacion();
  }

  function onResize() {
    if (objetivoPuntero) {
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
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("dutils:bob-momento-cambiado", actualizarMomentoVisual);

    mediaReducirMovimiento = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (mediaReducirMovimiento && mediaReducirMovimiento.addEventListener) {
      mediaReducirMovimiento.addEventListener("change", function () {
        if (reducirMovimientoActivo()) {
          objetivoPuntero = null;
          calcularObjetivoReposo();
          aplicarTransformacionesOjos(true);
        }
      });
    }
  }

  function renderizarPersonaje(id) {
    if (!hostActual) return null;
    var cfg = PERSONAJES[id] || PERSONAJES["bob-esponja"];
    personajeActual = cfg;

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
    if (modoDepuracion) {
      escena.classList.add("depurar-ojos");
    }
    escena.style.aspectRatio = cfg.anchoBase + " / " + cfg.altoBase;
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

    calcularObjetivoReposo();
    aplicarTransformacionesOjos(true);
    actualizarAdornoPersonaje(cfg);
    return escena;
  }

  function actualizarAdornoPersonaje(cfg) {
    if (!adornoHostActual || !cfg) return;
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
      var imgAdorno = document.createElement("img");
      imgAdorno.className = "adorno-img";
      imgAdorno.src = rutaPersonajeImg(cfg.id) + adornoCfg.archivo;
      imgAdorno.alt = "";
      imgAdorno.draggable = false;
      adornoHostActual.innerHTML = "";
      adornoHostActual.appendChild(imgAdorno);
    } else if (window.DUtilsIconos && typeof window.DUtilsIconos.obtener === "function") {
      adornoHostActual.innerHTML = window.DUtilsIconos.obtener(adornoCfg.icono);
    }
  }

  function reproducirAudioAdorno(cfg, esSecreto) {
    var audioApi = window.DUtils && window.DUtils.audio;
    if (!audioApi) return;

    var audioCfg = cfg && cfg.adorno && cfg.adorno.audio;
    if (audioCfg && typeof audioApi.reproducirArchivo === "function") {
      if (esSecreto && audioCfg.secreto) {
        audioApi.reproducirArchivo(
          "personajes/" + cfg.id + "/audio/" + audioCfg.secreto,
          typeof audioCfg.volumenSecreto === "number" ? audioCfg.volumenSecreto : 0.46
        );
        return;
      }

      var listaNormales = Array.isArray(audioCfg.normales) ? audioCfg.normales : [];
      if (listaNormales.length > 0) {
        var indice = Math.floor(Math.random() * listaNormales.length);
        if (listaNormales.length > 1 && indice === ultimoIndiceAudioAdorno) {
          indice = (indice + 1 + Math.floor(Math.random() * (listaNormales.length - 1))) % listaNormales.length;
        }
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
      var clicsAdorno = 0;
      var metaSecreta = 10 + Math.floor(Math.random() * 10); // Entre 10 y 20 clics

      el.addEventListener("click", function () {
        clicsAdorno++;
        var esSecreto = clicsAdorno >= metaSecreta;
        var cfgActivo = personajeActual || cfgInicial;

        el.classList.remove("adorno-tocado", "adorno-secreto");
        void el.offsetWidth;
        el.classList.add(esSecreto ? "adorno-secreto" : "adorno-tocado");
        mirarHaciaElemento(el);

        reproducirAudioAdorno(cfgActivo, esSecreto);

        if (esSecreto) {
          clicsAdorno = 0;
          metaSecreta = 15 + Math.floor(Math.random() * 16);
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
    return renderizarPersonaje(personajeId);
  }

  function mirarHaciaElemento(el) {
    if (!el || !ojosDOM.length || reducirMovimientoActivo()) return;
    var rect = el.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    objetivoPuntero = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5
    };
    programarActualizacion();
  }

  function centrarMirada() {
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
