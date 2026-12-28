# AGENTS.md

D-Utils es un sitio estático alojado en GitHub Pages con herramientas que se ejecutan exclusivamente en el navegador, sin CDNs ni peticiones externas.
No cuenta con gestores de paquetes, pasos de compilación, empaquetadores, linters ni suites de pruebas automatizadas.

## Verificación de cambios

- No hay comandos que ejecutar: abre `index.html` en un navegador web y comprueba la funcionalidad directamente.
- Mantén todo funcionando como archivos estáticos puros; no existe configuración para servidores locales de desarrollo.

## Estructura y arquitectura

- `index.html`: lanzador principal con buscador, filtros, paginación en vistas de 6 burbujas y cambio dinámico de personaje por vista (`PERSONAJES_POR_VISTA` vía `dutils:vista-cambiada`).
- `assets/css/`: hojas globales de cimientos:
  - `base.css`: reset, fuentes locales (`Rubik` y `Spongeboy Me Bob`, excluyendo `U+0049` en esta última para evitar el punto en la `I`), maquetación base y orquestador `@import` de los submódulos CSS comunes.
  - `temas.css`: variables CSS globales del tema **Bob Esponja** en variantes Día (`:root`, 7:00–18:59) y Noche (`:root[data-bob-momento="noche"]`, 19:00–6:59), incluidas `--damero-bg` y `--damero-celda`.
  - `ui.css`: primitivas y controles UI comunes (`.btn`, `.btn-primario`, `.btn-peligro`, `.btn.activo` en `bob-esponja.css`, `.hud-badge`, `.pulse-dot`, `.select-ui`, `.switch-contenedor`, `.panel-controles`, `.variable-card`, `.selector-segmentado`, `.selector-ancho`, `.btn-segmento`, `.metrica-tile`, `.aviso`, `.spinner`, `.spinner-lg`, `.estado-vacio`, `.hud-toast`, `.card-accent-top`, `.patron-ajedrez`).
  - `portada.css`: cabecera compacta, escenario a altura de pantalla y constelación de 6 burbujas.
- `assets/base.js`: se carga en el `<head>` **sin** `defer` para aplicar `data-bob-momento` (`dia`/`noche`) antes del primer pintado (evita FOUC), inyectar los slots de la barra superior (`#tema-host`, audio y radio) y gestionar atajos globales (`/`, `Esc`, `M`, `R`). Centraliza volúmenes en `VOLUMEN_AUDIO`, expone `DUtils.audio.reproducirArchivo(...)` y respeta `data-sonido-propio="true"`.
- `assets/`: recursos locales compartidos (`fonts/`, `img/` con `previews-burbujas/<id>.webp`, `audio/`, `ffmpeg/` y `personajes/<personaje>/{img,audio}/`).
- `componentes/`: módulos JS reutilizables por categoría, cada uno con su propia subcarpeta `css/`:
  - `nucleo/`: infraestructura transversal (`utilidades.js`, `temas.js`, `iconos.js`, `fondo.js`, `router.js`, `radio.js`, `footer.js` y sus hojas en `nucleo/css/`, incluida `bob-esponja.css`).
  - `portada/`: módulos exclusivos del lanzador (`personaje.js`, `catalogo.js`, `buscador.js`).
  - `ui/`: controles reutilizables en herramientas (`bloque-texto.js`, `combo-numerico.js`, `dropzone.js`, `input-numero.js`, `rango.js`, `toast.js` y estilos compartidos como `modal.css`, `checkbox.css`, `progreso.css`, `selector.css`, `scrollbar.css`).
  - `herramientas/`: utilidades compartidas entre familias de herramientas (`zip.js` como empaquetador ZIP nativo, `conversor-registro.js`, `motor-ffmpeg.js`, `css/conversor.css` para conversores de medios y `css/editor-multimedia.css` con prefijo `.em-*` para editores multimedia en 2 columnas).
- `pages/<carpeta>/`: cada herramienta es una unidad autocontenida con `index.html` (carga `../../assets/css/base.css` y `../../assets/base.js`), `<herramienta>.css` y `<herramienta>.js`.

## Convenciones

- **Idioma**: textos de interfaz, comentarios, identificadores y mensajes de commit siempre en **español**.
- **Commits de Git**: NUNCA crear un `git commit` automáticamente ni por iniciativa propia; solo hacerlo cuando el usuario lo pida explícitamente.
- **Sin dependencias externas**: todo el procesamiento ocurre en el cliente con recursos locales (fuentes en `assets/fonts/`, `ffmpeg.wasm` en `assets/ffmpeg/`, ZIP nativo en `componentes/herramientas/zip.js` sin sustituirlo por JSZip).
- **Modularidad**: no añadas componentes completos en `assets/base.js`. Extrae los componentes reutilizables a `componentes/<categoria>/` y la lógica/estilos propios de una herramienta a `pages/<carpeta>/`.
- **Centralización de iconos**: todos los iconos y SVGs deben registrarse en `componentes/nucleo/iconos.js` (`window.DUtilsIconos`). Nunca insertes SVGs en línea en otros scripts.
- **Arquitectura CSS y antiduplicación**:
  - **Auditoría previa obligatoria**: antes de crear o ampliar `pages/<carpeta>/<herramienta>.css`, revisa las hojas compartidas relevantes (`assets/css/ui.css`, `componentes/ui/css/`, `componentes/herramientas/css/conversor.css`, `componentes/herramientas/css/editor-multimedia.css` y `componentes/nucleo/css/bob-esponja.css`) y 1–2 utilidades de la misma familia para reutilizar clases existentes en lugar de copiar reglas con otro prefijo.
  - **Regla de 3**: nunca copies bloques CSS de otra utilidad cambiando el prefijo. Si un mismo bloque o patrón CSS ya existe en 2 utilidades y se necesita en una 3.ª (o aparece repetido en 3 o más `pages/*/*.css`), extráelo antes a una hoja compartida (`assets/css/ui.css`, `componentes/ui/css/` o `componentes/herramientas/css/<familia>.css`) y reutilízalo; mantener duplicación en ≥ 3 utilidades requiere justificación explícita al usuario.
  - Usa siempre las variables de `temas.css` (`--bg`, `--fg`, `--muted`, `--accent`, `--card`, `--line`, `--error`, `--accent-glow`, `--damero-bg`, `--damero-celda`, etc.); no codifiques colores fijos a mano.
  - Reutiliza primero las clases existentes en `assets/css/ui.css` y `componentes/<categoria>/css/` antes de crear estilos nuevos; no sobreescribas `.btn`, `.search-wrapper`, `nav a` ni dupliques gradientes `::before`.
  - Los estilos compartidos van en `componentes/<categoria>/css/<nombre>.css` (registrados con `@import` en `assets/css/base.css` si aplican globalmente); los de una herramienta van en `pages/<carpeta>/<herramienta>.css`. NUNCA uses bloques `<style>` incrustados en `index.html`.
  - **Botones decorativos/transparentes**: `base.css` y `bob-esponja.css` estilizan `:where(button)`; excluye cualquier botón decorativo en el `:not(...)` de `bob-esponja.css` y anula `border`, `background` y `box-shadow` en `:hover`.
  - **Radios de borde**: usa `--radio-borde` (`16px`) para botones, chips y controles pequeños, y `--radio-card` (`18px`) para cajas, paneles, visores o contenedores.
  - **Sin `text-transform: uppercase`**: no lo uses salvo petición explícita del usuario.
- **Sin chips de formatos soportados**: no añadas bloques informativos tipo `<div class="formatos-soportados">` con `.hud-badge.hud-badge-tag` en conversores o nuevas utilidades.
- **Alta de nuevas herramientas**: crea `pages/<nombre>/index.html`, añade su miniatura en `assets/img/previews-burbujas/` registrada en `componentes/nucleo/iconos.js` y regístrala en `DUtilsCatalogo` (`componentes/portada/catalogo.js`) con título, descripción, categoría, estado, etiquetas y `keywords`. Las herramientas terminadas usan siempre el estado **"Disponible"** (`data-estado="disponibles"`, nunca "Lista").
- **Tipografía de Símbolos**: en `pages/simbolos/`, `.sym-btn` y `.hud-toast .toast-char` usan `--fuente-legible` (`Rubik`) para garantizar el renderizado de todos los glifos Unicode.

## Despliegue

- `.github/workflows/static.yml` publica el repositorio completo (`path: '.'`) en GitHub Pages en cada push a `main`.
- Todo lo que entra en un commit es público; guarda notas y archivos privados en `.personal/` (incluida en `.gitignore`).
- Las páginas nuevas deben conservar `<meta name="robots" content="noindex">`.
