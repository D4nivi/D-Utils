/* =========================================================
   D-Utils · Componente de Pie de Página (Footer)
   - Información local del navegador
   - Atajos de teclado interactivos (/ Buscar, Esc Limpiar, M SFX, R Radio)
   - Reutilizable en la portada y en todas las páginas de herramientas
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsFooter && window.DUtilsFooter._inicializado) return;

  var ATAJOS_DEFECTO = [
    { tecla: "/", descripcion: "Buscar", accion: "buscar", titulo: "Buscar utilidad o enfocar buscador (/ o Ctrl+K)" },
    { tecla: "Esc", descripcion: "Limpiar", accion: "limpiar", titulo: "Limpiar búsqueda o deseleccionar (Esc)" },
    { tecla: "M", descripcion: "SFX", accion: "sfx", titulo: "Activar o silenciar efectos de sonido (M)" },
    { tecla: "R", descripcion: "Radio", accion: "radio", titulo: "Reproducir o pausar la radio (R)" }
  ];

  var TEXTO_DEFECTO = "D-Utils · Funciona 100% en tu navegador";

  function reproducirClick() {
    if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.click === "function") {
      try {
        window.DUtils.audio.click();
      } catch (e) {
        /* audio no disponible o silenciado */
      }
    }
  }

  function ejecutarAccionAtajo(accion) {
    if (accion !== "vista-prev" && accion !== "vista-next") {
      reproducirClick();
    }

    if (accion === "vista-prev" || accion === "vista-next") {
      var idBtn = accion === "vista-prev" ? "btn-vista-prev" : "btn-vista-next";
      var btnVista = document.getElementById(idBtn);
      if (btnVista && !btnVista.disabled) {
        btnVista.click();
      }
      return;
    }

    if (accion === "buscar") {
      var buscador = document.getElementById("buscador") ||
                     document.getElementById("buscador-simbolos") ||
                     document.querySelector('input[type="search"]') ||
                     document.querySelector('input[placeholder*="Buscar"]');
      if (buscador) {
        buscador.focus();
        if (typeof buscador.select === "function") buscador.select();
      }
      return;
    }

    if (accion === "limpiar") {
      var inputActivo = document.getElementById("buscador") ||
                        document.getElementById("buscador-simbolos") ||
                        document.querySelector('input[type="search"]');
      if (inputActivo && (inputActivo.value || document.activeElement === inputActivo)) {
        inputActivo.value = "";
        inputActivo.dispatchEvent(new Event("input", { bubbles: true }));
        inputActivo.blur();
      }
      return;
    }

    if (accion === "sfx") {
      if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.alternar === "function") {
        window.DUtils.audio.alternar();
      }
      return;
    }

    if (accion === "radio") {
      if (window.DUtilsRadio && typeof window.DUtilsRadio.alternar === "function") {
        window.DUtilsRadio.alternar();
      }
      return;
    }
  }

  /**
   * Crea el elemento DOM del pie de página
   */
  function crear(opciones) {
    opciones = opciones || {};
    var texto = typeof opciones.texto === "string" ? opciones.texto : TEXTO_DEFECTO;
    var atajos = Array.isArray(opciones.atajos) ? opciones.atajos : ATAJOS_DEFECTO;

    var footer = document.createElement("footer");
    footer.className = "system-footer";

    var telemetria = document.createElement("div");
    telemetria.className = "system-telemetry";
    telemetria.textContent = texto;

    var contenedorAtajos = document.createElement("div");
    contenedorAtajos.className = "system-shortcuts";
    contenedorAtajos.setAttribute("role", "toolbar");
    contenedorAtajos.setAttribute("aria-label", "Atajos de teclado");

    atajos.forEach(function (a) {
      var item = document.createElement("span");
      item.className = "shortcut-item";
      if (a.accion) {
        item.setAttribute("data-accion", a.accion);
        item.setAttribute("role", "button");
        item.setAttribute("tabindex", "0");
        if (a.titulo) item.setAttribute("title", a.titulo);

        item.addEventListener("click", function () {
          ejecutarAccionAtajo(a.accion);
        });

        item.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            ejecutarAccionAtajo(a.accion);
          }
        });
      }

      var kbd = document.createElement("kbd");
      kbd.textContent = a.tecla;

      item.appendChild(kbd);
      item.appendChild(document.createTextNode(" " + a.descripcion));
      contenedorAtajos.appendChild(item);
    });

    footer.appendChild(telemetria);
    footer.appendChild(contenedorAtajos);
    return footer;
  }

  /**
   * Monta el footer en el contenedor indicado o al final de <main> o <body>
   */
  function montar(contenedor, opciones) {
    opciones = opciones || {};
    var existente = document.querySelector(".system-footer");
    if (existente && !opciones.reemplazar) {
      return existente;
    }

    var host = null;
    if (typeof contenedor === "string") {
      host = document.querySelector(contenedor);
    } else if (contenedor && contenedor.nodeType === 1) {
      host = contenedor;
    } else {
      host = document.getElementById("footer-host") || document.querySelector("main") || document.body;
    }

    if (!host && !existente) return null;

    var footer = crear(opciones);
    if (existente) {
      existente.replaceWith(footer);
    } else if (host.id === "footer-host") {
      host.replaceWith(footer);
    } else {
      host.appendChild(footer);
    }
    return footer;
  }

  window.DUtilsFooter = {
    _inicializado: true,
    crear: crear,
    montar: montar,
    ejecutarAccion: ejecutarAccionAtajo,
    atajosPorDefecto: ATAJOS_DEFECTO
  };
  window.DUtilsPie = window.DUtilsFooter;

  function autoMontar() {
    if (!document.querySelector(".system-footer")) {
      montar();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMontar);
  } else {
    autoMontar();
  }
})();
