/* =========================================================
   D-Utils · Fondo Dinámico de Burbujas y Transición de Entrada
   - Burbujas iridiscentes ascendentes sobre <canvas> transparente
   - Transición inicial con burbujas.gif al entrar a cualquier página
   - Detección de DPR, resize, visibilidad y prefers-reduced-motion
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsFondo && window.DUtilsFondo._inicializado) return;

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
  var transicionTimers = [];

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

  function limpiarTimersTransicion() {
    while (transicionTimers.length) {
      window.clearTimeout(transicionTimers.pop());
    }
  }

  function reproducirTransicionBurbujas(forzar) {
    if (!document.body) return;
    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) return;
    if (!forzar && transicionInicialReproducida) return;
    transicionInicialReproducida = true;

    limpiarTimersTransicion();
    var previo = document.getElementById("dutils-bob-transicion");
    if (previo && previo.parentNode) {
      previo.parentNode.removeChild(previo);
    }

    var rutaBase = (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
    var srcGif = rutaBase + "img/burbujas.gif?t=" + Date.now();

    var overlay = document.createElement("div");
    overlay.id = "dutils-bob-transicion";
    overlay.setAttribute("aria-hidden", "true");

    var img = document.createElement("img");
    img.alt = "";
    img.src = srcGif;
    overlay.appendChild(img);
    document.body.appendChild(overlay);

    if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.transicionBurbujas === "function") {
      window.DUtils.audio.transicionBurbujas();
    }

    transicionTimers.push(window.setTimeout(function () {
      overlay.classList.add("saliendo");
    }, 1150));

    transicionTimers.push(window.setTimeout(function () {
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    }, 1390));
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

  function iniciar() {
    if (window.DUtilsFondo && window.DUtilsFondo._inicializado && canvas) {
      return;
    }
    crearOEncontrarCanvas();
    redimensionar();

    mediaReducirMovimiento = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (mediaReducirMovimiento && mediaReducirMovimiento.addEventListener) {
      mediaReducirMovimiento.addEventListener("change", onPreferenciaMovimientoCambiada);
    }

    window.addEventListener("resize", redimensionar, { passive: true });
    document.addEventListener("visibilitychange", onVisibilidadCambiada);
    window.addEventListener("pageshow", function (e) {
      if (e && e.persisted) {
        limpiarTimersTransicion();
        var overlayResidual = document.getElementById("dutils-bob-transicion");
        if (overlayResidual && overlayResidual.parentNode) {
          overlayResidual.parentNode.removeChild(overlayResidual);
        }
        if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
          renderizarFotogramaEstatico();
        } else if (!document.hidden) {
          reanudar();
        }
      }
    });

    if (mediaReducirMovimiento && mediaReducirMovimiento.matches) {
      renderizarFotogramaEstatico();
    } else {
      reanudar();
      reproducirTransicionBurbujas(false);
    }
  }

  window.DUtilsFondo = {
    _inicializado: true,
    iniciar: iniciar,
    pausar: pausar,
    reanudar: reanudar,
    redimensionar: redimensionar,
    reproducirTransicionBurbujas: reproducirTransicionBurbujas
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (!canvas) iniciar();
    });
  } else {
    iniciar();
  }
})();
