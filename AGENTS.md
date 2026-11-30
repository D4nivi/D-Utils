# AGENTS.md

D-Utils es un sitio estático alojado en GitHub Pages con herramientas que se ejecutan exclusivamente en el navegador, sin dependencias externas.
No cuenta con gestores de paquetes, pasos de compilación, empaquetadores, linters ni suites de pruebas automatizadas.

## Verificación de cambios

- No hay comandos que ejecutar. Abre `index.html` en un navegador web y prueba la funcionalidad de la página.
- `pages/recortar/` requiere archivos reales JPG/PNG para su verificación; también admite arrastrar y soltar y URLs remotas (siempre que CORS lo permita).
- Mantén todo funcionando como archivos estáticos puros; no existe configuración para servidores locales de desarrollo.

## Estructura y arquitectura

- `index.html` raíz es el lanzador con buscador, filtros, paginación en vistas de 6 burbujas y cambio dinámico de personaje por vista (`PERSONAJES_POR_VISTA` vía `dutils:vista-cambiada`).
- `pages/` contiene todas las herramientas modulares y subaplicaciones (cada una en su propia carpeta autocontenida).
- `assets/css/` contiene las hojas de estilo de cimientos y variables globales:
  - `base.css`: reset de estilos, fuentes `@font-face`, etiquetas HTML base, maquetación estructural y orquestador de submódulos mediante `@import`. Carga Rubik y `Spongeboy Me Bob` (`spongeboy-me-bob.ttf`) vía `url("../fonts/...")`. Excluye `U+0049` (`I` mayúscula) en `Spongeboy Me Bob` mediante `unicode-range` para que `I` use `Rubik` sin punto superior.
  - `temas.css`: variables CSS globales del tema único **Bob Esponja** en variantes Día (`:root`, 7:00–18:59) y Noche (`:root[data-bob-momento="noche"]`, 19:00–6:59).
  - `ui.css`: primitivas y controles UI comunes (botones, badges, interruptores, selects, paneles de control).
  - `portada.css`: cabecera compacta, escenario a altura de pantalla sin scroll vertical en escritorio, constelación de 6 burbujas en arco con onda sinusoidal, vista de detalle al hover, explosión al clic, transición en oleada al cambiar de vista y adorno interactivo.
- `assets/img/` contiene las imágenes globales compartidas en todo el sitio (`conch-street-day.webp`, `conch-street-night.webp`, `burbujas.gif`) y la subcarpeta `assets/img/previews-burbujas/` con las miniaturas de cada utilidad identificadas por su nombre (`<id>.jpg` o `<id>.png`).
- `assets/audio/` contiene las playlists de radio bajo `assets/audio/musica/` (`canciones-castellano/`, `musica-ambiental/`, `bikini-horrors/freakyMenu.mp3`) y la subcarpeta `assets/audio/burbujas/` con los efectos globales de las burbujas (`burbujas-1..7.mp3`, `pop-burbuja.mp3`, `burbujas-transicion.mp3`).
- `assets/personajes/<personaje>/` aloja los recursos específicos de cada personaje de la portada (por ejemplo `bob-esponja` y `patricio`):
  - `img/`: sprites del personaje (incluidas variantes Día/Noche si aplican), capas de iris, el objeto interactivo superior (ej. `corazon.png`, `cangreburguer.png`) y sus variantes secretas si las hubiera (`cangreburguer-secreta-1..4.png`).
  - `audio/`: efectos de sonido propios del personaje y su objeto interactivo (ej. `corazon-1..3.mp3`, `corazon-secreto.mp3`, `cangreburguer-1..3.mp3`, `cangreburguer-secreto-1..3.mp3`).
- `assets/base.js` se carga en el `<head>` **sin** atributo `defer`: establece `data-bob-momento` (`dia` o `noche`) antes del primer renderizado para evitar parpadeos visuales (FOUC), inyecta el esqueleto y los slots de la barra superior (control Día/Noche `#tema-host`, efectos de audio con Web Audio API, host de radio) y gestiona los atajos de teclado globales (`/`, `Esc`, `M`, `R`). Centraliza volúmenes en `VOLUMEN_AUDIO` (`escalaGlobal` + efectos MP3 en `assets/audio/burbujas/`), expone `DUtils.audio.reproducirArchivo(...)` para archivos bajo `assets/` y respeta `data-sonido-propio="true"` para no duplicar sonidos sintéticos en elementos con audio propio.
  NO añadas componentes completos aquí; extrae los componentes compartidos a `componentes/<categoria>/` y los específicos de herramientas a `pages/<carpeta>/`.
- `componentes/` aloja módulos JavaScript reutilizables organizados por categoría, cada uno con su propia subcarpeta `css/`:
  - `nucleo/` (`nucleo/css/`): infraestructura transversal del sitio:
    - `utilidades.js`: funciones compartidas (`DUtilsUtil`: almacenamiento local, formatos, portapapeles, descargas Blob, escape HTML y audio).
    - `css/bob-esponja.css`: piel visual completa (fondos de Conch Street en `assets/img/`, botones estampados de piña/arena/cielo/esponja y tipografía).
    - `temas.js`: conmutador `Auto / Día / Noche` de Conch Street (`window.DUtilsTemas`).
    - `iconos.js`: diccionario de iconos SVG de UI e imágenes estáticas de previsualización (`window.DUtilsIconos`). Todos los SVGs pertenecen a este archivo; nunca insertes SVGs directamente en otros scripts.
    - `fondo.js`: motor de burbujas ascendentes en `<canvas>` transparente y transición de entrada con `burbujas.gif` (`window.DUtilsFondo`).
    - `router.js` / `css/shell.css`: enrutador SPA híbrido por hash (`#/`, `#/<id>`), gestión de `#vista-portada` y `#vista-herramienta` (`#shell-iframe` transparente en `100dvh`), transparencia en modo embebido (`:root[data-dutils-embebido="1"]`) y puente `postMessage` (`dutils-spa`, `window.DUtilsRouter`).
    - `radio.js` / `css/radio.css`: reproductor de radio integrado (`window.DUtilsRadio`).
    - `footer.js` / `css/footer.css`: pie de página y atajos interactivos (`window.DUtilsFooter`).
    - `css/topbar.css`: estilos de la barra superior inyectada por `assets/base.js`.
  - `portada/` (`portada/css/`): módulos exclusivos del lanzador principal:
    - `personaje.js` / `css/personaje.css`: personaje central con seguimiento ocular por coordenadas, carga de recursos desde `assets/personajes/<personaje>/` (`img/` y `audio/`), variantes Día/Noche sincronizadas vía `dutils:bob-momento-cambiado`, ojos ovalados (`tamanoIrisAlto`, `radioEsclera`), sesgo y límites por ojo, escala visual, mirada al adorno tras inactividad, calibración (`?debugOjos=1`) y adorno interactivo configurable.
    - `catalogo.js`: array central de herramientas y renderizador de tarjetas (`window.DUtilsCatalogo`).
    - `buscador.js` / `css/buscador.css`: buscador con normalización insensible a acentos, chips de filtro, estado vacío, paginación en vistas de 6 burbujas e interacciones de la constelación.
  - `ui/` (`ui/css/`): controles e interfaz reutilizables en herramientas:
    - `css/modal.css`: ventanas modales y popups (`.modal-overlay`, `.modal-card`).
    - `toast.js` / `css/toast.css`: notificaciones flotantes comunes (`window.DUtilsToast`).
    - `dropzone.js` / `css/dropzone.css`: panel común de arrastre y subida de archivos parametrizable (`window.DUtilsDropzone`).
    - `bloque-texto.js` / `css/bloque-texto.css`: editor y visor de texto reutilizable con barra de acciones (`window.DUtilsBloqueTexto`).
  - `herramientas/` (`herramientas/css/`): utilidades y hojas compartidas entre familias de herramientas (`zip.js`, `conversor-registro.js`, `css/conversor.css`).
- Cada herramienta es una unidad autocontenida en `pages/<carpeta>/`:
  - Vista principal: `pages/<carpeta>/index.html`. Carga `../../assets/css/base.css` y `../../assets/base.js`.
  - Estilos específicos de la herramienta: se extraen en `pages/<carpeta>/<herramienta>.css` (ej. `pages/contador-palabras/contador.css`) en lugar de incrustar bloques `<style>` en `index.html`.
  - Módulos específicos de la herramienta: se extraen en `pages/<carpeta>/<herramienta>.js` (ej. `pages/contador-palabras/contador.js`) en lugar de sobrecargar `componentes/` (reservado para utilidades transversales).
- Las herramientas completadas utilizan la etiqueta de estado **"Disponible"** (`data-estado="disponibles"`). Las pendientes enlazan al marcador de posición de su carpeta o a `en-construccion.html`.

## Convenciones

- Textos de interfaz, comentarios en el código, identificadores y mensajes de commit deben redactarse en **español**. Mantén cualquier código nuevo consistente con esta norma.
- **Commits de Git**: NUNCA hacer un commit (`git commit`) de forma automática ni por iniciativa propia; solo crear commits cuando el usuario lo solicite explícitamente en su mensaje.
- Aplica estilos mediante variables CSS definidas en `base.css` / `temas.css` (`--bg`, `--fg`, `--muted`, `--accent`, `--card`, `--line`, `--error`, `--accent-glow`, etc.). No uses colores fijos codificados a mano.
- **Guía de Arquitectura CSS y Antiduplicación**:
  - **Dónde buscar antes de escribir CSS (para evitar duplicación)**:
    1. `assets/css/base.css` (orquestador `@import`): reset, fuentes `@font-face`, layout estructural de `main`, `nav a`, títulos y estilos HTML base.
    2. `assets/css/temas.css`: variables del tema único Bob Esponja (`--bg`, `--fg`, `--accent`, etc.) en Día y Noche.
    3. `assets/css/ui.css`: primitivas y controles comunes: botones (`.btn`, `.btn-primario`, `.btn-peligro`), badges (`.hud-badge`, `.pulse-dot`), selects (`.select-ui`), interruptores (`.switch-contenedor`), paneles (`.panel-controles`, `.variable-card`), conmutadores segmentados (`.selector-segmentado`, `.btn-segmento`), métricas (`.metrica-tile`), banners de aviso (`.aviso`), estados vacíos (`.estado-vacio`), toasts (`.hud-toast`) y borde superior decorativo (`.card-accent-top::before`).
    4. `componentes/<categoria>/css/` (`nucleo/css/`, `portada/css/`, `ui/css/`, `herramientas/css/`): estilos modulares compartidos.
  - **Ubicación de hojas de estilo**:
    - Estilos de componentes compartidos: van OBLIGATORIAMENTE en `componentes/<categoria>/css/<nombre>.css`, nunca mezclados con los `.js` ni acumulados en `base.css`.
    - Estilos de herramientas individuales: van en `pages/<herramienta>/<herramienta>.css`. NUNCA usar etiquetas `<style>` incrustadas en `index.html`.
  - **Prohibición de re-declaración**: Antes de crear un botón, buscador, diálogo modal, conmutador de pestañas o tarjeta KPI, reutilizar las clases de `ui.css` o `componentes/<categoria>/css/`. No sobreescribir `.btn`, `.search-wrapper`, `nav a` ni duplicar gradientes `::before`.
  - **Botones decorativos o transparentes**: `base.css` y `bob-esponja.css` aplican estilo piña y halo `--accent-glow` a `:where(button)` genéricos; cualquier botón decorativo (como `.escenario-adorno`) debe excluirse en la regla `:not(...)` de `bob-esponja.css` y anular `border`, `background` y `box-shadow` en `:hover`.
  - **Orquestación en `base.css`**: Los nuevos submódulos CSS comunes que apliquen a toda la aplicación deben registrarse mediante `@import` en `assets/css/base.css`.
  - **Radios de borde (`--radio-borde` vs `--radio-card`)**: `--radio-borde` (`16px`) está pensado para botones, chips y controles pequeños; usa siempre `--radio-card` (`18px`) para cajas, paneles, visores o contenedores rectangulares.
  - **Sin `text-transform: uppercase`**: No uses `text-transform: uppercase;` en ningún estilo CSS salvo que el usuario lo pida explícitamente.
- **Sin chips informativos de formatos soportados**: En páginas de conversores o nuevas utilidades, no añadas bloques de chips informativos como `<div class="formatos-soportados" aria-label="Formatos soportados">` con `.hud-badge.hud-badge-tag`.
- Las herramientas terminadas siempre llevan la etiqueta **"Disponible"** (nunca "Lista").
- Sin CDNs, peticiones externas ni librerías de terceros: las fuentes se alojan localmente y todo el procesamiento ocurre en el cliente. El empaquetado ZIP se implementa de forma nativa en `componentes/herramientas/zip.js` (`DUtilsZip`), no lo sustituyas por JSZip.
- **Modularidad de componentes**: Los nuevos componentes NO deben implementarse íntegramente dentro de `assets/base.js`. `base.js` solo gestiona los enlaces base compartidos, slots, ciclo Día/Noche y atajos globales. Extrae los componentes reutilizables a `componentes/<categoria>/` (ej. `componentes/ui/<nombre>.js`), mientras que la lógica y estilos dedicados a una sola herramienta deben residir en su carpeta correspondiente (ej. `pages/<herramienta>/<herramienta>.js` y `pages/<herramienta>/<herramienta>.css`). En caso de duda, consulta al usuario antes de proceder.
- **Centralización de iconos**: TODOS los iconos y SVGs deben registrarse en `componentes/nucleo/iconos.js` bajo `window.DUtilsIconos`. Nunca insertes SVGs en línea en `base.js` ni en otros componentes. En caso de duda, consulta al usuario antes de proceder.
- Para añadir una herramienta: crea `pages/<nombre>/index.html`, añade su imagen de previsualización en `assets/img/previews-burbujas/` registrada en `componentes/nucleo/iconos.js` e incorpora una entrada en `DUtilsCatalogo` dentro de `componentes/portada/catalogo.js` (con título, descripción, categoría, estado, etiquetas y palabras clave de búsqueda `keywords`).
- **Tipografía de Símbolos**: En `pages/simbolos/`, `.sym-btn` y `.hud-toast .toast-char` usan `--fuente-legible` (`Rubik`) en lugar de `Spongeboy Me Bob` para garantizar el renderizado de todos los glifos Unicode.
- En `pages/recortar/recortar.js`, las imágenes se reducen (~1 MP, lado máximo 1200 px) **antes** de aplicar el margen, de modo que `margen` representa exactamente píxeles finales. Las constantes se ubican al inicio del módulo. El script de Python mencionado en comentarios no forma parte de este repositorio.

## Hoja de ruta activa

- El resumen del plan en varias fases para la conversión completa al estilo **Bob Esponja** (limpieza de temas obsoletos/cyberpunk y nueva portada interactiva de burbujas alrededor de un personaje central) se encuentra en `.personal/PLAN_BOB_ESPONJA.md`. Consúltalo al retomar sesiones posteriores.

## Despliegue

- `.github/workflows/static.yml` sube el repositorio completo (`path: '.'`) y lo despliega en GitHub Pages en cada push a la rama `main`. Las demás ramas no se despliegan; fusiona con `main` para publicar.
- Todo lo que se sube en un commit se vuelve público. La carpeta `.personal/` está expresamente en `.gitignore`; guarda notas y tareas privadas allí.
- Las páginas nuevas deben conservar `<meta name="robots" content="noindex">` para mantener el sitio fuera de los motores de búsqueda.
