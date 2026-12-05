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
          irisArchivo: "iris-bob-esponja.webp",
          irisPorMomento: {
            dia: "iris-bob-esponja-dia.webp",
            noche: "iris-bob-esponja.webp"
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
          irisArchivo: "iris-bob-esponja.webp",
          irisPorMomento: {
            dia: "iris-bob-esponja-dia.webp",
            noche: "iris-bob-esponja.webp"
          },
          colorIris: "#42b8f5",
          colorBordeIris: "#16618a"
        }
      ]
    },
    "patricio": {
      id: "patricio",
      nombre: "Patricio",
      archivo: "patricio-dia.webp",
      archivosPorMomento: {
        dia: "patricio-dia.webp",
        noche: "patricio-noche.webp"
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
        archivo: "cangreburguer.webp",
        imagenesSecretas: [
          "cangreburguer-secreta-1.webp",
          "cangreburguer-secreta-2.webp",
          "cangreburguer-secreta-3.webp",
          "cangreburguer-secreta-4.webp"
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
          irisArchivo: "iris-patricio.webp"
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
          irisArchivo: "iris-patricio.webp"
        }
      ]
    },
    "calamardo": {
      id: "calamardo",
      nombre: "Calamardo",
      archivo: "calamardo-dia.webp",
      estadosSprite: {
        idle: {
          dia: "calamardo-dia.webp",
          noche: "calamardo-noche.webp"
        },
        adornoTocado: {
          dia: "calamardo-ceno-fruncido-dia.webp",
          noche: "calamardo-ceno-fruncido-noche.webp"
        },
        adornoSecreto: {
          dia: "calamardo-sin-parpados-dia.webp",
          noche: "calamardo-sin-parpados-noche.webp"
        },
        cuerpoTocado: {
          dia: "calamardo-enfadado.webp",
          noche: "calamardo-enfadado-noche.webp"
        }
      },
      duracionAdornoTocadoMs: 2100,
      anchoBase: 904,
      altoBase: 1702,
      escalaAncho: 0.62,
      modoOjos: "detras",
      colorEsclera: "radial-gradient(circle at 46% 42%, #f8f3cd 74%, #eae2ae 100%)",
      miradaReposo: { x: 0, y: -0.35 },
      adorno: {
        archivo: "clarinete.webp",
        escala: 1.45,
        secretos: [
          { archivo: "aguila.webp", audio: "aguila.mp3", volumen: 0.24, etiqueta: "Águila de Calamardo" },
          { archivo: "atrevido-y-desenvuelto.webp", audio: "atrevido-y-desenvuelto.mp3", etiqueta: "Atrevido y desenvuelto" },
          { archivo: "clarinete-esponja.webp", audio: "clarinete-esponja.mp3", escala: 1.45, etiqueta: "Clarinete de Bob Esponja" }
        ],
        etiqueta: "Clarinete de Calamardo",
        efecto: "bobbing",
        audio: {
          normales: ["clarinete-1.mp3", "clarinete-2.mp3", "clarinete-3.mp3"],
          esperarFinNormal: true,
          volumenNormal: 0.36,
          volumenSecreto: 0.46
        }
      },
      reaccionCuerpo: {
        etiqueta: "Nariz de Calamardo",
        estadoSprite: "cuerpoTocado",
        fijarMiradaReposo: true,
        duracionMs: 2000,
        audio: "boo-womp.mp3",
        volumen: 0.46,
        areas: [
          {
            left: 51.3,
            top: 44.8,
            width: 24.6,
            height: 22.6,
            radio: "50% 50% 48% 48% / 60% 60% 42% 42%"
          }
        ]
      },
      ojos: [
        {
          id: "izquierdo",
          cx: 39.3,
          cy: 29.0,
          ancho: 22.0,
          alto: 17.5,
          radioEsclera: "50%",
          tamanoIris: 19.5,
          tamanoIrisAlto: 37,
          centroX: 10,
          centroY: 6,
          maxDespX: 24,
          maxDespY: 20,
          limites: { minX: -24, maxX: 24, minY: -3, maxY: 22 },
          reposo: { x: 0.14, y: -0.35 },
          irisArchivo: "iris-calamardo.webp"
        },
        {
          id: "derecho",
          cx: 61.9,
          cy: 29.1,
          ancho: 21.6,
          alto: 17.5,
          radioEsclera: "50%",
          tamanoIris: 19.5,
          tamanoIrisAlto: 37,
          centroX: -10,
          centroY: 6,
          maxDespX: 24,
          maxDespY: 20,
          limites: { minX: -24, maxX: 24, minY: -3, maxY: 22 },
          reposo: { x: -0.14, y: -0.35 },
          irisArchivo: "iris-calamardo.webp"
        }
      ]
    },
    "sr-cangrejo": {
      id: "sr-cangrejo",
      nombre: "Sr. Cangrejo",
      archivo: "sr-cangrejo-dia.webp",
      estadosSprite: {
        idle: {
          dia: "sr-cangrejo-dia.webp",
          noche: "sr-cangrejo-noche.webp"
        },
        adornoCerca: {
          dia: "sr-cangrejo-ceno-fruncido-dia.webp",
          noche: "sr-cangrejo-ceno-fruncido-noche.webp",
          clipOjos: {
            izquierdo: "polygon(0% 52%, 100% 62%, 100% 100%, 0% 100%)",
            derecho: "polygon(0% 62%, 100% 52%, 100% 100%, 0% 100%)"
          },
          limitesOjos: { minY: 16, maxY: 34 }
        },
        adornoCercaProlongado: {
          dia: "sr-cangrejo-ceno-fruncido-dia-2.webp",
          noche: "sr-cangrejo-ceno-fruncido-noche-2.webp",
          anchoBase: 1913,
          altoBase: 1414,
          ojos: {
            izquierdo: { cy: 26.52, alto: 32.53 },
            derecho: { cy: 26.52, alto: 32.53 }
          },
          clipOjos: {
            izquierdo: "polygon(0% 52%, 100% 62%, 100% 100%, 0% 100%)",
            derecho: "polygon(0% 62%, 100% 52%, 100% 100%, 0% 100%)"
          },
          limitesOjos: { minY: 16, maxY: 34 }
        },
        adornoRepelido: {
          dia: "sr-cangrejo-enfadado-dia.webp",
          noche: "sr-cangrejo-enfadado-noche.webp",
          temblar: true,
          clipOjos: {
            izquierdo: "polygon(0% 52%, 100% 62%, 100% 76.5%, 0% 72%)",
            derecho: "polygon(0% 62%, 100% 52%, 100% 72%, 0% 76.5%)"
          },
          limitesOjos: { minY: 12, maxY: 20 }
        },
        adornoCapturado: {
          dia: "sr-cangrejo-triste-dia.webp",
          noche: "sr-cangrejo-triste-noche.webp",
          ocultarOjos: true
        }
      },
      duracionAdornoRepelidoMs: 900,
      anchoBase: 1913,
      altoBase: 1422,
      escalaAncho: 1.68,
      modoOjos: "encima",
      colorEsclera: "transparent",
      miradaReposo: { x: 0, y: 0.08 },
      adorno: {
        archivo: "billete.webp",
        escala: 1.3,
        etiqueta: "Primer dolar del Sr. Cangrejo",
        efecto: "bobbing",
        proximidadRadioPx: 230,
        proximidadProlongadaMs: 2200,
        audioProximidadProlongada: "que significa esto bob esponja.mp3",
        volumenProximidadProlongada: 0.45,
        repelerAlHover: true,
        capturable: true,
        audio: {
          normales: ["billete.mp3"],
          volumenNormal: 0.42
        }
      },
      ojos: [
        {
          id: "izquierdo",
          cx: 45.01,
          cy: 26.37,
          ancho: 4.29,
          alto: 32.35,
          radioCuenca: "50% / 35%",
          radioEsclera: "50% / 35%",
          tamanoIris: 69.51,
          tamanoIrisAlto: 21.30,
          centroX: 0,
          centroY: 8,
          maxDespX: 12,
          maxDespY: 28,
          limites: { minX: -12, maxX: 12, minY: -24, maxY: 34 },
          reposo: { x: 0, y: 0.08 },
          irisArchivo: "sr-cangrejo-iris-izquierdo.webp"
        },
        {
          id: "derecho",
          cx: 53.84,
          cy: 26.37,
          ancho: 4.29,
          alto: 32.35,
          radioCuenca: "50% / 35%",
          radioEsclera: "50% / 35%",
          tamanoIris: 69.51,
          tamanoIrisAlto: 21.30,
          centroX: 0,
          centroY: 8,
          maxDespX: 12,
          maxDespY: 28,
          limites: { minX: -12, maxX: 12, minY: -24, maxY: 34 },
          reposo: { x: 0, y: 0.08 },
          irisArchivo: "sr-cangrejo-iris-derecho.webp"
        }
      ]
    },
    "arenita": {
      id: "arenita",
      nombre: "Arenita",
      archivo: "arenita-dia.webp",
      estadosSprite: {
        idle: {
          dia: "arenita-dia.webp",
          noche: "arenita-noche.webp"
        },
        bikini: {
          dia: "arenita-bikini-dia.webp",
          noche: "arenita-bikini-noche.webp",
          anchoBase: 1191,
          altoBase: 1140,
          escalaAncho: 1.0924,
          desplazamientoX: -13.6,
          ocultarInteraccion: true,
          ojos: {
            izquierdo: {
              cx: 57.26,
              cy: 17.19,
              ancho: 10.7,
              alto: 11.2,
              tamanoIris: 34,
              maxDespX: 24,
              maxDespY: 24
            },
            derecho: {
              cx: 68.09,
              cy: 17.19,
              ancho: 10.7,
              alto: 11.2,
              tamanoIris: 34,
              maxDespX: 24,
              maxDespY: 24
            }
          }
        }
      },
      anchoBase: 894,
      altoBase: 1451,
      escalaAncho: 0.82,
      modoOjos: "detras",
      colorEsclera: "#ffffff",
      miradaReposo: { x: 0, y: 0.06 },
      adorno: {
        archivo: "gusanito.webp",
        escala: 1.05,
        etiqueta: "Gusanito de Arenita",
        efecto: "bobbing",
        // Alterna entre gusanito y mariposa cada 10-20 clics
        alternar: [
          {
            archivo: "gusanito.webp",
            escala: 1.05,
            etiqueta: "Gusanito de Arenita",
            audioCambio: "metamorfosis-2.mp3",
            volumenCambio: 0.46,
            audiosTocar: ["gusanito-1.mp3", "gusanito-2.mp3", "gusanito-3.mp3"]
          },
          {
            archivo: "mariposa.webp",
            escala: 1.0,
            etiqueta: "Mariposa de Arenita",
            audioCambio: "metamorfosis-1.mp3",
            volumenCambio: 0.46,
            audiosTocar: ["mariposa-1.mp3", "mariposa-2.mp3", "mariposa-3.mp3"]
          }
        ],
        audio: {
          normales: [],
          volumenNormal: 0.34,
          volumenSecreto: 0.46
        }
      },
      reaccionCuerpo: {
        etiqueta: "Cremallera del traje de Arenita",
        estadoSprite: "bikini",
        persistente: true,
        sinSacudida: true,
        audio: "cremallera (zipper).mp3",
        volumen: 0.45,
        areas: [
          {
            // Tirador de la cremallera
            left: 50.0,
            top: 69.8,
            width: 11.0,
            height: 13.0,
            radio: "10px"
          },
          {
            // Costura inferior de la cremallera
            left: 50.3,
            top: 87.5,
            width: 9.0,
            height: 24.0,
            radio: "10px"
          }
        ]
      },
      ojos: [
        {
          id: "izquierdo",
          cx: 43.06,
          cy: 34.98,
          ancho: 14.3,
          alto: 8.8,
          radioEsclera: "50%",
          tamanoIris: 34,
          maxDespX: 24,
          maxDespY: 24,
          reposo: { x: 0.12, y: 0.06 },
          irisArchivo: "iris-arenita.webp"
        },
        {
          id: "derecho",
          cx: 57.49,
          cy: 34.98,
          ancho: 14.3,
          alto: 8.8,
          radioEsclera: "50%",
          tamanoIris: 34,
          maxDespX: 24,
          maxDespY: 24,
          reposo: { x: -0.12, y: 0.06 },
          irisArchivo: "iris-arenita.webp"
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
  var pausado = false;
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
  var timerEstadoAdorno = null;
  var timerEstadoCuerpo = null;
  var timerProximidadProlongada = null;
  var timerFinProximidadProlongada = null;
  var enIdleAdorno = false;
  var enProximidadAdorno = false;
  var sobreAdorno = false;
  var enProximidadProlongada = false;
  var proximidadProlongadaYaSono = false;
  var idleAnimInicioMs = 0;
  var idleAnimOrigen = [];
  var estadoSpriteTemporal = null;
  var estadoSpritePersistente = null;
  var estadoGeometriaOjos = null;
  var limitesEstadoActual = null;
  var miradaForzadaReposo = false;
  var audioAdornoActual = null;
  var audioCuerpoActual = null;
  var audioProximidadActual = null;
  var cacheSpritesPrecargados = {};
  var tokenActualizacionSprite = 0;
  var tokenActualizacionAdorno = 0;

  // Estado compartido del adorno interactivo (se reinicia al cambiar de personaje)
  var estadoAdorno = {
    clics: 0,
    metaSecreta: 10 + Math.floor(Math.random() * 11), // Entre 10 y 20 clics
    enSecretoVisual: false,
    secretoActual: null,
    indiceAlternante: 0,
    capturado: false
  };

  function rutaPersonajeImg(personajeId) {
    var baseAssets = (window.DUtils && window.DUtils.rutaAssets) ? window.DUtils.rutaAssets : "assets/";
    return baseAssets + "personajes/" + (personajeId || "bob-esponja") + "/img/";
  }

  function obtenerMomentoActual() {
    return document.documentElement.getAttribute("data-bob-momento") === "dia" ? "dia" : "noche";
  }

  function obtenerEstadoSpriteActivo(cfg) {
    if (estadoAdorno.capturado && cfg && cfg.estadosSprite && cfg.estadosSprite.adornoCapturado) {
      return "adornoCapturado";
    }
    if (estadoSpriteTemporal) {
      return estadoSpriteTemporal;
    }
    if (estadoSpritePersistente && cfg && cfg.estadosSprite && cfg.estadosSprite[estadoSpritePersistente]) {
      return estadoSpritePersistente;
    }
    if (estadoAdorno.enSecretoVisual) {
      return "adornoSecreto";
    }
    if (enProximidadProlongada && cfg && cfg.estadosSprite && cfg.estadosSprite.adornoCercaProlongado) {
      return "adornoCercaProlongado";
    }
    if (enProximidadAdorno && cfg && cfg.estadosSprite && cfg.estadosSprite.adornoCerca) {
      return "adornoCerca";
    }
    return "idle";
  }

  function resolverArchivoSprite(cfg, momento) {
    var estado = obtenerEstadoSpriteActivo(cfg);
    if (cfg.estadosSprite && cfg.estadosSprite[estado]) {
      var entradaEstado = cfg.estadosSprite[estado];
      if (typeof entradaEstado === "string") {
        return entradaEstado;
      }
      if (entradaEstado && (entradaEstado[momento] || entradaEstado.dia || entradaEstado.noche)) {
        return entradaEstado[momento] || entradaEstado.dia || entradaEstado.noche;
      }
    }
    if (cfg.archivosPorMomento && cfg.archivosPorMomento[momento]) {
      return cfg.archivosPorMomento[momento];
    }
    return cfg.archivo;
  }

  function audioEnReproduccion(audio) {
    return !!(audio && !audio.paused && !audio.ended);
  }

  function detenerAudioElemento(audio) {
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch (e) { /* ignorar */ }
  }

  function cancelarTimerProximidadProlongada() {
    if (timerProximidadProlongada) {
      window.clearTimeout(timerProximidadProlongada);
      timerProximidadProlongada = null;
    }
  }

  function cancelarEstadoProximidadProlongada(detenerAudio) {
    cancelarTimerProximidadProlongada();
    if (timerFinProximidadProlongada) {
      window.clearTimeout(timerFinProximidadProlongada);
      timerFinProximidadProlongada = null;
    }
    enProximidadProlongada = false;
    if (detenerAudio) {
      detenerAudioElemento(audioProximidadActual);
      audioProximidadActual = null;
    }
  }

  function limpiarTimersYAudiosInteraccion() {
    if (timerEstadoAdorno) {
      window.clearTimeout(timerEstadoAdorno);
      timerEstadoAdorno = null;
    }
    if (timerEstadoCuerpo) {
      window.clearTimeout(timerEstadoCuerpo);
      timerEstadoCuerpo = null;
    }
    cancelarEstadoProximidadProlongada(true);
    estadoSpriteTemporal = null;
    estadoSpritePersistente = null;
    enProximidadAdorno = false;
    sobreAdorno = false;
    proximidadProlongadaYaSono = false;
    limitesEstadoActual = null;
    miradaForzadaReposo = false;
    detenerAudioElemento(audioAdornoActual);
    audioAdornoActual = null;
    detenerAudioElemento(audioCuerpoActual);
    audioCuerpoActual = null;
  }

  function precargarSpritesPersonaje(cfg) {
    if (!cfg || typeof Image === "undefined") return;
    var baseRuta = rutaPersonajeImg(cfg.id);
    var vistos = {};
    var agregar = function (archivo) {
      if (!archivo || vistos[archivo]) return;
      vistos[archivo] = true;
      var ruta = baseRuta + archivo;
      var img = cacheSpritesPrecargados[ruta];
      if (!img) {
        img = new Image();
        img.decoding = "sync";
        img.src = ruta;
        cacheSpritesPrecargados[ruta] = img;
      }
      if (typeof img.decode === "function") {
        img.decode().catch(function () { /* ignorar error de decodificación anticipada */ });
      }
    };

    if (cfg.estadosSprite) {
      Object.keys(cfg.estadosSprite).forEach(function (clave) {
        var val = cfg.estadosSprite[clave];
        if (typeof val === "string") {
          agregar(val);
        } else if (val && typeof val === "object") {
          agregar(val.dia);
          agregar(val.noche);
        }
      });
    }
    if (cfg.adorno) {
      if (cfg.adorno.archivo) agregar(cfg.adorno.archivo);
      if (Array.isArray(cfg.adorno.alternar)) {
        cfg.adorno.alternar.forEach(function (alt) {
          if (alt && alt.archivo) agregar(alt.archivo);
        });
      }
      if (Array.isArray(cfg.adorno.imagenesSecretas)) {
        cfg.adorno.imagenesSecretas.forEach(function (imgSec) {
          if (imgSec) agregar(imgSec);
        });
      }
      if (Array.isArray(cfg.adorno.secretos)) {
        cfg.adorno.secretos.forEach(function (sec) {
          if (sec && sec.archivo) agregar(sec.archivo);
        });
      }
    }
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

  function combinarObjetos(base, extra) {
    var res = {};
    var k;
    if (base) {
      for (k in base) {
        if (Object.prototype.hasOwnProperty.call(base, k)) {
          res[k] = base[k];
        }
      }
    }
    if (extra) {
      for (k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) {
          res[k] = extra[k];
        }
      }
    }
    return res;
  }

  function aplicarGeometriaOjoDOM(item, ojoCfg) {
    if (!item || !ojoCfg) return;
    item.cuenca.style.left = ojoCfg.cx + "%";
    item.cuenca.style.top = ojoCfg.cy + "%";
    item.cuenca.style.width = ojoCfg.ancho + "%";
    item.cuenca.style.height = ojoCfg.alto + "%";
    item.cuenca.style.borderRadius = ojoCfg.radioCuenca || "";

    item.esclera.style.borderRadius = ojoCfg.radioEsclera || "";

    item.iris.style.width = ojoCfg.tamanoIris + "%";
    if (ojoCfg.tamanoIrisAlto) {
      item.iris.style.height = ojoCfg.tamanoIrisAlto + "%";
      item.iris.style.aspectRatio = "auto";
    } else {
      item.iris.style.removeProperty("height");
      item.iris.style.removeProperty("aspect-ratio");
    }

    if (item.debugEl) {
      item.debugEl.style.left = ojoCfg.cx + "%";
      item.debugEl.style.top = ojoCfg.cy + "%";
      item.debugEl.style.width = ojoCfg.ancho + "%";
      item.debugEl.style.height = ojoCfg.alto + "%";
      item.debugEl.style.borderRadius = ojoCfg.radioCuenca || "";
      item.debugEl.setAttribute("data-label", ojoCfg.id + " (" + ojoCfg.cx + "%, " + ojoCfg.cy + "%)");

      var debugRango = item.debugEl.querySelector(".personaje-debug-rango");
      if (debugRango) {
        var rMinX = (ojoCfg.limites && typeof ojoCfg.limites.minX === "number") ? ojoCfg.limites.minX : -ojoCfg.maxDespX;
        var rMaxX = (ojoCfg.limites && typeof ojoCfg.limites.maxX === "number") ? ojoCfg.limites.maxX : ojoCfg.maxDespX;
        var rMinY = (ojoCfg.limites && typeof ojoCfg.limites.minY === "number") ? ojoCfg.limites.minY : -ojoCfg.maxDespY;
        var rMaxY = (ojoCfg.limites && typeof ojoCfg.limites.maxY === "number") ? ojoCfg.limites.maxY : ojoCfg.maxDespY;
        debugRango.style.left = (50 + (rMinX + rMaxX) * 0.5) + "%";
        debugRango.style.top = (50 + (rMinY + rMaxY) * 0.5) + "%";
        debugRango.style.width = (rMaxX - rMinX) + "%";
        debugRango.style.height = (rMaxY - rMinY) + "%";
      }
    }
  }

  function crearCapaOjo(ojoCfg, baseRuta, momento) {
    var cuenca = document.createElement("div");
    cuenca.className = "personaje-cuenca";
    cuenca.setAttribute("data-ojo", ojoCfg.id);

    var esclera = document.createElement("div");
    esclera.className = "personaje-esclera";

    var iris = document.createElement("div");
    iris.className = "personaje-iris";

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

    var debugRango = document.createElement("div");
    debugRango.className = "personaje-debug-rango";
    debugEl.appendChild(debugRango);

    var item = {
      cfgBase: ojoCfg,
      cfg: ojoCfg,
      cuenca: cuenca,
      esclera: esclera,
      iris: iris,
      imgIris: imgIris,
      debugEl: debugEl
    };
    aplicarGeometriaOjoDOM(item, ojoCfg);
    return item;
  }

  function limitarDesplazamientoOjo(cfg, x, y) {
    var lim = cfg.limites;
    var minX = (lim && typeof lim.minX === "number") ? lim.minX : -cfg.maxDespX;
    var maxX = (lim && typeof lim.maxX === "number") ? lim.maxX : cfg.maxDespX;
    var minY = (lim && typeof lim.minY === "number") ? lim.minY : -cfg.maxDespY;
    var maxY = (lim && typeof lim.maxY === "number") ? lim.maxY : cfg.maxDespY;

    if (limitesEstadoActual) {
      if (typeof limitesEstadoActual.minX === "number") minX = Math.max(minX, limitesEstadoActual.minX);
      if (typeof limitesEstadoActual.maxX === "number") maxX = Math.min(maxX, limitesEstadoActual.maxX);
      if (typeof limitesEstadoActual.minY === "number") minY = Math.max(minY, limitesEstadoActual.minY);
      if (typeof limitesEstadoActual.maxY === "number") maxY = Math.min(maxY, limitesEstadoActual.maxY);
    }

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

  function adornoEstaVisible() {
    if (!adornoHostActual || adornoHostActual.hidden) return false;
    if (typeof window.getComputedStyle === "function") {
      var estilo = window.getComputedStyle(adornoHostActual);
      if (estilo.visibility === "hidden" || estilo.display === "none" || estilo.opacity === "0") {
        return false;
      }
    }
    return true;
  }

  function aplicarMiradaHaciaAdorno() {
    if (!ojosDOM.length || reducirMovimientoActivo()) return;
    if (adornoEstaVisible()) {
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
    if (pausado) return;
    if (!personajeActual || !personajeActual.mirarAdornoTrasInactividadMs) return;
    if (!objetivoPuntero || !paginaConFoco() || reducirMovimientoActivo()) return;

    timerInactividad = window.setTimeout(function () {
      timerInactividad = null;
      if (pausado) return;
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
    if (pausado) return;
    if (!reducirMovimientoActivo()) {
      if (miradaForzadaReposo) {
        calcularObjetivoReposo();
      } else if (enIdleAdorno && paginaConFoco()) {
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
    if (!pausado && !animId && ojosDOM.length) {
      animId = window.requestAnimationFrame(pasoAnimacion);
    }
  }

  function aplicarEstadoOjos(cfg, estado) {
    var entradaEstado = (cfg && cfg.estadosSprite && cfg.estadosSprite[estado]) || null;
    if (escenaEl) {
      escenaEl.classList.toggle("ojos-ocultos", !!(entradaEstado && entradaEstado.ocultarOjos));
      escenaEl.classList.toggle("temblar-cuerpo", !!(entradaEstado && entradaEstado.temblar) && !reducirMovimientoActivo());
      escenaEl.classList.toggle("interaccion-oculta", !!(entradaEstado && entradaEstado.ocultarInteraccion));

      var anchoEstado = (entradaEstado && entradaEstado.anchoBase) || cfg.anchoBase;
      var altoEstado = (entradaEstado && entradaEstado.altoBase) || cfg.altoBase;
      escenaEl.style.aspectRatio = anchoEstado + " / " + altoEstado;

      var escalaEstado = (entradaEstado && typeof entradaEstado.escalaAncho === "number")
        ? entradaEstado.escalaAncho
        : cfg.escalaAncho;
      if (typeof escalaEstado === "number") {
        escenaEl.style.width = (escalaEstado * 100) + "%";
      } else {
        escenaEl.style.removeProperty("width");
      }

      if (entradaEstado && typeof entradaEstado.desplazamientoX === "number") {
        escenaEl.style.left = entradaEstado.desplazamientoX + "%";
      } else {
        escenaEl.style.removeProperty("left");
      }
    }

    var nuevaGeometria = (entradaEstado && entradaEstado.ojos) || null;
    var geometriaCambio = estadoGeometriaOjos !== nuevaGeometria;
    estadoGeometriaOjos = nuevaGeometria;

    var nuevosLimites = (entradaEstado && entradaEstado.limitesOjos) || null;
    var limitesCambiaron = limitesEstadoActual !== nuevosLimites;
    limitesEstadoActual = nuevosLimites;

    var clipOjos = (entradaEstado && entradaEstado.clipOjos) || null;
    for (var i = 0; i < ojosDOM.length; i++) {
      var item = ojosDOM[i];
      if (geometriaCambio) {
        var overrideOjo = nuevaGeometria ? nuevaGeometria[item.cfgBase.id] : null;
        item.cfg = overrideOjo ? combinarObjetos(item.cfgBase, overrideOjo) : item.cfgBase;
        aplicarGeometriaOjoDOM(item, item.cfg);
      }
      if (item.esclera) {
        item.esclera.style.clipPath = (clipOjos && clipOjos[item.cfg.id]) ? clipOjos[item.cfg.id] : "";
      }
    }

    if ((limitesCambiaron || geometriaCambio) && ojosDOM.length) {
      if (miradaForzadaReposo || !objetivoPuntero || reducirMovimientoActivo()) {
        calcularObjetivoReposo();
      } else {
        actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
      }
      if (geometriaCambio) {
        aplicarTransformacionesOjos(true);
      } else {
        programarActualizacion();
      }
    }
  }

  function actualizarMomentoVisual() {
    if (!personajeActual || !spriteEl) return;
    var cfg = personajeActual;
    var momento = obtenerMomentoActual();
    var baseRuta = rutaPersonajeImg(cfg.id);
    var estado = obtenerEstadoSpriteActivo(cfg);
    var nuevoSprite = baseRuta + resolverArchivoSprite(cfg, momento);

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

    if (spriteEl.getAttribute("data-src-actual") === nuevoSprite) {
      aplicarEstadoOjos(cfg, estado);
      return;
    }

    tokenActualizacionSprite += 1;
    var token = tokenActualizacionSprite;

    function aplicarCambioAtomico(imgLista) {
      if (token !== tokenActualizacionSprite || !escenaEl || !personajeActual || personajeActual.id !== cfg.id || !spriteEl) {
        return;
      }
      if (imgLista && imgLista !== spriteEl && spriteEl.parentNode === escenaEl) {
        imgLista.className = "personaje-sprite";
        imgLista.setAttribute("data-src-actual", nuevoSprite);
        imgLista.alt = cfg.nombre;
        imgLista.draggable = false;
        imgLista.loading = "eager";
        imgLista.setAttribute("aria-hidden", "true");
        escenaEl.replaceChild(imgLista, spriteEl);
        spriteEl = imgLista;
      } else {
        spriteEl.setAttribute("data-src-actual", nuevoSprite);
      }
      escenaEl.classList.remove("sin-sprite", "cargando-sprite");
      aplicarEstadoOjos(cfg, estado);
    }

    var imgNueva = document.createElement("img");
    imgNueva.decoding = "sync";
    imgNueva.src = nuevoSprite;

    if (typeof imgNueva.decode === "function") {
      imgNueva.decode().then(function () {
        aplicarCambioAtomico(imgNueva);
      }, function () {
        if (token !== tokenActualizacionSprite || !escenaEl) return;
        if (imgNueva.complete && imgNueva.naturalWidth > 0) {
          aplicarCambioAtomico(imgNueva);
        } else {
          escenaEl.classList.add("sin-sprite");
        }
      });
    } else if (imgNueva.complete && imgNueva.naturalWidth > 0) {
      aplicarCambioAtomico(imgNueva);
    } else {
      imgNueva.addEventListener("load", function () {
        aplicarCambioAtomico(imgNueva);
      });
      imgNueva.addEventListener("error", function () {
        if (token === tokenActualizacionSprite && escenaEl) {
          escenaEl.classList.add("sin-sprite");
        }
      });
    }
  }

  function sincronizarDebugAdorno() {
    if (!adornoHostActual) return;
    var adornoCfg = personajeActual && personajeActual.adorno;
    var radio = (adornoCfg && typeof adornoCfg.proximidadRadioPx === "number")
      ? adornoCfg.proximidadRadioPx
      : 0;
    var activo = !!(modoDepuracion && radio > 0 && !estadoAdorno.capturado && !adornoHostActual.hidden);
    adornoHostActual.classList.toggle("depurar-adorno", activo);
    adornoHostActual.classList.toggle("en-zona-proximidad", activo && enProximidadAdorno);
    if (!activo) return;

    var debugEl = adornoHostActual.querySelector(".adorno-debug-proximidad");
    if (!debugEl) {
      debugEl = document.createElement("span");
      debugEl.className = "adorno-debug-proximidad";
      debugEl.setAttribute("aria-hidden", "true");
      adornoHostActual.appendChild(debugEl);
    }
    debugEl.style.width = (radio * 2) + "px";
    debugEl.style.height = (radio * 2) + "px";
  }

  function activarProximidadProlongada(cfg) {
    if (pausado || !cfg || !personajeActual || personajeActual.id !== cfg.id) return;
    var adornoCfg = cfg.adorno;
    if (!adornoCfg || !enProximidadAdorno || sobreAdorno || estadoAdorno.capturado || proximidadProlongadaYaSono) {
      return;
    }

    proximidadProlongadaYaSono = true;
    enProximidadProlongada = true;
    actualizarMomentoVisual();

    var audioApi = window.DUtils && window.DUtils.audio;
    var audio = null;
    if (adornoCfg.audioProximidadProlongada && audioApi && typeof audioApi.reproducirArchivo === "function") {
      detenerAudioElemento(audioProximidadActual);
      audio = audioApi.reproducirArchivo(
        "personajes/" + cfg.id + "/audio/" + adornoCfg.audioProximidadProlongada,
        typeof adornoCfg.volumenProximidadProlongada === "number" ? adornoCfg.volumenProximidadProlongada : 0.45
      );
      audioProximidadActual = audio;
    }

    if (timerFinProximidadProlongada) {
      window.clearTimeout(timerFinProximidadProlongada);
      timerFinProximidadProlongada = null;
    }

    function finalizarImagenProlongada() {
      if (timerFinProximidadProlongada) {
        window.clearTimeout(timerFinProximidadProlongada);
        timerFinProximidadProlongada = null;
      }
      if (audioProximidadActual === audio) {
        audioProximidadActual = null;
      }
      if (enProximidadProlongada) {
        enProximidadProlongada = false;
        actualizarMomentoVisual();
      }
    }

    if (audio && typeof audio.addEventListener === "function") {
      audio.addEventListener("ended", finalizarImagenProlongada, { once: true });
      audio.addEventListener("error", finalizarImagenProlongada, { once: true });
      timerFinProximidadProlongada = window.setTimeout(function () {
        if (!audioEnReproduccion(audio)) {
          finalizarImagenProlongada();
        }
      }, 2400);
    } else {
      timerFinProximidadProlongada = window.setTimeout(finalizarImagenProlongada, 2200);
    }
  }

  function programarProximidadProlongada(cfg) {
    var adornoCfg = cfg && cfg.adorno;
    var esperaMs = adornoCfg && typeof adornoCfg.proximidadProlongadaMs === "number"
      ? adornoCfg.proximidadProlongadaMs
      : 0;
    if (!esperaMs || !adornoCfg.audioProximidadProlongada) return;
    if (pausado || !enProximidadAdorno || sobreAdorno || estadoAdorno.capturado || proximidadProlongadaYaSono) return;
    if (timerProximidadProlongada) return;

    timerProximidadProlongada = window.setTimeout(function () {
      timerProximidadProlongada = null;
      activarProximidadProlongada(cfg);
    }, esperaMs);
  }

  function actualizarProximidadAdorno(px, py) {
    var adornoCfg = personajeActual && personajeActual.adorno;
    var radio = (adornoCfg && typeof adornoCfg.proximidadRadioPx === "number")
      ? adornoCfg.proximidadRadioPx
      : 0;

    var nuevoEstado = false;
    if (
      radio > 0 &&
      !estadoAdorno.capturado &&
      typeof px === "number" &&
      typeof py === "number" &&
      adornoEstaVisible()
    ) {
      var rect = adornoHostActual.getBoundingClientRect();
      if (rect.width || rect.height) {
        var cx = rect.left + rect.width * 0.5;
        var cy = rect.top + rect.height * 0.5;
        nuevoEstado = Math.hypot(px - cx, py - cy) <= radio;
      }
    }

    if (nuevoEstado !== enProximidadAdorno) {
      enProximidadAdorno = nuevoEstado;
      if (!nuevoEstado) {
        cancelarEstadoProximidadProlongada(false);
        proximidadProlongadaYaSono = false;
      } else if (!sobreAdorno) {
        programarProximidadProlongada(personajeActual);
      }
      actualizarMomentoVisual();
      sincronizarDebugAdorno();
    } else if (nuevoEstado && !sobreAdorno && !proximidadProlongadaYaSono) {
      programarProximidadProlongada(personajeActual);
    }
  }

  function onPointerMove(e) {
    if (pausado) return;
    enIdleAdorno = false;
    objetivoPuntero = { x: e.clientX, y: e.clientY };
    actualizarProximidadAdorno(e.clientX, e.clientY);
    programarActualizacion();
    programarInactividadAdorno();
  }

  function onPointerLeave() {
    if (pausado) return;
    limpiarTemporizadorInactividad();
    enIdleAdorno = false;
    objetivoPuntero = null;
    sobreAdorno = false;
    proximidadProlongadaYaSono = false;
    var teniaEstadoProximidad = enProximidadAdorno || enProximidadProlongada;
    cancelarEstadoProximidadProlongada(false);
    if (teniaEstadoProximidad) {
      enProximidadAdorno = false;
      actualizarMomentoVisual();
      sincronizarDebugAdorno();
    }
    calcularObjetivoReposo();
    programarActualizacion();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      onPointerLeave();
    }
  }

  function onResize() {
    if (pausado) return;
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
    window.addEventListener("pageshow", function (e) {
      if (e && e.persisted && personajeActual) {
        actualizarMomentoVisual();
        onPointerLeave();
      }
    });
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

  function limpiarPersonajeActual() {
    tokenActualizacionSprite += 1;
    tokenActualizacionAdorno += 1;
    limpiarTemporizadorInactividad();
    limpiarTimersYAudiosInteraccion();
    reiniciarEstadoAdorno();
    enIdleAdorno = false;

    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }

    personajeActual = null;
    if (hostActual) {
      hostActual.innerHTML = "";
    }
    escenaEl = null;
    spriteEl = null;
    ojosDOM = [];
    estadoOjos = [];
    estadoGeometriaOjos = null;

    if (adornoHostActual) {
      adornoHostActual.classList.remove("cambiando-adorno", "entrando-adorno", "saliendo-adorno");
      adornoHostActual.style.removeProperty("--adorno-escala");
      resetearEstadoVisualAdorno();
      adornoHostActual.hidden = true;
      adornoHostActual.innerHTML = "";
    }
  }

  function activarReaccionCuerpo(cfg) {
    if (!cfg || !cfg.reaccionCuerpo || !personajeActual || personajeActual.id !== cfg.id) return;
    var rCfg = cfg.reaccionCuerpo;

    if (timerEstadoAdorno) {
      window.clearTimeout(timerEstadoAdorno);
      timerEstadoAdorno = null;
    }
    if (timerEstadoCuerpo) {
      window.clearTimeout(timerEstadoCuerpo);
      timerEstadoCuerpo = null;
    }

    if (rCfg.persistente) {
      estadoSpriteTemporal = null;
      estadoSpritePersistente = rCfg.estadoSprite || "cuerpoTocado";
    } else {
      estadoSpriteTemporal = rCfg.estadoSprite || "cuerpoTocado";
    }
    actualizarMomentoVisual();

    if (rCfg.fijarMiradaReposo) {
      miradaForzadaReposo = true;
      enIdleAdorno = false;
      calcularObjetivoReposo();
      programarActualizacion();
    }

    if (escenaEl && !reducirMovimientoActivo() && !rCfg.sinSacudida) {
      escenaEl.classList.remove("reaccion-cuerpo");
      void escenaEl.offsetWidth;
      escenaEl.classList.add("reaccion-cuerpo");
      if (rCfg.persistente) {
        window.setTimeout(function () {
          if (escenaEl) escenaEl.classList.remove("reaccion-cuerpo");
        }, 400);
      }
    }

    var audioApi = window.DUtils && window.DUtils.audio;
    if (rCfg.audio && audioApi && typeof audioApi.reproducirArchivo === "function") {
      detenerAudioElemento(audioCuerpoActual);
      audioCuerpoActual = audioApi.reproducirArchivo(
        "personajes/" + cfg.id + "/audio/" + rCfg.audio,
        typeof rCfg.volumen === "number" ? rCfg.volumen : 0.45
      );
    }

    if (rCfg.persistente) {
      return;
    }

    var duracion = typeof rCfg.duracionMs === "number" ? rCfg.duracionMs : 2000;
    timerEstadoCuerpo = window.setTimeout(function () {
      timerEstadoCuerpo = null;
      if (estadoSpriteTemporal === (rCfg.estadoSprite || "cuerpoTocado")) {
        estadoSpriteTemporal = null;
      }
      if (miradaForzadaReposo) {
        miradaForzadaReposo = false;
        if (objetivoPuntero && !reducirMovimientoActivo()) {
          actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
        } else {
          calcularObjetivoReposo();
        }
        programarActualizacion();
      }
      if (escenaEl) {
        escenaEl.classList.remove("reaccion-cuerpo");
      }
      actualizarMomentoVisual();
    }, duracion);
  }

  function desenfocarSiEsPuntero(elemento, evento) {
    if (evento && evento.detail > 0 && elemento && typeof elemento.blur === "function") {
      elemento.blur();
    }
  }

  function crearCapaInteraccion(cfg) {
    var rCfg = cfg && cfg.reaccionCuerpo;
    if (!rCfg || !Array.isArray(rCfg.areas) || !rCfg.areas.length) return null;

    var capa = document.createElement("div");
    capa.className = "personaje-capa-interaccion";

    rCfg.areas.forEach(function (area) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "personaje-zona-clic";
      btn.setAttribute("data-sonido-propio", "true");
      btn.setAttribute("aria-label", area.etiqueta || rCfg.etiqueta || cfg.nombre);
      btn.style.left = area.left + "%";
      btn.style.top = area.top + "%";
      btn.style.width = area.width + "%";
      btn.style.height = area.height + "%";
      if (area.radio) {
        btn.style.borderRadius = area.radio;
      }
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        desenfocarSiEsPuntero(btn, e);
        activarReaccionCuerpo(cfg);
      });
      capa.appendChild(btn);
    });

    return capa;
  }

  function renderizarPersonaje(id, animarEntrada) {
    if (!hostActual) return null;
    if (id === null || id === "") {
      limpiarPersonajeActual();
      return null;
    }
    var cfg = PERSONAJES[id] || PERSONAJES["bob-esponja"];
    tokenActualizacionSprite += 1;
    personajeActual = cfg;
    limpiarTemporizadorInactividad();
    limpiarTimersYAudiosInteraccion();
    reiniciarEstadoAdorno();
    enIdleAdorno = false;

    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }

    hostActual.innerHTML = "";
    ojosDOM = [];
    estadoOjos = [];
    estadoGeometriaOjos = null;

    var momento = obtenerMomentoActual();
    var baseRuta = rutaPersonajeImg(cfg.id);
    var escena = document.createElement("div");
    escena.className = "personaje-escena modo-ojos-" + (cfg.modoOjos || "detras");
    if (modoDepuracion) {
      escena.classList.add("depurar-ojos");
    }
    escena.style.aspectRatio = cfg.anchoBase + " / " + cfg.altoBase;
    if (cfg.escalaAncho) {
      escena.style.width = (cfg.escalaAncho * 100) + "%";
    }
    if (cfg.colorEsclera) {
      escena.style.setProperty("--esclera-fondo", cfg.colorEsclera);
    }
    escena.setAttribute("data-personaje", cfg.id);
    if (!cfg.reaccionCuerpo) {
      escena.setAttribute("aria-hidden", "true");
    }

    var capaOjos = document.createElement("div");
    capaOjos.className = "personaje-capa-ojos";
    capaOjos.setAttribute("aria-hidden", "true");

    var capaDebug = document.createElement("div");
    capaDebug.className = "personaje-capa-debug";
    capaDebug.setAttribute("aria-hidden", "true");

    for (var i = 0; i < cfg.ojos.length; i++) {
      var ojoRender = crearCapaOjo(cfg.ojos[i], baseRuta, momento);
      capaOjos.appendChild(ojoRender.cuenca);
      capaDebug.appendChild(ojoRender.debugEl);
      ojosDOM.push(ojoRender);
      estadoOjos.push({ curX: 0, curY: 0, targetX: 0, targetY: 0 });
    }

    function dispararAnimacionEntrada() {
      if (!animarEntrada || reducirMovimientoActivo()) return;
      escena.classList.remove("cambiando-entrada");
      void escena.offsetWidth;
      escena.classList.add("cambiando-entrada");
      window.setTimeout(function () {
        escena.classList.remove("cambiando-entrada");
      }, 360);
    }

    function mostrarEscenaLista() {
      if (!escena.classList.contains("cargando-sprite")) return;
      escena.classList.remove("cargando-sprite", "sin-sprite");
      dispararAnimacionEntrada();
    }

    var rutaSprite = baseRuta + resolverArchivoSprite(cfg, momento);
    var imgSprite = document.createElement("img");
    imgSprite.className = "personaje-sprite";
    imgSprite.setAttribute("data-src-actual", rutaSprite);
    imgSprite.alt = cfg.nombre;
    imgSprite.draggable = false;
    imgSprite.loading = "eager";
    imgSprite.setAttribute("aria-hidden", "true");
    imgSprite.addEventListener("load", function () {
      if (typeof imgSprite.decode === "function") {
        imgSprite.decode().then(mostrarEscenaLista, mostrarEscenaLista);
      } else {
        mostrarEscenaLista();
      }
    });
    imgSprite.addEventListener("error", function () {
      escena.classList.remove("cargando-sprite");
      escena.classList.add("sin-sprite");
    });
    imgSprite.src = rutaSprite;

    if (imgSprite.complete && imgSprite.naturalWidth > 0) {
      dispararAnimacionEntrada();
    } else {
      escena.classList.add("cargando-sprite");
    }
    spriteEl = imgSprite;

    if (cfg.modoOjos === "encima") {
      escena.appendChild(imgSprite);
      escena.appendChild(capaOjos);
    } else {
      escena.appendChild(capaOjos);
      escena.appendChild(imgSprite);
    }

    var capaInteraccion = crearCapaInteraccion(cfg);
    if (capaInteraccion) {
      escena.appendChild(capaInteraccion);
    }
    escena.appendChild(capaDebug);

    hostActual.appendChild(escena);
    escenaEl = escena;

    precargarSpritesPersonaje(cfg);

    if (objetivoPuntero && !reducirMovimientoActivo()) {
      actualizarObjetivosDesdePuntero(objetivoPuntero.x, objetivoPuntero.y);
      programarInactividadAdorno();
    } else {
      calcularObjetivoReposo();
    }
    aplicarTransformacionesOjos(true);
    actualizarAdornoPersonaje(cfg, animarEntrada);
    if (objetivoPuntero) {
      actualizarProximidadAdorno(objetivoPuntero.x, objetivoPuntero.y);
    }
    return escena;
  }

  function fijarImagenAdorno(cfg, archivo, escala, alListo) {
    if (!adornoHostActual || !cfg || !archivo) return;
    tokenActualizacionAdorno += 1;
    var token = tokenActualizacionAdorno;
    var src = rutaPersonajeImg(cfg.id) + archivo;
    var escalaValor = String(typeof escala === "number" ? escala : 1);

    var nuevaImg = document.createElement("img");
    nuevaImg.className = "adorno-img";
    nuevaImg.decoding = "sync";
    nuevaImg.alt = "";
    nuevaImg.draggable = false;
    nuevaImg.src = src;

    function aplicarImagenAdorno() {
      if (token !== tokenActualizacionAdorno || !adornoHostActual) return;
      adornoHostActual.style.setProperty("--adorno-escala", escalaValor);
      adornoHostActual.innerHTML = "";
      adornoHostActual.appendChild(nuevaImg);
      if (typeof alListo === "function") {
        alListo();
      }
    }

    if (typeof nuevaImg.decode === "function") {
      nuevaImg.decode().then(aplicarImagenAdorno, function () {
        if (token !== tokenActualizacionAdorno || !adornoHostActual) return;
        aplicarImagenAdorno();
      });
    } else if (nuevaImg.complete && nuevaImg.naturalWidth > 0) {
      aplicarImagenAdorno();
    } else {
      nuevaImg.addEventListener("load", aplicarImagenAdorno, { once: true });
      nuevaImg.addEventListener("error", aplicarImagenAdorno, { once: true });
    }
  }

  function reiniciarEstadoAdorno() {
    estadoAdorno.clics = 0;
    estadoAdorno.enSecretoVisual = false;
    estadoAdorno.secretoActual = null;
    estadoAdorno.indiceAlternante = 0;
    estadoAdorno.capturado = false;
    estadoAdorno.metaSecreta = 10 + Math.floor(Math.random() * 11);
  }

  function resetearEstadoVisualAdorno() {
    if (adornoHostActual) {
      adornoHostActual.classList.remove("adorno-capturado", "depurar-adorno", "en-zona-proximidad");
    }
  }

  function precargarAdornosCatalogo() {
    if (typeof Image === "undefined") return;
    Object.keys(PERSONAJES).forEach(function (id) {
      var p = PERSONAJES[id];
      var adorno = p && p.adorno;
      if (!adorno || !adorno.archivo) return;
      var ruta = rutaPersonajeImg(p.id) + adorno.archivo;
      if (!cacheSpritesPrecargados[ruta]) {
        var img = new Image();
        img.decoding = "sync";
        img.src = ruta;
        cacheSpritesPrecargados[ruta] = img;
        if (typeof img.decode === "function") {
          img.decode().catch(function () { /* ignorar */ });
        }
      }
    });
  }

  function actualizarAdornoPersonaje(cfg, animarEntrada) {
    if (!adornoHostActual) return;
    tokenActualizacionAdorno += 1;
    reiniciarEstadoAdorno();
    resetearEstadoVisualAdorno();

    var adornoCfg = cfg && cfg.adorno;
    if (!adornoCfg) {
      adornoHostActual.style.removeProperty("--adorno-escala");
      adornoHostActual.style.removeProperty("opacity");
      adornoHostActual.classList.remove("cambiando-adorno", "entrando-adorno", "saliendo-adorno");
      adornoHostActual.hidden = true;
      adornoHostActual.innerHTML = "";
      return;
    }

    var estabaOculto = !!adornoHostActual.hidden;
    adornoHostActual.hidden = false;
    adornoHostActual.setAttribute("data-efecto", adornoCfg.efecto || "bobbing");
    var alternantes = Array.isArray(adornoCfg.alternar) ? adornoCfg.alternar : [];
    var inicialAlt = alternantes.length ? alternantes[0] : null;
    var archivoInicial = (inicialAlt && inicialAlt.archivo) || adornoCfg.archivo;
    var escalaInicial = (inicialAlt && typeof inicialAlt.escala === "number") ? inicialAlt.escala : adornoCfg.escala;
    var etiquetaInicial = (inicialAlt && inicialAlt.etiqueta) || adornoCfg.etiqueta || cfg.nombre;

    function completarEntradaAdorno() {
      if (!adornoHostActual) return;
      adornoHostActual.style.removeProperty("opacity");
      if (animarEntrada && !reducirMovimientoActivo()) {
        adornoHostActual.classList.remove("cambiando-adorno", "saliendo-adorno", "entrando-adorno");
        void adornoHostActual.offsetWidth;
        adornoHostActual.classList.add("entrando-adorno");
        if (timerCambioAdorno) {
          window.clearTimeout(timerCambioAdorno);
        }
        timerCambioAdorno = window.setTimeout(function () {
          timerCambioAdorno = null;
          if (adornoHostActual) adornoHostActual.classList.remove("entrando-adorno");
        }, 360);
      } else {
        adornoHostActual.classList.remove("cambiando-adorno", "saliendo-adorno", "entrando-adorno");
      }
      sincronizarDebugAdorno();
    }

    adornoHostActual.setAttribute("aria-label", etiquetaInicial);
    if (archivoInicial) {
      if (estabaOculto && animarEntrada && !reducirMovimientoActivo()) {
        adornoHostActual.style.opacity = "0";
      }
      fijarImagenAdorno(cfg, archivoInicial, escalaInicial, completarEntradaAdorno);
    } else if (window.DUtilsIconos && typeof window.DUtilsIconos.obtener === "function") {
      adornoHostActual.style.setProperty("--adorno-escala", String(typeof escalaInicial === "number" ? escalaInicial : 1));
      adornoHostActual.innerHTML = window.DUtilsIconos.obtener(adornoCfg.icono);
      completarEntradaAdorno();
    } else {
      completarEntradaAdorno();
    }
  }

  function elegirIndiceSinRepetir(longitud, ultimoIndice) {
    var indice = Math.floor(Math.random() * longitud);
    if (longitud > 1 && indice === ultimoIndice) {
      indice = (indice + 1 + Math.floor(Math.random() * (longitud - 1))) % longitud;
    }
    return indice;
  }

  function reproducirAudioAdorno(cfg, esSecreto, archivoSecretoExplicito, volumenSecretoExplicito, listaNormalesExplicita) {
    var audioApi = window.DUtils && window.DUtils.audio;
    if (!audioApi) return;

    var audioCfg = cfg && cfg.adorno && cfg.adorno.audio;
    if (typeof audioApi.reproducirArchivo === "function" && (audioCfg || archivoSecretoExplicito || (Array.isArray(listaNormalesExplicita) && listaNormalesExplicita.length > 0))) {
      if (esSecreto) {
        detenerAudioElemento(audioAdornoActual);
        audioAdornoActual = null;

        var volSecreto = typeof volumenSecretoExplicito === "number"
          ? volumenSecretoExplicito
          : (audioCfg && typeof audioCfg.volumenSecreto === "number" ? audioCfg.volumenSecreto : 0.46);

        if (archivoSecretoExplicito) {
          audioAdornoActual = audioApi.reproducirArchivo(
            "personajes/" + cfg.id + "/audio/" + archivoSecretoExplicito,
            volSecreto
          );
          return;
        }
        var listaSecretos = (audioCfg && Array.isArray(audioCfg.secretos)) ? audioCfg.secretos : [];
        if (listaSecretos.length > 0) {
          var idxSec = elegirIndiceSinRepetir(listaSecretos.length, ultimoIndiceAudioSecreto);
          ultimoIndiceAudioSecreto = idxSec;
          audioAdornoActual = audioApi.reproducirArchivo(
            "personajes/" + cfg.id + "/audio/" + listaSecretos[idxSec],
            volSecreto
          );
          return;
        }
        if (audioCfg && audioCfg.secreto) {
          audioAdornoActual = audioApi.reproducirArchivo(
            "personajes/" + cfg.id + "/audio/" + audioCfg.secreto,
            volSecreto
          );
          return;
        }
      }

      if (audioCfg && audioCfg.esperarFinNormal && audioEnReproduccion(audioAdornoActual)) {
        return;
      }

      var listaNormales = (Array.isArray(listaNormalesExplicita) && listaNormalesExplicita.length > 0)
        ? listaNormalesExplicita
        : ((audioCfg && Array.isArray(audioCfg.normales)) ? audioCfg.normales : []);
      if (listaNormales.length > 0) {
        var indice = elegirIndiceSinRepetir(listaNormales.length, ultimoIndiceAudioAdorno);
        ultimoIndiceAudioAdorno = indice;
        audioAdornoActual = audioApi.reproducirArchivo(
          "personajes/" + cfg.id + "/audio/" + listaNormales[indice],
          (audioCfg && typeof audioCfg.volumenNormal === "number") ? audioCfg.volumenNormal : 0.32
        );
        return;
      }
    }
  }

  function activarEstadoTemporalAdorno(cfg, estadoNombre, duracionMs) {
    if (!cfg || !cfg.estadosSprite || !cfg.estadosSprite[estadoNombre]) return;
    if (timerEstadoCuerpo) {
      window.clearTimeout(timerEstadoCuerpo);
      timerEstadoCuerpo = null;
      miradaForzadaReposo = false;
      if (escenaEl) escenaEl.classList.remove("reaccion-cuerpo");
    }
    if (timerEstadoAdorno) {
      window.clearTimeout(timerEstadoAdorno);
      timerEstadoAdorno = null;
    }

    estadoSpriteTemporal = estadoNombre;
    actualizarMomentoVisual();

    timerEstadoAdorno = window.setTimeout(function () {
      timerEstadoAdorno = null;
      if (estadoSpriteTemporal === estadoNombre) {
        estadoSpriteTemporal = null;
      }
      actualizarMomentoVisual();
    }, duracionMs);
  }

  function activarFrownTemporalAdorno(cfg) {
    var duracion = typeof cfg.duracionAdornoTocadoMs === "number" ? cfg.duracionAdornoTocadoMs : 1100;
    activarEstadoTemporalAdorno(cfg, "adornoTocado", duracion);
  }

  function activarReaccionHoverAdorno(cfg) {
    if (!adornoHostActual || !cfg || !cfg.adorno || estadoAdorno.capturado) return;
    var duracion = typeof cfg.duracionAdornoRepelidoMs === "number" ? cfg.duracionAdornoRepelidoMs : 900;
    activarEstadoTemporalAdorno(cfg, "adornoRepelido", duracion);
  }

  function capturarAdorno(cfg) {
    if (!adornoHostActual || !cfg || estadoAdorno.capturado) return;
    if (timerEstadoAdorno) {
      window.clearTimeout(timerEstadoAdorno);
      timerEstadoAdorno = null;
    }
    if (timerEstadoCuerpo) {
      window.clearTimeout(timerEstadoCuerpo);
      timerEstadoCuerpo = null;
      miradaForzadaReposo = false;
      if (escenaEl) escenaEl.classList.remove("reaccion-cuerpo");
    }
    cancelarEstadoProximidadProlongada(true);
    proximidadProlongadaYaSono = false;
    sobreAdorno = false;
    estadoSpriteTemporal = null;
    estadoSpritePersistente = null;
    enProximidadAdorno = false;
    estadoAdorno.capturado = true;
    adornoHostActual.classList.add("adorno-capturado");
    sincronizarDebugAdorno();
    actualizarMomentoVisual();
    reproducirAudioAdorno(cfg, false);
  }

  function montarAdorno(contenedorId, personajeId) {
    var el = typeof contenedorId === "string"
      ? document.getElementById(contenedorId)
      : contenedorId;
    if (!el) return null;

    adornoHostActual = el;
    precargarAdornosCatalogo();
    var cfgInicial = (personajeId === null || personajeId === "")
      ? null
      : PERSONAJES[personajeId || (personajeActual && personajeActual.id) || "bob-esponja"];
    actualizarAdornoPersonaje(cfgInicial, false);

    if (!el.getAttribute("data-adorno-vinculado")) {
      el.setAttribute("data-adorno-vinculado", "1");
      var timerTocado = null;

      el.addEventListener("pointerenter", function (e) {
        if (e && e.pointerType === "touch") return;
        sobreAdorno = true;
        cancelarEstadoProximidadProlongada(true);
        var cfgActivo = personajeActual || cfgInicial;
        var adornoCfg = cfgActivo && cfgActivo.adorno;
        if (!adornoCfg || !adornoCfg.repelerAlHover || estadoAdorno.capturado) return;
        activarReaccionHoverAdorno(cfgActivo);
      });

      el.addEventListener("pointerleave", function (e) {
        if (e && e.pointerType === "touch") return;
        sobreAdorno = false;
        var cfgActivo = personajeActual || cfgInicial;
        if (cfgActivo && enProximidadAdorno && !estadoAdorno.capturado) {
          programarProximidadProlongada(cfgActivo);
        }
      });

      el.addEventListener("click", function (e) {
        desenfocarSiEsPuntero(el, e);
        var cfgActivo = personajeActual || cfgInicial;
        var adornoCfg = cfgActivo && cfgActivo.adorno;
        if (adornoCfg && adornoCfg.capturable) {
          enIdleAdorno = false;
          capturarAdorno(cfgActivo);
          return;
        }
        var alternantes = (adornoCfg && Array.isArray(adornoCfg.alternar)) ? adornoCfg.alternar : [];
        if (alternantes.length > 1) {
          enIdleAdorno = false;
          mirarHaciaElemento(el);
          programarInactividadAdorno();

          estadoAdorno.clics++;
          var cambiaAlternante = estadoAdorno.clics >= estadoAdorno.metaSecreta;

          el.classList.remove("adorno-tocado", "adorno-secreto");
          void el.offsetWidth;
          el.classList.add(cambiaAlternante ? "adorno-secreto" : "adorno-tocado");

          if (cambiaAlternante) {
            estadoAdorno.indiceAlternante = (estadoAdorno.indiceAlternante + 1) % alternantes.length;
            estadoAdorno.clics = 0;
            estadoAdorno.metaSecreta = 10 + Math.floor(Math.random() * 11);

            var nuevoAlt = alternantes[estadoAdorno.indiceAlternante];
            fijarImagenAdorno(
              cfgActivo,
              nuevoAlt.archivo,
              typeof nuevoAlt.escala === "number" ? nuevoAlt.escala : adornoCfg.escala
            );
            if (nuevoAlt.etiqueta) {
              el.setAttribute("aria-label", nuevoAlt.etiqueta);
            }
            if (nuevoAlt.audioCambio) {
              reproducirAudioAdorno(cfgActivo, true, nuevoAlt.audioCambio, nuevoAlt.volumenCambio);
            }
          } else {
            var altActual = alternantes[estadoAdorno.indiceAlternante] || {};
            reproducirAudioAdorno(cfgActivo, false, null, null, altActual.audiosTocar);
          }

          if (timerTocado) window.clearTimeout(timerTocado);
          timerTocado = window.setTimeout(function () {
            el.classList.remove("adorno-tocado", "adorno-secreto");
          }, 540);
          return;
        }

        var secretosEmparejados = (adornoCfg && Array.isArray(adornoCfg.secretos)) ? adornoCfg.secretos : [];
        var imagenesSecretas = (adornoCfg && Array.isArray(adornoCfg.imagenesSecretas)) ? adornoCfg.imagenesSecretas : [];
        var tieneSecretosVisuales = secretosEmparejados.length > 0 || imagenesSecretas.length > 0;

        enIdleAdorno = false;
        mirarHaciaElemento(el);
        programarInactividadAdorno();

        if (tieneSecretosVisuales && estadoAdorno.enSecretoVisual) {
          detenerAudioElemento(audioAdornoActual);
          audioAdornoActual = null;
          if (timerEstadoAdorno) {
            window.clearTimeout(timerEstadoAdorno);
            timerEstadoAdorno = null;
          }
          if (timerEstadoCuerpo) {
            window.clearTimeout(timerEstadoCuerpo);
            timerEstadoCuerpo = null;
            miradaForzadaReposo = false;
            if (escenaEl) escenaEl.classList.remove("reaccion-cuerpo");
          }
          estadoSpriteTemporal = null;
          estadoAdorno.enSecretoVisual = false;
          estadoAdorno.secretoActual = null;
          estadoAdorno.clics = 0;
          estadoAdorno.metaSecreta = 10 + Math.floor(Math.random() * 11);

          fijarImagenAdorno(cfgActivo, adornoCfg.archivo, adornoCfg.escala);
          el.setAttribute("aria-label", adornoCfg.etiqueta || cfgActivo.nombre);
          actualizarMomentoVisual();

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

          if (esSecreto) {
            if (timerEstadoAdorno) {
              window.clearTimeout(timerEstadoAdorno);
              timerEstadoAdorno = null;
            }
            if (timerEstadoCuerpo) {
              window.clearTimeout(timerEstadoCuerpo);
              timerEstadoCuerpo = null;
              miradaForzadaReposo = false;
              if (escenaEl) escenaEl.classList.remove("reaccion-cuerpo");
            }
            estadoSpriteTemporal = null;

            if (secretosEmparejados.length > 0) {
              var idxPar = elegirIndiceSinRepetir(secretosEmparejados.length, ultimoIndiceImagenSecreta);
              ultimoIndiceImagenSecreta = idxPar;
              var parSecreto = secretosEmparejados[idxPar];
              estadoAdorno.secretoActual = parSecreto;
              estadoAdorno.enSecretoVisual = true;
              fijarImagenAdorno(cfgActivo, parSecreto.archivo, parSecreto.escala);
              if (parSecreto.etiqueta) {
                el.setAttribute("aria-label", parSecreto.etiqueta);
              }
              actualizarMomentoVisual();
              reproducirAudioAdorno(cfgActivo, true, parSecreto.audio, parSecreto.volumen);
            } else if (imagenesSecretas.length > 0) {
              var idxImg = elegirIndiceSinRepetir(imagenesSecretas.length, ultimoIndiceImagenSecreta);
              ultimoIndiceImagenSecreta = idxImg;
              fijarImagenAdorno(cfgActivo, imagenesSecretas[idxImg], adornoCfg.escala);
              estadoAdorno.enSecretoVisual = true;
              actualizarMomentoVisual();
              reproducirAudioAdorno(cfgActivo, true);
            } else {
              estadoAdorno.clics = 0;
              estadoAdorno.metaSecreta = 15 + Math.floor(Math.random() * 16);
              reproducirAudioAdorno(cfgActivo, true);
            }
          } else {
            activarFrownTemporalAdorno(cfgActivo);
            reproducirAudioAdorno(cfgActivo, false);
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
    if (
      typeof location !== "undefined" &&
      (location.search.indexOf("debugOjos=1") !== -1 || location.hash.indexOf("debugOjos=1") !== -1)
    ) {
      modoDepuracion = true;
    }

    vincularEventos();
    return renderizarPersonaje(typeof personajeId === "undefined" ? "bob-esponja" : personajeId);
  }

  function cambiarPersonaje(personajeId) {
    if (!hostActual) return null;

    if (timerCambioPersonaje) {
      window.clearTimeout(timerCambioPersonaje);
      timerCambioPersonaje = null;
    }
    if (timerCambioAdorno) {
      window.clearTimeout(timerCambioAdorno);
      timerCambioAdorno = null;
    }

    if (personajeId === null || personajeId === "") {
      if (!personajeActual && !escenaEl) {
        return null;
      }
      if (!escenaEl || reducirMovimientoActivo()) {
        limpiarPersonajeActual();
        return null;
      }

      escenaEl.classList.remove("cambiando-entrada", "reaccion-cuerpo");
      escenaEl.classList.add("cambiando-salida");

      if (adornoHostActual && !adornoHostActual.hidden && !adornoHostActual.classList.contains("saliendo-adorno")) {
        adornoHostActual.classList.remove("cambiando-adorno", "entrando-adorno");
        void adornoHostActual.offsetWidth;
        adornoHostActual.classList.add("saliendo-adorno");
      }

      timerCambioPersonaje = window.setTimeout(function () {
        timerCambioPersonaje = null;
        limpiarPersonajeActual();
      }, 180);
      return null;
    }

    var destinoId = PERSONAJES[personajeId] ? personajeId : "bob-esponja";
    if (personajeActual && personajeActual.id === destinoId) {
      if (escenaEl && escenaEl.classList.contains("cambiando-salida")) {
        return renderizarPersonaje(destinoId, !reducirMovimientoActivo());
      }
      return escenaEl;
    }

    if (!escenaEl) {
      var animar = !reducirMovimientoActivo();
      return renderizarPersonaje(destinoId, animar);
    }

    if (reducirMovimientoActivo()) {
      return renderizarPersonaje(destinoId, false);
    }

    escenaEl.classList.remove("cambiando-entrada", "reaccion-cuerpo");
    escenaEl.classList.add("cambiando-salida");

    if (adornoHostActual && !adornoHostActual.hidden && !adornoHostActual.classList.contains("saliendo-adorno")) {
      adornoHostActual.classList.remove("cambiando-adorno", "entrando-adorno");
      void adornoHostActual.offsetWidth;
      adornoHostActual.classList.add("saliendo-adorno");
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

  function pausar() {
    pausado = true;
    limpiarTemporizadorInactividad();
    limpiarTimersYAudiosInteraccion();
    sincronizarDebugAdorno();
    enIdleAdorno = false;
    objetivoPuntero = null;
    if (animId) {
      window.cancelAnimationFrame(animId);
      animId = null;
    }
  }

  function reanudar() {
    if (!pausado) return;
    pausado = false;
    if (personajeActual) {
      actualizarMomentoVisual();
      sincronizarDebugAdorno();
      calcularObjetivoReposo();
      aplicarTransformacionesOjos(true);
    }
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
    sincronizarDebugAdorno();
  }

  window.DUtilsPersonaje = {
    montar: montar,
    montarAdorno: montarAdorno,
    cambiarPersonaje: cambiarPersonaje,
    mirarHaciaElemento: mirarHaciaElemento,
    centrarMirada: centrarMirada,
    pausar: pausar,
    reanudar: reanudar,
    registrarPersonaje: registrarPersonaje,
    depurar: depurar
  };
})();
