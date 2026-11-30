const fs = require('fs');
const path = require('path');

/**
 * Estampa una versión única de cache-busting (?v=<sha>) sobre todas las
 * referencias locales a archivos .css y .js durante el build de GitHub Pages.
 */
const rootDir = path.resolve(__dirname, '..');
const rawVersion = (process.argv[2] || process.env.GITHUB_SHA || Date.now().toString(36)).trim();
const version = rawVersion.slice(0, 12).replace(/[^a-zA-Z0-9._-]/g, '') || Date.now().toString(36);

const DIRECTORIOS_IGNORADOS = new Set(['.git', 'node_modules', '.personal', '.github']);

function recopilarHtml(dir, salida) {
  const entradas = fs.readdirSync(dir, { withFileTypes: true });
  for (const entrada of entradas) {
    if (DIRECTORIOS_IGNORADOS.has(entrada.name)) continue;
    const rutaCompleta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      // No tocar assets externos empaquetados de Tesseract o FFmpeg
      if (
        rutaCompleta === path.join(rootDir, 'pages', 'ocr', 'assets') ||
        rutaCompleta === path.join(rootDir, 'pages', 'recortar-video', 'assets')
      ) continue;
      recopilarHtml(rutaCompleta, salida);
    } else if (entrada.isFile() && entrada.name.toLowerCase().endsWith('.html')) {
      salida.push(rutaCompleta);
    }
  }
}

function estamparRutaLocal(ruta) {
  if (!ruta || /^(?:https?:|data:|blob:|\/\/)/i.test(ruta)) return ruta;
  const match = ruta.match(/^([^?#]+\.(?:css|js))(?:\?v=[^#]*)?(#.*)?$/i);
  if (!match) return ruta;
  return `${match[1]}?v=${version}${match[2] || ''}`;
}

function procesarHtml(contenido) {
  return contenido.replace(
    /(<(?:link|script)\b[^>]*?\b(?:href|src)\s*=\s*)(["'])([^"']+)\2/gi,
    (completo, prefijo, comilla, url) => `${prefijo}${comilla}${estamparRutaLocal(url)}${comilla}`
  );
}

function procesarBaseCss(contenido) {
  return contenido.replace(
    /(@import\s+)(["'])([^"']+)\2/gi,
    (completo, prefijo, comilla, url) => `${prefijo}${comilla}${estamparRutaLocal(url)}${comilla}`
  );
}

const archivosHtml = [];
recopilarHtml(rootDir, archivosHtml);

let archivosModificados = 0;
for (const archivo of archivosHtml) {
  const original = fs.readFileSync(archivo, 'utf8');
  const actualizado = procesarHtml(original);
  if (actualizado !== original) {
    fs.writeFileSync(archivo, actualizado, 'utf8');
    archivosModificados++;
  }
}

const rutaBaseCss = path.join(rootDir, 'assets', 'css', 'base.css');
if (fs.existsSync(rutaBaseCss)) {
  const originalCss = fs.readFileSync(rutaBaseCss, 'utf8');
  const actualizadoCss = procesarBaseCss(originalCss);
  if (actualizadoCss !== originalCss) {
    fs.writeFileSync(rutaBaseCss, actualizadoCss, 'utf8');
    archivosModificados++;
  }
}

console.log(`[OK] Versión de despliegue ?v=${version} aplicada en ${archivosModificados} archivo(s).`);
