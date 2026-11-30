const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'pages', 'recortar-video', 'assets');
const nodeModulesDir = path.join(rootDir, 'node_modules');
const conservarNodeModules = process.argv.includes('--conservar-node-modules');

console.log('--- Preparando activos locales de FFmpeg.wasm (Recortar vídeo) ---');

if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

function copyIfExists(src, dest) {
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    const bytes = fs.statSync(dest).size;
    const textoTam = bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;
    console.log(`[OK] Copiado: ${path.relative(rootDir, dest)} (${textoTam})`);
  } else {
    console.error(`[ERROR] Archivo origen no encontrado: ${src}`);
    process.exit(1);
  }
}

// 1. Wrapper UMD y chunk del Web Worker de @ffmpeg/ffmpeg
const ffmpegUmd = path.join(nodeModulesDir, '@ffmpeg', 'ffmpeg', 'dist', 'umd');
copyIfExists(path.join(ffmpegUmd, 'ffmpeg.js'), path.join(assetsDir, 'ffmpeg.js'));
copyIfExists(path.join(ffmpegUmd, '814.ffmpeg.js'), path.join(assetsDir, '814.ffmpeg.js'));

// 2. Núcleo monohilo UMD + WebAssembly de @ffmpeg/core (no requiere SharedArrayBuffer)
const coreUmd = path.join(nodeModulesDir, '@ffmpeg', 'core', 'dist', 'umd');
copyIfExists(path.join(coreUmd, 'ffmpeg-core.js'), path.join(assetsDir, 'ffmpeg-core.js'));
copyIfExists(path.join(coreUmd, 'ffmpeg-core.wasm'), path.join(assetsDir, 'ffmpeg-core.wasm'));

// 3. Limpieza de node_modules temporal para no empaquetarlo en el despliegue de Pages
if (!conservarNodeModules) {
  console.log('Limpiando node_modules temporal...');
  try {
    fs.rmSync(nodeModulesDir, { recursive: true, force: true });
    console.log('[OK] node_modules eliminado correctamente.');
  } catch (e) {
    console.warn('Aviso al limpiar node_modules:', e.message);
  }
}

console.log('--- Activos de FFmpeg.wasm preparados y listos para publicar ---');
