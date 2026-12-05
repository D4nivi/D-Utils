/* =========================================================
   D-Utils · Módulo de Radio Integrada
   - Componente modular de audio para toda la interfaz
   - 3 Playlists locales con cola, aleatorio y repetir canción
   - Popup de exploración y control estilo reproductor moderno
   - Sin almacenamiento en localStorage: arranca en Música ambiental
   - Compatible 100% estático con GitHub Pages y file://
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsRadio && window.DUtilsRadio._inicializado) return;

  // ▼▼▼ CONFIGURACIÓN DE PLAYLISTS ▼▼▼ ----------------------------------
  var PLAYLISTS = [
    {
      id: "canciones-castellano",
      nombre: "Canciones de Bob Esponja (Castellano)",
      tracks: [
        { title: "Pantalones rotos", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/1. Pantalones rotos.mp3" },
        { title: "FUN", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/2. FUN.mp3" },
        { title: "Loop De Loop", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/3. Loop De Loop.mp3" },
        { title: "Mi amigo eres tú", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/4. Mi amigo eres tú.mp3" },
        { title: "Primera navidad para mí", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/5. Primera navidad para mí.mp3" },
        { title: "Esta cocina no es mi hogar", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/6. Esta cocina no es mi hogar.mp3" },
        { title: "Jersey a rayas", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/7. Jersey a rayas.mp3" },
        { title: "Bajo el sol", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/8. Bajo el sol.mp3" },
        { title: "Cuando los mundos choquen", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/9. Cuando los mundos choquen.mp3" },
        { title: "Ching Ching", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/10. Ching Ching.mp3" },
        { title: "4 hebras", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/11. 4 hebras.mp3" },
        { title: "En el fondo de este pozo", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/12. En el fondo de este pozo.mp3" },
        { title: "Best Day Ever", artist: "Bob Esponja (Castellano)", tag: "OST", src: "audio/musica/canciones-castellano/13. Best Day Ever.mp3" }
      ]
    },
    {
      id: "musica-ambiental",
      nombre: "Música ambiental",
      tracks: [
        { title: "Hawaiian Dreams", artist: "Música ambiental", tag: "Ambient", src: "audio/musica/musica-ambiental/Hawaiian Dreams.mp3" },
        { title: "Hawaiian Lullaby", artist: "Música ambiental", tag: "Ambient", src: "audio/musica/musica-ambiental/Hawaiian Lullaby.mp3" },
        { title: "Hula Dreams", artist: "Música ambiental", tag: "Ambient", src: "audio/musica/musica-ambiental/Hula Dreams.mp3" },
        { title: "Welcome to Bikini Bottom", artist: "Música ambiental", tag: "Ambient", src: "audio/musica/musica-ambiental/Welcome to bikini bottom.mp3" }
      ]
    },
    {
      id: "bikini-horrors",
      nombre: "Bikini Horrors",
      tracks: [
        { title: "Freaky Menu", artist: "Spongephanes", tag: "OST", src: "audio/musica/bikini-horrors/freakyMenu.mp3" }
      ]
    }
  ];
  // ▲▲▲ CONFIGURACIÓN DE PLAYLISTS ▲▲▲ ----------------------------------

  var VOLUMEN_PREDETERMINADO = 0.2;

  function obtenerPlaylistInicialIdx() {
    for (var i = 0; i < PLAYLISTS.length; i++) {
      if (PLAYLISTS[i].id === "musica-ambiental") return i;
    }
    return 0;
  }

  function construirOrdenNatural(idxPlaylist) {
    var pl = PLAYLISTS[idxPlaylist];
    var total = pl && Array.isArray(pl.tracks) ? pl.tracks.length : 0;
    var orden = [];
    for (var i = 0; i < total; i++) orden.push(i);
    return orden;
  }

  function barajarIndices(indices, ordenAnterior) {
    if (indices.length <= 1) return indices.slice();
    var anteriorJson = Array.isArray(ordenAnterior) ? JSON.stringify(ordenAnterior) : "";
    var naturalJson = JSON.stringify(indices);
    var candidato = indices.slice();

    for (var intento = 0; intento < 8; intento++) {
      candidato = indices.slice();
      for (var j = candidato.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var tmp = candidato[j];
        candidato[j] = candidato[k];
        candidato[k] = tmp;
      }
      var candidatoJson = JSON.stringify(candidato);
      if (candidatoJson !== anteriorJson && (indices.length <= 2 || candidatoJson !== naturalJson)) {
        break;
      }
    }
    return candidato;
  }

  var audioRadio = null;
  var playlistActivaIdx = obtenerPlaylistInicialIdx();
  var playlistVistaIdx = playlistActivaIdx;
  var ordenCola = construirOrdenNatural(playlistActivaIdx);
  var ultimoOrdenAleatorioPorPlaylist = {};
  var posicionCola = 0;
  var aleatorioActivo = false;
  var repetirCancion = false;
  var radioSonando = false;
  var radioVolumen = VOLUMEN_PREDETERMINADO;
  var radioVolumenPrevio = VOLUMEN_PREDETERMINADO;
  var modalAbierto = false;
  var elementoFocoPrevio = null;

  // Ubicación del script actual para resolver rutas hacia assets/
  var baseScript = document.currentScript ? document.currentScript.src : location.href;

  function resolverRutaAudio(src) {
    if (!src) return "";
    if (/^https?:\/\/|^\/\//i.test(src)) return src;
    if (window.DUtils && window.DUtils.rutaAssets) {
      return window.DUtils.rutaAssets + src;
    }
    try {
      return new URL("../../assets/" + src, baseScript).href;
    } catch (e) {
      return "../../assets/" + encodeURI(src);
    }
  }

  function obtenerIcono(nombre) {
    return (window.DUtilsIconos && window.DUtilsIconos[nombre]) || "";
  }

  function reproducirSonidoClick() {
    if (window.DUtils && window.DUtils.audio && window.DUtils.audio.click) {
      window.DUtils.audio.click();
    }
  }

  function reproducirSonidoAccion() {
    if (window.DUtils && window.DUtils.audio && window.DUtils.audio.accion) {
      window.DUtils.audio.accion();
    }
  }

  function obtenerPlaylistActiva() {
    return PLAYLISTS[playlistActivaIdx] || { id: "", nombre: "Radio", tracks: [] };
  }

  function obtenerPlaylistVista() {
    return PLAYLISTS[playlistVistaIdx] || obtenerPlaylistActiva();
  }

  function obtenerPistasActivas() {
    var pl = obtenerPlaylistActiva();
    return Array.isArray(pl.tracks) ? pl.tracks : [];
  }

  function obtenerIndiceTrackActual() {
    var tracks = obtenerPistasActivas();
    if (!tracks.length) return -1;
    if (!ordenCola.length || posicionCola < 0 || posicionCola >= ordenCola.length) {
      return 0;
    }
    var idx = ordenCola[posicionCola];
    return (idx >= 0 && idx < tracks.length) ? idx : 0;
  }

  function obtenerPistaActual() {
    var tracks = obtenerPistasActivas();
    var idx = obtenerIndiceTrackActual();
    return (idx >= 0 && tracks[idx]) ? tracks[idx] : null;
  }

  function crearEcualizador(claseExtra) {
    var eq = document.createElement("div");
    eq.className = "radio-eq" + (claseExtra ? " " + claseExtra : "");
    eq.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 4; i++) {
      var bar = document.createElement("span");
      bar.className = "radio-eq-bar";
      eq.appendChild(bar);
    }
    return eq;
  }

  function obtenerAudioRadio() {
    if (!audioRadio) {
      audioRadio = new Audio();
      audioRadio.preload = "metadata";
      audioRadio.volume = radioVolumen;

      audioRadio.addEventListener("ended", function () {
        var tracks = obtenerPistasActivas();
        if (!tracks.length) return;
        if (repetirCancion || tracks.length <= 1) {
          audioRadio.currentTime = 0;
          var promesa = audioRadio.play();
          if (promesa !== undefined) {
            promesa.catch(function () {});
          }
        } else {
          cargarPistaEnCola(posicionCola + 1, true);
        }
      });

      audioRadio.addEventListener("play", function () {
        radioSonando = true;
        actualizarTodaUI();
      });

      audioRadio.addEventListener("pause", function () {
        radioSonando = false;
        actualizarTodaUI();
      });

      audioRadio.addEventListener("error", function () {
        radioSonando = false;
        actualizarTodaUI();
      });

      cargarPistaEnCola(posicionCola, false);
    }
    return audioRadio;
  }

  function cargarPistaEnCola(pos, autoPlay) {
    var tracks = obtenerPistasActivas();
    if (!tracks.length || !ordenCola.length) {
      if (audioRadio) {
        audioRadio.pause();
        audioRadio.removeAttribute("src");
      }
      radioSonando = false;
      actualizarTodaUI();
      return;
    }

    if (pos < 0) pos = ordenCola.length - 1;
    if (pos >= ordenCola.length) pos = 0;
    posicionCola = pos;

    var pista = obtenerPistaActual();
    if (!pista) return;

    if (audioRadio) {
      var estabaReproduciendo = autoPlay || (!audioRadio.paused && !audioRadio.ended && radioSonando);
      audioRadio.src = resolverRutaAudio(pista.src);
      audioRadio.currentTime = 0;
      if (estabaReproduciendo) {
        var promesa = audioRadio.play();
        if (promesa !== undefined) {
          promesa.then(function () {
            radioSonando = true;
            actualizarTodaUI();
          }).catch(function (error) {
            if (error && error.name !== "AbortError") {
              radioSonando = false;
              actualizarTodaUI();
            }
          });
        }
      }
    }
    actualizarTodaUI();
  }

  function activarPlaylistYReproducir(idxPlaylist, indiceTrackOriginal, autoPlay) {
    var pl = PLAYLISTS[idxPlaylist];
    if (!pl || !pl.tracks.length) return false;

    playlistActivaIdx = idxPlaylist;
    var ordenBase = construirOrdenNatural(playlistActivaIdx);
    var trackObjetivo = (typeof indiceTrackOriginal === "number" && indiceTrackOriginal >= 0 && indiceTrackOriginal < pl.tracks.length)
      ? indiceTrackOriginal
      : 0;

    if (aleatorioActivo) {
      var ordenExistente = ultimoOrdenAleatorioPorPlaylist[playlistActivaIdx];
      if (Array.isArray(ordenExistente) && ordenExistente.length === ordenBase.length) {
        ordenCola = ordenExistente.slice();
      } else {
        ordenCola = barajarIndices(ordenBase, ultimoOrdenAleatorioPorPlaylist[playlistActivaIdx]);
        ultimoOrdenAleatorioPorPlaylist[playlistActivaIdx] = ordenCola.slice();
      }
      posicionCola = Math.max(0, ordenCola.indexOf(trackObjetivo));
    } else {
      ordenCola = ordenBase;
      posicionCola = Math.max(0, ordenCola.indexOf(trackObjetivo));
    }

    obtenerAudioRadio();
    cargarPistaEnCola(posicionCola, !!autoPlay);
    return true;
  }

  function alternarRadio(permitirPlaylistVista) {
    var tracksActivos = obtenerPistasActivas();
    var plVista = obtenerPlaylistVista();

    if (permitirPlaylistVista && playlistVistaIdx !== playlistActivaIdx && !radioSonando && plVista.tracks.length > 0) {
      activarPlaylistYReproducir(playlistVistaIdx, 0, true);
      return;
    }

    if (!tracksActivos.length) return;

    var audio = obtenerAudioRadio();
    if (!audio) return;

    if (audio.paused) {
      if (!audio.src) {
        cargarPistaEnCola(posicionCola, false);
      }
      var promesa = audio.play();
      if (promesa !== undefined) {
        promesa.then(function () {
          radioSonando = true;
          actualizarTodaUI();
        }).catch(function () {
          radioSonando = false;
          actualizarTodaUI();
        });
      }
    } else {
      audio.pause();
      radioSonando = false;
      actualizarTodaUI();
    }
  }

  function siguientePista() {
    if (obtenerPistasActivas().length <= 1) return;
    cargarPistaEnCola(posicionCola + 1, radioSonando);
    reproducirSonidoAccion();
  }

  function anteriorPista() {
    if (obtenerPistasActivas().length <= 1) return;
    cargarPistaEnCola(posicionCola - 1, radioSonando);
    reproducirSonidoAccion();
  }

  function alternarAleatorio() {
    aleatorioActivo = !aleatorioActivo;
    var tracks = obtenerPistasActivas();
    if (tracks.length > 0) {
      var trackActual = obtenerIndiceTrackActual();
      var ordenNatural = construirOrdenNatural(playlistActivaIdx);
      if (aleatorioActivo) {
        ordenCola = barajarIndices(ordenNatural, ultimoOrdenAleatorioPorPlaylist[playlistActivaIdx]);
        ultimoOrdenAleatorioPorPlaylist[playlistActivaIdx] = ordenCola.slice();
        posicionCola = trackActual >= 0 ? Math.max(0, ordenCola.indexOf(trackActual)) : 0;
      } else {
        ordenCola = ordenNatural;
        posicionCola = trackActual >= 0 ? Math.max(0, ordenCola.indexOf(trackActual)) : 0;
      }
    }
    if (playlistVistaIdx !== playlistActivaIdx) {
      var ordenVista = construirOrdenNatural(playlistVistaIdx);
      if (aleatorioActivo && ordenVista.length > 1) {
        ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx] = barajarIndices(
          ordenVista,
          ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx]
        );
      }
    }
    reproducirSonidoAccion();
    actualizarTodaUI();
  }

  function alternarRepetir() {
    repetirCancion = !repetirCancion;
    reproducirSonidoClick();
    actualizarTodaUI();
  }

  var ultimoEstadoEmitido = {
    sonando: null,
    volumen: null,
    aleatorio: null,
    repetir: null,
    playlistId: null,
    pistaSrc: null
  };

  function emitirCambioRadio() {
    var plActiva = obtenerPlaylistActiva();
    var pista = obtenerPistaActual();
    var playlistId = plActiva ? plActiva.id : "";
    var pistaSrc = pista ? pista.src : "";

    if (
      ultimoEstadoEmitido.sonando === radioSonando &&
      ultimoEstadoEmitido.volumen === radioVolumen &&
      ultimoEstadoEmitido.aleatorio === aleatorioActivo &&
      ultimoEstadoEmitido.repetir === repetirCancion &&
      ultimoEstadoEmitido.playlistId === playlistId &&
      ultimoEstadoEmitido.pistaSrc === pistaSrc
    ) {
      return;
    }

    ultimoEstadoEmitido.sonando = radioSonando;
    ultimoEstadoEmitido.volumen = radioVolumen;
    ultimoEstadoEmitido.aleatorio = aleatorioActivo;
    ultimoEstadoEmitido.repetir = repetirCancion;
    ultimoEstadoEmitido.playlistId = playlistId;
    ultimoEstadoEmitido.pistaSrc = pistaSrc;

    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("dutils:radio-cambiada", {
        detail: {
          sonando: radioSonando,
          volumen: radioVolumen,
          aleatorio: aleatorioActivo,
          repetir: repetirCancion,
          playlistId: playlistId,
          pista: pista
        }
      }));
    }
  }

  function fijarVolumenRadio(nuevoVolumen) {
    radioVolumen = Math.max(0, Math.min(1, nuevoVolumen));
    if (radioVolumen > 0) radioVolumenPrevio = radioVolumen;
    if (audioRadio) {
      audioRadio.volume = radioVolumen;
    }
    actualizarUIRadioVolumen();
    emitirCambioRadio();
  }

  function alternarMuteRadio() {
    if (radioVolumen > 0) {
      radioVolumenPrevio = radioVolumen;
      fijarVolumenRadio(0);
    } else {
      fijarVolumenRadio(radioVolumenPrevio > 0 ? radioVolumenPrevio : VOLUMEN_PREDETERMINADO);
    }
    reproducirSonidoClick();
  }

  // Elementos DOM del widget en barra superior
  var radioWidgetEl = null;
  var radioPlayBtnEl = null;
  var radioPrevBtnEl = null;
  var radioNextBtnEl = null;
  var radioColaBtnEl = null;
  var radioVolBtnEl = null;
  var radioSliderEl = null;
  var radioTrackEl = null;
  var radioDisplayEl = null;

  // Elementos DOM del popup modal de cola/playlists
  var modalOverlayEl = null;
  var modalCerrarBtnEl = null;
  var modalPlPrevBtnEl = null;
  var modalPlNextBtnEl = null;
  var modalPlTituloEl = null;
  var modalPlSubEl = null;
  var modalListaEl = null;
  var modalAhoraEl = null;
  var modalShuffleBtnEl = null;
  var modalPrevBtnEl = null;
  var modalPlayBtnEl = null;
  var modalNextBtnEl = null;
  var modalRepeatBtnEl = null;

  function actualizarUIRadio() {
    emitirCambioRadio();
    if (!radioWidgetEl) return;

    var tracks = obtenerPistasActivas();
    var sinPasos = tracks.length <= 1;
    var sinCanciones = tracks.length === 0;

    radioWidgetEl.classList.toggle("playing", radioSonando);
    radioWidgetEl.classList.toggle("single-track", sinPasos);

    var pista = obtenerPistaActual();
    var plActiva = obtenerPlaylistActiva();

    if (radioTrackEl) {
      radioTrackEl.textContent = pista ? pista.title : plActiva.nombre;
    }

    if (radioDisplayEl) {
      radioDisplayEl.setAttribute("aria-expanded", modalAbierto ? "true" : "false");
      if (pista) {
        var estadoTexto = radioSonando ? "Reproduciendo" : "Pausada";
        var artistaTexto = pista.artist ? " — " + pista.artist : "";
        radioDisplayEl.title = estadoTexto + ": " + pista.title + artistaTexto + " (" + plActiva.nombre + ") · Clic para abrir cola";
      } else {
        radioDisplayEl.title = plActiva.nombre + " (Vacía) · Clic para abrir playlists";
      }
    }

    if (radioPrevBtnEl) {
      radioPrevBtnEl.disabled = sinPasos;
      radioPrevBtnEl.innerHTML = obtenerIcono("radioPrev");
    }

    if (radioPlayBtnEl) {
      radioPlayBtnEl.disabled = sinCanciones;
      radioPlayBtnEl.setAttribute("aria-label", radioSonando ? "Pausar radio" : "Reproducir radio");
      radioPlayBtnEl.title = sinCanciones
        ? "Esta playlist no tiene canciones"
        : (radioSonando ? "Pausar radio (Pulsa R)" : "Reproducir radio (Pulsa R)");
      radioPlayBtnEl.innerHTML = radioSonando ? obtenerIcono("radioPause") : obtenerIcono("radioPlay");
    }

    if (radioNextBtnEl) {
      radioNextBtnEl.disabled = sinPasos;
      radioNextBtnEl.innerHTML = obtenerIcono("radioNext");
    }

    if (radioColaBtnEl) {
      radioColaBtnEl.classList.toggle("activo", modalAbierto);
      radioColaBtnEl.setAttribute("aria-expanded", modalAbierto ? "true" : "false");
      radioColaBtnEl.innerHTML = obtenerIcono("radioCola");
    }
  }

  function actualizarUIRadioVolumen() {
    if (radioSliderEl) {
      radioSliderEl.value = String(radioVolumen);
      var pct = Math.round(radioVolumen * 100);
      radioSliderEl.title = "Volumen: " + pct + "%";
    }

    if (radioVolBtnEl) {
      var esMute = radioVolumen === 0;
      radioVolBtnEl.setAttribute("aria-label", esMute ? "Restablecer volumen de radio" : "Silenciar radio");
      radioVolBtnEl.title = esMute ? "Restablecer volumen de radio" : "Silenciar radio";
      radioVolBtnEl.innerHTML = esMute ? obtenerIcono("radioMute") : obtenerIcono("radioVol");
    }
  }

  function renderizarListaModal() {
    if (!modalListaEl) return;
    modalListaEl.innerHTML = "";

    var plVista = obtenerPlaylistVista();
    var tracksVista = Array.isArray(plVista.tracks) ? plVista.tracks : [];
    var esActiva = playlistVistaIdx === playlistActivaIdx;
    var trackActualIdx = obtenerIndiceTrackActual();

    if (!tracksVista.length) {
      var vacio = document.createElement("div");
      vacio.className = "radio-modal-vacio";
      var ico = document.createElement("span");
      ico.className = "radio-modal-vacio-icono";
      ico.setAttribute("aria-hidden", "true");
      ico.innerHTML = obtenerIcono("musica");
      var msg = document.createElement("p");
      msg.textContent = "Esta playlist está vacía por ahora.";
      vacio.appendChild(ico);
      vacio.appendChild(msg);
      modalListaEl.appendChild(vacio);
      return;
    }

    var ordenMostrado;
    if (esActiva && ordenCola.length === tracksVista.length) {
      ordenMostrado = ordenCola;
    } else if (aleatorioActivo && tracksVista.length > 1) {
      if (!Array.isArray(ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx]) ||
          ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx].length !== tracksVista.length) {
        ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx] = barajarIndices(
          construirOrdenNatural(playlistVistaIdx),
          null
        );
      }
      ordenMostrado = ultimoOrdenAleatorioPorPlaylist[playlistVistaIdx];
    } else {
      ordenMostrado = construirOrdenNatural(playlistVistaIdx);
    }

    for (var pos = 0; pos < ordenMostrado.length; pos++) {
      (function (posEnOrden, idxTrack) {
        var pista = tracksVista[idxTrack];
        if (!pista) return;

        var esPistaActiva = esActiva && idxTrack === trackActualIdx;
        var fila = document.createElement("button");
        fila.type = "button";
        fila.className = "radio-modal-track" + (esPistaActiva ? " activa" : "") + (esPistaActiva && radioSonando ? " sonando" : "");
        fila.setAttribute("role", "option");
        fila.setAttribute("aria-selected", esPistaActiva ? "true" : "false");

        var ind = document.createElement("span");
        ind.className = "radio-modal-track-ind";
        ind.setAttribute("aria-hidden", "true");
        if (esPistaActiva && radioSonando) {
          ind.appendChild(crearEcualizador("radio-eq-mini"));
        } else {
          ind.innerHTML = obtenerIcono("musica");
        }

        var textoBox = document.createElement("span");
        textoBox.className = "radio-modal-track-info";

        var tituloEl = document.createElement("span");
        tituloEl.className = "radio-modal-track-titulo";
        tituloEl.textContent = pista.title;

        var subEl = document.createElement("span");
        subEl.className = "radio-modal-track-artista";
        subEl.textContent = pista.artist || plVista.nombre;

        textoBox.appendChild(tituloEl);
        textoBox.appendChild(subEl);

        fila.appendChild(ind);
        fila.appendChild(textoBox);

        fila.addEventListener("click", function () {
          reproducirSonidoAccion();
          if (playlistVistaIdx !== playlistActivaIdx) {
            activarPlaylistYReproducir(playlistVistaIdx, idxTrack, true);
          } else {
            obtenerAudioRadio();
            cargarPistaEnCola(posEnOrden, true);
          }
        });

        modalListaEl.appendChild(fila);
      })(pos, ordenMostrado[pos]);
    }
  }

  function actualizarPopupRadio() {
    if (!modalOverlayEl) return;

    modalOverlayEl.classList.toggle("abierto", modalAbierto);
    modalOverlayEl.setAttribute("aria-hidden", modalAbierto ? "false" : "true");
    if (!modalAbierto) return;

    var plVista = obtenerPlaylistVista();
    var plActiva = obtenerPlaylistActiva();
    var tracksVista = Array.isArray(plVista.tracks) ? plVista.tracks : [];
    var tracksActivos = obtenerPistasActivas();
    var pistaActual = obtenerPistaActual();

    if (modalCerrarBtnEl) modalCerrarBtnEl.innerHTML = obtenerIcono("cerrar");
    if (modalPlPrevBtnEl) modalPlPrevBtnEl.innerHTML = obtenerIcono("chevronIzq");
    if (modalPlNextBtnEl) modalPlNextBtnEl.innerHTML = obtenerIcono("chevronDer");

    if (modalPlTituloEl) {
      modalPlTituloEl.textContent = plVista.nombre;
    }

    if (modalPlSubEl) {
      var n = tracksVista.length;
      var txtCount = n === 0 ? "Vacía" : (n === 1 ? "1 canción" : n + " canciones");
      var txtOrden = n > 1 ? (" · " + (aleatorioActivo ? "Orden aleatorio" : "Orden natural")) : "";
      modalPlSubEl.textContent = txtCount + txtOrden;
    }

    if (modalAhoraEl) {
      if (pistaActual) {
        modalAhoraEl.textContent = (radioSonando ? "Sonando: " : "En pausa: ") + pistaActual.title + " · " + plActiva.nombre;
      } else {
        modalAhoraEl.textContent = "Sin canción seleccionada · " + plActiva.nombre;
      }
    }

    if (modalShuffleBtnEl) {
      modalShuffleBtnEl.classList.toggle("activo", aleatorioActivo);
      modalShuffleBtnEl.setAttribute("aria-pressed", aleatorioActivo ? "true" : "false");
      modalShuffleBtnEl.title = aleatorioActivo ? "Desactivar orden aleatorio (volver al orden natural)" : "Aleatorizar orden de playlist";
      modalShuffleBtnEl.innerHTML = obtenerIcono("radioAleatorio");
    }

    if (modalPrevBtnEl) {
      modalPrevBtnEl.disabled = tracksActivos.length <= 1;
      modalPrevBtnEl.innerHTML = obtenerIcono("radioPrev");
    }

    if (modalPlayBtnEl) {
      var puedeIniciarVista = playlistVistaIdx !== playlistActivaIdx && !radioSonando && tracksVista.length > 0;
      modalPlayBtnEl.disabled = tracksActivos.length === 0 && !puedeIniciarVista;
      modalPlayBtnEl.classList.toggle("sonando", radioSonando);
      modalPlayBtnEl.setAttribute("aria-label", radioSonando ? "Pausar" : "Reproducir");
      modalPlayBtnEl.title = radioSonando ? "Pausar" : "Reproducir";
      modalPlayBtnEl.innerHTML = radioSonando ? obtenerIcono("radioPause") : obtenerIcono("radioPlay");
    }

    if (modalNextBtnEl) {
      modalNextBtnEl.disabled = tracksActivos.length <= 1;
      modalNextBtnEl.innerHTML = obtenerIcono("radioNext");
    }

    if (modalRepeatBtnEl) {
      modalRepeatBtnEl.classList.toggle("activo", repetirCancion);
      modalRepeatBtnEl.setAttribute("aria-pressed", repetirCancion ? "true" : "false");
      modalRepeatBtnEl.title = repetirCancion ? "Desactivar repetir canción" : "Repetir canción actual";
      modalRepeatBtnEl.innerHTML = obtenerIcono("radioRepetir");
    }

    renderizarListaModal();
  }

  function actualizarTodaUI() {
    actualizarUIRadio();
    actualizarPopupRadio();
  }

  function cambiarPlaylistVista(delta) {
    playlistVistaIdx = (playlistVistaIdx + delta + PLAYLISTS.length) % PLAYLISTS.length;
    reproducirSonidoClick();
    actualizarPopupRadio();
  }

  function asegurarModalCreado() {
    if (modalOverlayEl || typeof document === "undefined" || !document.body) return;

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay radio-modal-overlay";
    overlay.setAttribute("aria-hidden", "true");
    modalOverlayEl = overlay;

    var card = document.createElement("div");
    card.className = "modal-card radio-modal-card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", "Cola y playlists de la radio");

    // Botón cerrar
    modalCerrarBtnEl = document.createElement("button");
    modalCerrarBtnEl.type = "button";
    modalCerrarBtnEl.className = "btn-cerrar-modal";
    modalCerrarBtnEl.setAttribute("aria-label", "Cerrar cola de radio");
    modalCerrarBtnEl.title = "Cerrar (Esc)";
    modalCerrarBtnEl.addEventListener("click", function () {
      reproducirSonidoClick();
      cerrarCola();
    });

    // Cabecera de playlist con flechas
    var header = document.createElement("div");
    header.className = "radio-modal-header";

    var nav = document.createElement("div");
    nav.className = "radio-modal-playlist-nav";

    modalPlPrevBtnEl = document.createElement("button");
    modalPlPrevBtnEl.type = "button";
    modalPlPrevBtnEl.className = "radio-modal-nav";
    modalPlPrevBtnEl.setAttribute("aria-label", "Playlist anterior");
    modalPlPrevBtnEl.title = "Playlist anterior";
    modalPlPrevBtnEl.addEventListener("click", function () {
      cambiarPlaylistVista(-1);
    });

    var tituloWrap = document.createElement("div");
    tituloWrap.className = "radio-modal-playlist-titulos";

    modalPlTituloEl = document.createElement("h2");
    modalPlTituloEl.className = "radio-modal-playlist-nombre";

    modalPlSubEl = document.createElement("span");
    modalPlSubEl.className = "radio-modal-playlist-sub";

    tituloWrap.appendChild(modalPlTituloEl);
    tituloWrap.appendChild(modalPlSubEl);

    modalPlNextBtnEl = document.createElement("button");
    modalPlNextBtnEl.type = "button";
    modalPlNextBtnEl.className = "radio-modal-nav";
    modalPlNextBtnEl.setAttribute("aria-label", "Playlist siguiente");
    modalPlNextBtnEl.title = "Playlist siguiente";
    modalPlNextBtnEl.addEventListener("click", function () {
      cambiarPlaylistVista(1);
    });

    nav.appendChild(modalPlPrevBtnEl);
    nav.appendChild(tituloWrap);
    nav.appendChild(modalPlNextBtnEl);

    header.appendChild(nav);

    // Lista de canciones
    modalListaEl = document.createElement("div");
    modalListaEl.className = "radio-modal-lista dutils-scroll-sm";
    modalListaEl.setAttribute("role", "listbox");
    modalListaEl.setAttribute("aria-label", "Canciones de la playlist");

    // Pie de controles estilo reproductor
    var footer = document.createElement("div");
    footer.className = "radio-modal-footer";

    modalAhoraEl = document.createElement("div");
    modalAhoraEl.className = "radio-modal-ahora";

    var controles = document.createElement("div");
    controles.className = "radio-modal-controles";

    modalShuffleBtnEl = document.createElement("button");
    modalShuffleBtnEl.type = "button";
    modalShuffleBtnEl.className = "radio-modal-toggle";
    modalShuffleBtnEl.setAttribute("aria-label", "Aleatorizar orden de playlist");
    modalShuffleBtnEl.addEventListener("click", alternarAleatorio);

    modalPrevBtnEl = document.createElement("button");
    modalPrevBtnEl.type = "button";
    modalPrevBtnEl.className = "radio-modal-ctrl";
    modalPrevBtnEl.setAttribute("aria-label", "Canción anterior");
    modalPrevBtnEl.title = "Canción anterior";
    modalPrevBtnEl.addEventListener("click", anteriorPista);

    modalPlayBtnEl = document.createElement("button");
    modalPlayBtnEl.type = "button";
    modalPlayBtnEl.className = "radio-modal-ctrl radio-modal-ctrl-play";
    modalPlayBtnEl.setAttribute("aria-label", "Reproducir o pausar");
    modalPlayBtnEl.addEventListener("click", function () {
      reproducirSonidoClick();
      alternarRadio(true);
    });

    modalNextBtnEl = document.createElement("button");
    modalNextBtnEl.type = "button";
    modalNextBtnEl.className = "radio-modal-ctrl";
    modalNextBtnEl.setAttribute("aria-label", "Canción siguiente");
    modalNextBtnEl.title = "Canción siguiente";
    modalNextBtnEl.addEventListener("click", siguientePista);

    modalRepeatBtnEl = document.createElement("button");
    modalRepeatBtnEl.type = "button";
    modalRepeatBtnEl.className = "radio-modal-toggle";
    modalRepeatBtnEl.setAttribute("aria-label", "Repetir canción");
    modalRepeatBtnEl.addEventListener("click", alternarRepetir);

    controles.appendChild(modalShuffleBtnEl);
    controles.appendChild(modalPrevBtnEl);
    controles.appendChild(modalPlayBtnEl);
    controles.appendChild(modalNextBtnEl);
    controles.appendChild(modalRepeatBtnEl);

    footer.appendChild(modalAhoraEl);
    footer.appendChild(controles);

    card.appendChild(modalCerrarBtnEl);
    card.appendChild(header);
    card.appendChild(modalListaEl);
    card.appendChild(footer);
    overlay.appendChild(card);

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) {
        reproducirSonidoClick();
        cerrarCola();
      }
    });

    document.body.appendChild(overlay);
  }

  function abrirCola() {
    asegurarModalCreado();
    if (!modalAbierto) {
      elementoFocoPrevio = document.activeElement || null;
    }
    playlistVistaIdx = playlistActivaIdx;
    modalAbierto = true;
    actualizarTodaUI();
    if (modalCerrarBtnEl && typeof modalCerrarBtnEl.focus === "function") {
      modalCerrarBtnEl.focus();
    }
  }

  function cerrarCola() {
    if (!modalAbierto) return;
    modalAbierto = false;
    actualizarTodaUI();
    if (elementoFocoPrevio && document.contains(elementoFocoPrevio) && typeof elementoFocoPrevio.focus === "function") {
      elementoFocoPrevio.focus();
    }
    elementoFocoPrevio = null;
  }

  function alternarCola() {
    reproducirSonidoClick();
    if (modalAbierto) cerrarCola();
    else abrirCola();
  }

  // Cerrar el popup con Escape
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modalAbierto) {
        e.preventDefault();
        e.stopPropagation();
        cerrarCola();
      }
    }, true);
  }

  function montarWidget(contenedor) {
    if (!contenedor) return null;
    if (radioWidgetEl && contenedor.contains(radioWidgetEl)) return radioWidgetEl;

    var widget = document.createElement("div");
    widget.className = "radio-widget";
    widget.setAttribute("role", "region");
    widget.setAttribute("aria-label", "Radio integrada");
    radioWidgetEl = widget;

    // 1. Display con indicador de ecualizador y nombre de pista (abre popup al tocar)
    var display = document.createElement("div");
    display.className = "radio-display";
    display.setAttribute("role", "button");
    display.setAttribute("tabindex", "0");
    display.setAttribute("aria-haspopup", "dialog");
    display.setAttribute("aria-expanded", "false");
    display.addEventListener("click", alternarCola);
    display.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        alternarCola();
      }
    });
    radioDisplayEl = display;

    var eq = crearEcualizador("");

    var meta = document.createElement("div");
    meta.className = "radio-meta";
    meta.innerHTML = '<span class="radio-tag">RADIO</span><span class="radio-title">...</span>';
    radioTrackEl = meta.querySelector(".radio-title");

    display.appendChild(eq);
    display.appendChild(meta);

    // 2. Botonera: Anterior, Play/Pause, Siguiente y Cola/Playlists
    var acciones = document.createElement("div");
    acciones.className = "radio-actions";

    radioPrevBtnEl = document.createElement("button");
    radioPrevBtnEl.type = "button";
    radioPrevBtnEl.className = "radio-btn radio-btn-step radio-prev";
    radioPrevBtnEl.setAttribute("aria-label", "Canción anterior");
    radioPrevBtnEl.title = "Canción anterior";
    radioPrevBtnEl.addEventListener("click", anteriorPista);

    radioPlayBtnEl = document.createElement("button");
    radioPlayBtnEl.type = "button";
    radioPlayBtnEl.className = "radio-btn radio-btn-play";
    radioPlayBtnEl.setAttribute("aria-label", "Reproducir música");
    radioPlayBtnEl.title = "Reproducir radio (Pulsa R)";
    radioPlayBtnEl.addEventListener("click", function () {
      reproducirSonidoClick();
      alternarRadio(false);
    });

    radioNextBtnEl = document.createElement("button");
    radioNextBtnEl.type = "button";
    radioNextBtnEl.className = "radio-btn radio-btn-step radio-next";
    radioNextBtnEl.setAttribute("aria-label", "Canción siguiente");
    radioNextBtnEl.title = "Canción siguiente";
    radioNextBtnEl.addEventListener("click", siguientePista);

    radioColaBtnEl = document.createElement("button");
    radioColaBtnEl.type = "button";
    radioColaBtnEl.className = "radio-btn radio-btn-cola";
    radioColaBtnEl.setAttribute("aria-label", "Abrir playlists y cola");
    radioColaBtnEl.setAttribute("aria-haspopup", "dialog");
    radioColaBtnEl.setAttribute("aria-expanded", "false");
    radioColaBtnEl.title = "Playlists y cola de reproducción";
    radioColaBtnEl.addEventListener("click", alternarCola);

    acciones.appendChild(radioPrevBtnEl);
    acciones.appendChild(radioPlayBtnEl);
    acciones.appendChild(radioNextBtnEl);
    acciones.appendChild(radioColaBtnEl);

    // 3. Control de volumen compacto
    var volBox = document.createElement("div");
    volBox.className = "radio-volume";

    radioVolBtnEl = document.createElement("button");
    radioVolBtnEl.type = "button";
    radioVolBtnEl.className = "radio-vol-btn";
    radioVolBtnEl.setAttribute("aria-label", "Silenciar o activar radio");
    radioVolBtnEl.addEventListener("click", alternarMuteRadio);

    radioSliderEl = document.createElement("input");
    radioSliderEl.type = "range";
    radioSliderEl.className = "radio-slider";
    radioSliderEl.min = "0";
    radioSliderEl.max = "1";
    radioSliderEl.step = "0.05";
    radioSliderEl.value = String(radioVolumen);
    radioSliderEl.setAttribute("aria-label", "Volumen de la radio");
    radioSliderEl.addEventListener("input", function () {
      fijarVolumenRadio(parseFloat(this.value));
    });

    volBox.appendChild(radioVolBtnEl);
    volBox.appendChild(radioSliderEl);

    widget.appendChild(display);
    widget.appendChild(acciones);
    widget.appendChild(volBox);

    contenedor.innerHTML = "";
    contenedor.appendChild(widget);

    actualizarTodaUI();
    actualizarUIRadioVolumen();

    return widget;
  }

  // Auto-anclaje si el host ya existe en el DOM
  function autoMontarSiExisteHost() {
    var host = document.getElementById("radio-host");
    if (host && (!radioWidgetEl || !host.contains(radioWidgetEl))) {
      montarWidget(host);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMontarSiExisteHost);
  } else {
    autoMontarSiExisteHost();
  }

  // Exportar API Global
  window.DUtilsRadio = {
    _inicializado: true,
    montar: montarWidget,
    reproducir: function () {
      if (!obtenerPistasActivas().length) return;
      var audio = obtenerAudioRadio();
      if (audio) {
        if (!audio.src) cargarPistaEnCola(posicionCola, false);
        var promesa = audio.play();
        if (promesa !== undefined) {
          promesa.then(function () {
            radioSonando = true;
            actualizarTodaUI();
          }).catch(function () {});
        }
      }
    },
    pausar: function () {
      if (audioRadio) {
        audioRadio.pause();
        radioSonando = false;
        actualizarTodaUI();
      }
    },
    alternar: function () { alternarRadio(false); },
    siguiente: siguientePista,
    anterior: anteriorPista,
    abrirCola: abrirCola,
    cerrarCola: cerrarCola,
    alternarCola: alternarCola,
    alternarAleatorio: alternarAleatorio,
    alternarRepetir: alternarRepetir,
    seleccionarPlaylist: function (idOIndice, autoPlay) {
      var idx = typeof idOIndice === "number" ? idOIndice : -1;
      if (typeof idOIndice === "string") {
        for (var i = 0; i < PLAYLISTS.length; i++) {
          if (PLAYLISTS[i].id === idOIndice) { idx = i; break; }
        }
      }
      if (idx < 0 || idx >= PLAYLISTS.length) return false;
      playlistVistaIdx = idx;
      if (!PLAYLISTS[idx].tracks.length) {
        playlistActivaIdx = idx;
        ordenCola = [];
        posicionCola = 0;
        cargarPistaEnCola(0, false);
        return true;
      }
      return activarPlaylistYReproducir(idx, 0, !!autoPlay);
    },
    fijarVolumen: fijarVolumenRadio,
    obtenerVolumen: function () { return radioVolumen; },
    estaSonando: function () { return radioSonando; },
    estaAleatorio: function () { return aleatorioActivo; },
    estaRepetir: function () { return repetirCancion; },
    pistaActual: obtenerPistaActual,
    playlist: obtenerPistasActivas,
    playlists: function () { return PLAYLISTS; },
    playlistActiva: obtenerPlaylistActiva,
    actualizarIconos: function () {
      actualizarTodaUI();
      actualizarUIRadioVolumen();
    }
  };
})();
