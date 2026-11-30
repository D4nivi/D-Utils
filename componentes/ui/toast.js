/* =========================================================
   D-Utils · Componente de Notificaciones Flotantes (Toast)
   Acompaña a componentes/ui/css/toast.css
   ========================================================= */
(function (global) {
  "use strict";

  var ID_CONTENEDOR = "dutils-toast-container";

  /**
   * Muestra una notificación flotante apilable en la esquina inferior derecha.
   * @param {string} mensaje - Texto a mostrar.
   * @param {"ok"|"warn"|"error"|"info"} [tipo="info"] - Nivel visual de la alerta.
   * @param {number} [duracionMs=3200] - Duración antes de desvanecerse.
   */
  function mostrar(mensaje, tipo, duracionMs) {
    if (!mensaje || typeof document === "undefined") return;

    var tipoFinal = tipo || "info";
    var tiempo = (typeof duracionMs === "number" && duracionMs > 0) ? duracionMs : 3200;

    var contenedor = document.getElementById(ID_CONTENEDOR);
    if (!contenedor) {
      contenedor = document.createElement("div");
      contenedor.id = ID_CONTENEDOR;
      contenedor.className = "dutils-toast-container";
      document.body.appendChild(contenedor);
    }

    var toast = document.createElement("div");
    toast.className = "dutils-toast toast-" + tipoFinal;
    toast.setAttribute("role", "alert");
    toast.textContent = String(mensaje);
    contenedor.appendChild(toast);

    global.setTimeout(function () {
      toast.classList.add("toast-salida");
      global.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, tiempo);
  }

  global.DUtilsToast = {
    mostrar: mostrar
  };
})(window);
