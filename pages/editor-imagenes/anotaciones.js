/* =========================================================
   D-Utils · Editor de imágenes · Capa Vectorial de Anotaciones
   - Formas: rectángulo, círculo/elipse (borde, relleno, suave)
   - Flecha con cabeza proporcional y alineación a 45° con Shift
   - Lápiz / pincel suavizado con curvas cuadráticas
   - Círculos numerados secuenciales (estilo KDE Gwenview)
   - Texto multilínea con fuente, tamaño, color y contorno legible
   - Hit-testing, selección, movimiento y redimensionado por tiradores
   ========================================================= */
(function (global) {
  "use strict";

  var contadorId = 1;

  function generarId() {
    return "anot_" + (contadorId++) + "_" + Date.now();
  }

  function hexARgba(hex, alfa) {
    var limpio = String(hex || "#e62020").replace("#", "");
    if (limpio.length === 3) {
      limpio = limpio[0] + limpio[0] + limpio[1] + limpio[1] + limpio[2] + limpio[2];
    }
    var num = parseInt(limpio, 16);
    if (isNaN(num)) return "rgba(230, 32, 32, " + alfa + ")";
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    return "rgba(" + r + ", " + g + ", " + b + ", " + alfa + ")";
  }

  function esColorClaro(hex) {
    var limpio = String(hex || "#e62020").replace("#", "");
    if (limpio.length === 3) {
      limpio = limpio[0] + limpio[0] + limpio[1] + limpio[1] + limpio[2] + limpio[2];
    }
    var num = parseInt(limpio, 16);
    if (isNaN(num)) return false;
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    var luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminancia > 0.68;
  }

  function normalizarRect(x1, y1, x2, y2, forzarCuadrado) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    if (forzarCuadrado) {
      var lado = Math.max(Math.abs(dx), Math.abs(dy));
      dx = (dx < 0 ? -1 : 1) * lado;
      dy = (dy < 0 ? -1 : 1) * lado;
    }
    var rx = dx >= 0 ? x1 : x1 + dx;
    var ry = dy >= 0 ? y1 : y1 + dy;
    return {
      x: rx,
      y: ry,
      w: Math.abs(dx),
      h: Math.abs(dy)
    };
  }

  function alinearFlecha45(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var dist = Math.hypot(dx, dy);
    if (dist < 1) return { x: x2, y: y2 };
    var ang = Math.atan2(dy, dx);
    var paso = Math.PI / 4;
    var angAlineado = Math.round(ang / paso) * paso;
    return {
      x: x1 + Math.cos(angAlineado) * dist,
      y: y1 + Math.sin(angAlineado) * dist
    };
  }

  function distanciaPuntoSegmento(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    var t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function medirTextoCaja(ctx, a) {
    var tam = a.tamano || 32;
    var fuente = a.fuente || "Rubik, sans-serif";
    var lineas = String(a.texto || "").split(/\r?\n/);
    if (!lineas.length) lineas = [""];

    ctx.save();
    ctx.font = "700 " + tam + "px " + fuente;
    var maxAncho = 24;
    for (var i = 0; i < lineas.length; i++) {
      var m = ctx.measureText(lineas[i] || " ");
      if (m.width > maxAncho) maxAncho = m.width;
    }
    ctx.restore();

    var altoLinea = tam * 1.24;
    return {
      x: a.x,
      y: a.y,
      w: maxAncho,
      h: Math.max(altoLinea, lineas.length * altoLinea),
      altoLinea: altoLinea,
      lineas: lineas
    };
  }

  function dibujarUna(ctx, a) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (a.tipo === "rectangulo") {
      var x = a.x;
      var y = a.y;
      var w = a.w;
      var h = a.h;
      if (a.modoRelleno === "relleno") {
        ctx.fillStyle = a.color;
        ctx.fillRect(x, y, w, h);
      } else if (a.modoRelleno === "suave") {
        ctx.fillStyle = hexARgba(a.color, 0.25);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.grosor;
        ctx.strokeRect(x, y, w, h);
      } else {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.grosor;
        ctx.strokeRect(x, y, w, h);
      }
    } else if (a.tipo === "circulo") {
      var cx = a.x + a.w / 2;
      var cy = a.y + a.h / 2;
      var rx = Math.max(0.5, Math.abs(a.w) / 2);
      var ry = Math.max(0.5, Math.abs(a.h) / 2);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (a.modoRelleno === "relleno") {
        ctx.fillStyle = a.color;
        ctx.fill();
      } else if (a.modoRelleno === "suave") {
        ctx.fillStyle = hexARgba(a.color, 0.25);
        ctx.fill();
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.grosor;
        ctx.stroke();
      } else {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.grosor;
        ctx.stroke();
      }
    } else if (a.tipo === "flecha") {
      var dx = a.x2 - a.x1;
      var dy = a.y2 - a.y1;
      var longitud = Math.hypot(dx, dy);
      if (longitud >= 1) {
        var ang = Math.atan2(dy, dx);
        var largoCabeza = Math.min(longitud * 0.6, Math.max(14, a.grosor * 3.6));
        var anchoCabeza = largoCabeza * 0.72;
        var baseX = a.x2 - Math.cos(ang) * (largoCabeza * 0.78);
        var baseY = a.y2 - Math.sin(ang) * (largoCabeza * 0.78);

        ctx.strokeStyle = a.color;
        ctx.fillStyle = a.color;
        ctx.lineWidth = a.grosor;

        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        ctx.lineTo(baseX, baseY);
        ctx.stroke();

        var perpX = -Math.sin(ang) * (anchoCabeza * 0.55);
        var perpY = Math.cos(ang) * (anchoCabeza * 0.55);
        var atrasX = a.x2 - Math.cos(ang) * largoCabeza;
        var atrasY = a.y2 - Math.sin(ang) * largoCabeza;

        ctx.beginPath();
        ctx.moveTo(a.x2, a.y2);
        ctx.lineTo(atrasX + perpX, atrasY + perpY);
        ctx.lineTo(atrasX - perpX, atrasY - perpY);
        ctx.closePath();
        ctx.fill();
      }
    } else if (a.tipo === "lapiz") {
      var pts = a.puntos || [];
      if (pts.length === 1) {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, Math.max(1, a.grosor / 2), 0, Math.PI * 2);
        ctx.fill();
      } else if (pts.length > 1) {
        ctx.strokeStyle = a.color;
        ctx.lineWidth = a.grosor;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length - 1; i++) {
          var midX = (pts[i].x + pts[i + 1].x) / 2;
          var midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        var ultimo = pts[pts.length - 1];
        ctx.lineTo(ultimo.x, ultimo.y);
        ctx.stroke();
      }
    } else if (a.tipo === "numero") {
      var r = Math.max(10, a.radio || 20);
      var claro = esColorClaro(a.color);
      var colorBorde = claro ? "#111827" : "#ffffff";
      var colorTexto = claro ? "#111827" : "#ffffff";

      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = Math.max(3, r * 0.22);
      ctx.shadowOffsetY = Math.max(1, r * 0.08);

      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "transparent";
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.strokeStyle = colorBorde;
      ctx.stroke();

      var textoNum = String(a.valor);
      var escalaFuente = textoNum.length >= 3 ? 0.85 : (textoNum.length === 2 ? 1.02 : 1.15);
      ctx.fillStyle = colorTexto;
      ctx.font = "800 " + Math.round(r * escalaFuente) + "px Rubik, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(textoNum, a.x, a.y + r * 0.04);
    } else if (a.tipo === "texto") {
      var info = medirTextoCaja(ctx, a);
      var tam = a.tamano || 32;
      var fuente = a.fuente || "Rubik, sans-serif";
      ctx.font = "700 " + tam + "px " + fuente;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";

      var claroTxt = esColorClaro(a.color);
      var colorContorno = claroTxt ? "rgba(15, 23, 42, 0.92)" : "rgba(255, 255, 255, 0.92)";

      for (var li = 0; li < info.lineas.length; li++) {
        var linea = info.lineas[li];
        var ty = a.y + li * info.altoLinea;
        if (a.conFondo) {
          ctx.lineWidth = Math.max(3, Math.round(tam * 0.16));
          ctx.strokeStyle = colorContorno;
          ctx.strokeText(linea, a.x, ty);
        }
        ctx.fillStyle = a.color;
        ctx.fillText(linea, a.x, ty);
      }
    }

    ctx.restore();
  }

  function obtenerCaja(a, ctx) {
    if (!a) return { x: 0, y: 0, w: 0, h: 0 };
    if (a.tipo === "rectangulo" || a.tipo === "circulo") {
      return { x: a.x, y: a.y, w: a.w, h: a.h };
    }
    if (a.tipo === "flecha") {
      var minX = Math.min(a.x1, a.x2);
      var minY = Math.min(a.y1, a.y2);
      return {
        x: minX,
        y: minY,
        w: Math.abs(a.x2 - a.x1),
        h: Math.abs(a.y2 - a.y1)
      };
    }
    if (a.tipo === "lapiz") {
      var pts = a.puntos || [];
      if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
      var lx1 = pts[0].x, ly1 = pts[0].y, lx2 = pts[0].x, ly2 = pts[0].y;
      for (var i = 1; i < pts.length; i++) {
        if (pts[i].x < lx1) lx1 = pts[i].x;
        if (pts[i].y < ly1) ly1 = pts[i].y;
        if (pts[i].x > lx2) lx2 = pts[i].x;
        if (pts[i].y > ly2) ly2 = pts[i].y;
      }
      var pad = (a.grosor || 4) / 2;
      return {
        x: lx1 - pad,
        y: ly1 - pad,
        w: Math.max(8, (lx2 - lx1) + pad * 2),
        h: Math.max(8, (ly2 - ly1) + pad * 2)
      };
    }
    if (a.tipo === "numero") {
      var r = a.radio || 20;
      return { x: a.x - r, y: a.y - r, w: r * 2, h: r * 2 };
    }
    if (a.tipo === "texto") {
      return medirTextoCaja(ctx, a);
    }
    return { x: 0, y: 0, w: 0, h: 0 };
  }

  function obtenerTiradores(a) {
    if (!a) return [];
    if (a.tipo === "rectangulo" || a.tipo === "circulo") {
      return [
        { id: "nw", x: a.x, y: a.y },
        { id: "ne", x: a.x + a.w, y: a.y },
        { id: "se", x: a.x + a.w, y: a.y + a.h },
        { id: "sw", x: a.x, y: a.y + a.h }
      ];
    }
    if (a.tipo === "flecha") {
      return [
        { id: "p1", x: a.x1, y: a.y1 },
        { id: "p2", x: a.x2, y: a.y2 }
      ];
    }
    return [];
  }

  function dibujarMarcoSeleccion(ctx, a, escalaCss) {
    if (!a) return;
    var factor = escalaCss > 0 ? (1 / escalaCss) : 1;
    var caja = obtenerCaja(a, ctx);
    var pad = 4 * factor;

    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2 * factor;
    ctx.setLineDash([6 * factor, 4 * factor]);
    ctx.strokeRect(caja.x - pad, caja.y - pad, caja.w + pad * 2, caja.h + pad * 2);

    ctx.strokeStyle = "#111827";
    ctx.lineDashOffset = 5 * factor;
    ctx.strokeRect(caja.x - pad, caja.y - pad, caja.w + pad * 2, caja.h + pad * 2);
    ctx.setLineDash([]);

    var tiradores = obtenerTiradores(a);
    var radioHandle = 5.5 * factor;
    for (var i = 0; i < tiradores.length; i++) {
      var t = tiradores[i];
      ctx.fillStyle = "#f4a800";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8 * factor;
      ctx.beginPath();
      ctx.arc(t.x, t.y, radioHandle, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderizarLista(ctx, lista, idSeleccionada, escalaCss) {
    var items = lista || [];
    var seleccionada = null;
    for (var i = 0; i < items.length; i++) {
      dibujarUna(ctx, items[i]);
      if (idSeleccionada && items[i].id === idSeleccionada) {
        seleccionada = items[i];
      }
    }
    if (seleccionada) {
      dibujarMarcoSeleccion(ctx, seleccionada, escalaCss);
    }
  }

  function impactarTirador(a, px, py, tolerancia) {
    var tiradores = obtenerTiradores(a);
    var tol = Math.max(8, tolerancia || 12);
    for (var i = 0; i < tiradores.length; i++) {
      if (Math.hypot(px - tiradores[i].x, py - tiradores[i].y) <= tol) {
        return tiradores[i].id;
      }
    }
    return null;
  }

  function impactarUna(a, px, py, ctx, tolerancia) {
    var tol = Math.max(6, tolerancia || 8);

    if (a.tipo === "rectangulo") {
      var dentroRect = px >= a.x - tol && px <= a.x + a.w + tol && py >= a.y - tol && py <= a.y + a.h + tol;
      if (!dentroRect) return false;
      if (a.modoRelleno && a.modoRelleno !== "borde") return true;
      var tolBorde = tol + (a.grosor || 4) / 2;
      var enIzq = Math.abs(px - a.x) <= tolBorde;
      var enDer = Math.abs(px - (a.x + a.w)) <= tolBorde;
      var enTop = Math.abs(py - a.y) <= tolBorde;
      var enBot = Math.abs(py - (a.y + a.h)) <= tolBorde;
      return enIzq || enDer || enTop || enBot;
    }

    if (a.tipo === "circulo") {
      var cx = a.x + a.w / 2;
      var cy = a.y + a.h / 2;
      var rx = Math.max(4, a.w / 2);
      var ry = Math.max(4, a.h / 2);
      var norm = ((px - cx) * (px - cx)) / (rx * rx) + ((py - cy) * (py - cy)) / (ry * ry);
      if (a.modoRelleno && a.modoRelleno !== "borde") {
        return norm <= 1.15;
      }
      var margen = (tol + (a.grosor || 4) / 2) / Math.min(rx, ry);
      var minN = Math.max(0, 1 - margen);
      var maxN = 1 + margen;
      return norm >= minN * minN && norm <= maxN * maxN;
    }

    if (a.tipo === "flecha") {
      return distanciaPuntoSegmento(px, py, a.x1, a.y1, a.x2, a.y2) <= tol + (a.grosor || 4);
    }

    if (a.tipo === "lapiz") {
      var pts = a.puntos || [];
      if (pts.length === 1) {
        return Math.hypot(px - pts[0].x, py - pts[0].y) <= tol + (a.grosor || 4) / 2;
      }
      var lim = tol + (a.grosor || 4) / 2;
      for (var i = 0; i < pts.length - 1; i++) {
        if (distanciaPuntoSegmento(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= lim) {
          return true;
        }
      }
      return false;
    }

    if (a.tipo === "numero") {
      return Math.hypot(px - a.x, py - a.y) <= (a.radio || 20) + tol * 0.5;
    }

    if (a.tipo === "texto") {
      var caja = medirTextoCaja(ctx, a);
      return px >= caja.x - tol && px <= caja.x + caja.w + tol && py >= caja.y - tol && py <= caja.y + caja.h + tol;
    }

    return false;
  }

  function impactarLista(lista, px, py, ctx, tolerancia) {
    for (var i = lista.length - 1; i >= 0; i--) {
      if (impactarUna(lista[i], px, py, ctx, tolerancia)) {
        return lista[i];
      }
    }
    return null;
  }

  function moverAnotacion(a, dx, dy) {
    if (!a) return;
    if (a.tipo === "rectangulo" || a.tipo === "circulo" || a.tipo === "numero" || a.tipo === "texto") {
      a.x += dx;
      a.y += dy;
    } else if (a.tipo === "flecha") {
      a.x1 += dx;
      a.y1 += dy;
      a.x2 += dx;
      a.y2 += dy;
    } else if (a.tipo === "lapiz" && Array.isArray(a.puntos)) {
      for (var i = 0; i < a.puntos.length; i++) {
        a.puntos[i].x += dx;
        a.puntos[i].y += dy;
      }
    }
  }

  function redimensionarPorTirador(a, tiradorId, px, py, forzarProporcion) {
    if (!a || !tiradorId) return;
    if (a.tipo === "flecha") {
      if (tiradorId === "p1") {
        if (forzarProporcion) {
          var pA1 = alinearFlecha45(a.x2, a.y2, px, py);
          a.x1 = pA1.x;
          a.y1 = pA1.y;
        } else {
          a.x1 = px;
          a.y1 = py;
        }
      } else if (tiradorId === "p2") {
        if (forzarProporcion) {
          var pA2 = alinearFlecha45(a.x1, a.y1, px, py);
          a.x2 = pA2.x;
          a.y2 = pA2.y;
        } else {
          a.x2 = px;
          a.y2 = py;
        }
      }
      return;
    }

    if (a.tipo === "rectangulo" || a.tipo === "circulo") {
      var anclaX = (tiradorId === "nw" || tiradorId === "sw") ? (a.x + a.w) : a.x;
      var anclaY = (tiradorId === "nw" || tiradorId === "ne") ? (a.y + a.h) : a.y;
      var rect = normalizarRect(anclaX, anclaY, px, py, forzarProporcion);
      a.x = rect.x;
      a.y = rect.y;
      a.w = Math.max(4, rect.w);
      a.h = Math.max(4, rect.h);
    }
  }

  global.DUtilsEditorAnotaciones = {
    generarId: generarId,
    normalizarRect: normalizarRect,
    alinearFlecha45: alinearFlecha45,
    renderizarLista: renderizarLista,
    dibujarUna: dibujarUna,
    obtenerCaja: obtenerCaja,
    impactarTirador: impactarTirador,
    impactarLista: impactarLista,
    moverAnotacion: moverAnotacion,
    redimensionarPorTirador: redimensionarPorTirador
  };
})(window);
