/* =========================================================
   D-Utils · Personaje central con seguimiento ocular en tiempo real
   - Arquitectura declarativa por coordenadas porcentuales
   - Soporta cuencas transparentes ("detras") y sólidas ("encima")
   - Permite iris por imagen PNG o generado por CSS
   ========================================================= */
(function () {
  "use strict";

  var PERSONAJES = {
    "bob-esponja": {
      id: "bob-esponja",
      nombre: "Bob Esponja",
      archivo: "bob-esponja.webp",
      anchoBase: 2122,
      altoBase: 1984,
      modoOjos: "detras",
      miradaReposo: { x: 0, y: -0.22 },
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
          irisArchivo: "iris-bob-esponja.png",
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
          irisArchivo: "iris-bob-esponja.png",
          colorIris: "#42b8f5",
          colorBordeIris: "#16618a"
        }
      ]
    }
  };

  var hostActual = null;
  var escenaEl = null;
  var personajeActual = null;
  var ojosDOM = [];
  var animId = null;
  var listenersActivos = false;
  var mediaReducirMovimiento = null;
  var modoDepuracion = false;

  var objetivoPuntero = null; // { x, y } en coordenadas de viewport
  var estadoOjos = [];        // [{ curX, curY, targetX, targetY }]

  function rutaPersonajes() {
    var baseAssets = (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
    return baseAssets + "img/bob-esponja/personajes/";
  }

  function reducirMovimientoActivo() {
    return !!(mediaReducirMovimiento && mediaReducirMovimiento.matches);
  }

  function crearCapaOjo(ojoCfg, baseRuta) {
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

    if (ojoCfg.irisArchivo) {
      var imgIris = document.createElement("img");
      imgIris.className = "personaje-iris-img";
      imgIris.src = baseRuta + ojoCfg.irisArchivo;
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

    return {
      cfg: ojoCfg,
      cuenca: cuenca,
      iris: iris
    };
  }

  function calcularObjetivoReposo() {
    var reposo = (personajeActual && personajeActual.miradaReposo) || { x: 0, y: 0 };
    for (var i = 0; i < ojosDOM.length; i++) {
      var cfg = ojosDOM[i].cfg;
      estadoOjos[i].targetX = reposo.x * cfg.maxDespX;
      estadoOjos[i].targetY = reposo.y * cfg.maxDespY;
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

    var baseRuta = rutaPersonajes();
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

    for (var i = 0; i < cfg.ojos.length; i++) {
      var ojoRender = crearCapaOjo(cfg.ojos[i], baseRuta);
      capaOjos.appendChild(ojoRender.cuenca);
      ojosDOM.push(ojoRender);
      estadoOjos.push({ curX: 0, curY: 0, targetX: 0, targetY: 0 });
    }

    var imgSprite = document.createElement("img");
    imgSprite.className = "personaje-sprite";
    imgSprite.src = baseRuta + cfg.archivo;
    imgSprite.alt = cfg.nombre;
    imgSprite.draggable = false;
    imgSprite.loading = "eager";
    imgSprite.addEventListener("error", function () {
      escena.classList.add("sin-sprite");
    });

    if (cfg.modoOjos === "encima") {
      escena.appendChild(imgSprite);
      escena.appendChild(capaOjos);
    } else {
      escena.appendChild(capaOjos);
      escena.appendChild(imgSprite);
    }

    hostActual.appendChild(escena);
    escenaEl = escena;

    calcularObjetivoReposo();
    aplicarTransformacionesOjos(true);
    return escena;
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
    cambiarPersonaje: cambiarPersonaje,
    mirarHaciaElemento: mirarHaciaElemento,
    centrarMirada: centrarMirada,
    registrarPersonaje: registrarPersonaje,
    depurar: depurar
  };
})();
