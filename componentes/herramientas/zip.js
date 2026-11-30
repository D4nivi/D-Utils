/* =========================================================
   D-Utils · Empaquetador ZIP sin compresión (STORE)
   window.DUtilsZip: { crc32, crearZip }
   ========================================================= */
(function (global) {
  "use strict";
  if (global.DUtilsZip && global.DUtilsZip._inicializado) return;

  var TABLA_CRC = (function () {
    var tabla = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tabla[n] = c >>> 0;
    }
    return tabla;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  /**
   * Genera un Blob ZIP válido con los archivos dados.
   * @param {Array<{ nombre: string, blob?: Blob, datos?: Uint8Array }>} archivos
   * @returns {Promise<Blob>}
   */
  async function crearZip(archivos) {
    var lista = archivos || [];
    var enc = new TextEncoder();
    var partes = [];
    var central = [];
    var offset = 0;
    var ahora = new Date();
    var hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
    var fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();

    for (var i = 0; i < lista.length; i++) {
      var a = lista[i];
      var nombre = enc.encode(a.nombre);
      var datos = a.blob ? new Uint8Array(await a.blob.arrayBuffer()) : (a.datos || new Uint8Array(0));
      var crc = crc32(datos);

      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint16(10, hora, true);
      lh.setUint16(12, fecha, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, datos.length, true);
      lh.setUint32(22, datos.length, true);
      lh.setUint16(26, nombre.length, true);
      lh.setUint16(28, 0, true);
      partes.push(lh.buffer, nombre, datos);

      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, hora, true);
      ch.setUint16(14, fecha, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, datos.length, true);
      ch.setUint32(24, datos.length, true);
      ch.setUint16(28, nombre.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, nombre);

      offset += 30 + nombre.length + datos.length;
    }

    var tamCentral = central.reduce(function (s, p) {
      return s + (p.byteLength !== undefined ? p.byteLength : p.length);
    }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);
    fin.setUint16(8, lista.length, true);
    fin.setUint16(10, lista.length, true);
    fin.setUint32(12, tamCentral, true);
    fin.setUint32(16, offset, true);

    return new Blob(partes.concat(central, [fin.buffer]), { type: "application/zip" });
  }

  global.DUtilsZip = {
    _inicializado: true,
    crc32: crc32,
    crearZip: crearZip
  };
})(window);
