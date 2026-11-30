/* =========================================================
   D-Utils · Utilidades Comunes del Núcleo
   window.DUtilsUtil: almacenamiento, formatos, portapapeles,
   descargas Blob, saneamiento HTML y audio seguro.
   ========================================================= */
(function (global) {
  "use strict";
  if (global.DUtilsUtil && global.DUtilsUtil._inicializado) return;

  function leerLS(clave, porDefecto) {
    try {
      var val = global.localStorage.getItem(clave);
      return val === null ? (porDefecto !== undefined ? porDefecto : null) : val;
    } catch (e) {
      return porDefecto !== undefined ? porDefecto : null;
    }
  }

  function guardarLS(clave, valor) {
    try {
      global.localStorage.setItem(clave, valor);
      return true;
    } catch (e) {
      return false;
    }
  }

  function formatearTamano(bytes, opciones) {
    var opc = opciones || {};
    var textoVacio = opc.textoVacio !== undefined ? opc.textoVacio : "0 B";
    var decimalesMB = opc.decimalesMB !== undefined ? opc.decimalesMB : 2;
    var b = Number(bytes);
    if (!isFinite(b) || b <= 0) return textoVacio;
    if (b < 1024) return Math.round(b) + " B";
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
    if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(decimalesMB) + " MB";
    return (b / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  }

  function formatearDuracion(segundos, opciones) {
    var opc = opciones || {};
    var textoVacio = opc.textoVacio !== undefined ? opc.textoVacio : "0:00";
    var num = Number(segundos);
    if (!isFinite(num) || num <= 0) return textoVacio;

    var total = opc.truncar ? Math.floor(num) : Math.round(num);
    if (total <= 0) return textoVacio;

    var horas = opc.conHoras ? Math.floor(total / 3600) : 0;
    var resto = opc.conHoras ? (total % 3600) : total;
    var mins = Math.floor(resto / 60);
    var segs = resto % 60;
    var segsTxt = segs < 10 ? "0" + segs : String(segs);

    if (horas > 0) {
      return horas + ":" + (mins < 10 ? "0" + mins : mins) + ":" + segsTxt;
    }
    var minsTxt = (opc.rellenarMinutos && mins < 10) ? "0" + mins : String(mins);
    return minsTxt + ":" + segsTxt;
  }

  function escaparHtml(texto) {
    return String(texto == null ? "" : texto)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fallbackCopiarTexto(texto) {
    try {
      var ta = document.createElement("textarea");
      ta.value = texto;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "-9999px";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function copiarPortapapeles(texto) {
    if (!texto) return Promise.resolve(false);
    var txt = String(texto);
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === "function") {
      return global.navigator.clipboard.writeText(txt).then(
        function () { return true; },
        function () { return fallbackCopiarTexto(txt); }
      );
    }
    return Promise.resolve(fallbackCopiarTexto(txt));
  }

  function leerPortapapeles() {
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.readText === "function") {
      return global.navigator.clipboard.readText().then(
        function (txt) { return txt ? txt.trim() : ""; },
        function () { return ""; }
      );
    }
    return Promise.resolve("");
  }

  function descargarBlob(blob, nombreArchivo, esperaRevocarMs) {
    if (!blob) return;
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo || "descarga";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    var espera = typeof esperaRevocarMs === "number" ? esperaRevocarMs : 10000;
    global.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, espera);
  }

  function reproducirSonido(tipo) {
    var fn = global.DUtils && global.DUtils.audio && global.DUtils.audio[tipo || "accion"];
    if (typeof fn === "function") fn();
  }

  global.DUtilsUtil = {
    _inicializado: true,
    leerLS: leerLS,
    guardarLS: guardarLS,
    formatearTamano: formatearTamano,
    formatearDuracion: formatearDuracion,
    escaparHtml: escaparHtml,
    copiarPortapapeles: copiarPortapapeles,
    leerPortapapeles: leerPortapapeles,
    descargarBlob: descargarBlob,
    reproducirSonido: reproducirSonido
  };
})(window);
