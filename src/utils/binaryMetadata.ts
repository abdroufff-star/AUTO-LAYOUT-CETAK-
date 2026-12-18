export interface PngPhysInfo {
  ppmX: number;
  ppmY: number;
  dpiX: number;
  dpiY: number;
  source: string;
}

export interface JpegDpiInfo {
  dpiX: number;
  dpiY: number;
  source: string;
}

export function parsePngPhys(arrayBuffer: ArrayBuffer): PngPhysInfo | null {
  const dv = new DataView(arrayBuffer);
  if (dv.byteLength < 8) return null;
  if (dv.getUint32(0) !== 0x89504e47 || dv.getUint32(4) !== 0x0d0a1a0a) return null;

  let offset = 8;
  while (offset + 12 <= dv.byteLength) {
    const length = dv.getUint32(offset);
    const type = String.fromCharCode(
      dv.getUint8(offset + 4),
      dv.getUint8(offset + 5),
      dv.getUint8(offset + 6),
      dv.getUint8(offset + 7)
    );
    if (type === 'pHYs' && length === 9 && offset + 17 <= dv.byteLength) {
      const ppmX = dv.getUint32(offset + 8);
      const ppmY = dv.getUint32(offset + 12);
      const unit = dv.getUint8(offset + 16);
      if (unit === 1 && ppmX > 0 && ppmY > 0) {
        return {
          ppmX,
          ppmY,
          dpiX: ppmX * 0.0254,
          dpiY: ppmY * 0.0254,
          source: `PNG pHYs (${Math.round(ppmX * 0.0254)} DPI)`,
        };
      }
    }
    if (type === 'IEND') break;
    offset += 12 + length;
  }
  return null;
}

export function parseJpegDpi(arrayBuffer: ArrayBuffer): JpegDpiInfo | null {
  const dv = new DataView(arrayBuffer);
  if (dv.byteLength < 4 || dv.getUint16(0) !== 0xffd8) return null;

  let jfifResult: JpegDpiInfo | null = null;
  let exifResult: JpegDpiInfo | null = null;
  let offset = 2;

  while (offset + 4 <= dv.byteLength) {
    if (dv.getUint8(offset) !== 0xff) break;
    const marker = dv.getUint16(offset);
    offset += 2;
    if (marker === 0xffda || marker === 0xffd9) break;
    if (offset + 2 > dv.byteLength) break;

    const segLen = dv.getUint16(offset);
    if (segLen < 2 || offset + segLen > dv.byteLength) break;

    // JFIF APP0
    if (marker === 0xffe0 && segLen >= 14) {
      const id = String.fromCharCode(
        dv.getUint8(offset + 2),
        dv.getUint8(offset + 3),
        dv.getUint8(offset + 4),
        dv.getUint8(offset + 5),
        dv.getUint8(offset + 6)
      );
      if (id === 'JFIF\0') {
        const units = dv.getUint8(offset + 9);
        const xDen = dv.getUint16(offset + 10);
        const yDen = dv.getUint16(offset + 12);
        if (units === 1 && xDen > 1 && yDen > 1) {
          jfifResult = { dpiX: xDen, dpiY: yDen, source: `JPEG JFIF (${xDen} DPI)` };
        } else if (units === 2 && xDen > 0 && yDen > 0) {
          jfifResult = {
            dpiX: xDen * 2.54,
            dpiY: yDen * 2.54,
            source: `JPEG JFIF (${Math.round(xDen * 2.54)} DPI)`,
          };
        }
      }
    }

    // EXIF APP1
    if (marker === 0xffe1 && segLen >= 16) {
      const exifId = String.fromCharCode(
        dv.getUint8(offset + 2),
        dv.getUint8(offset + 3),
        dv.getUint8(offset + 4),
        dv.getUint8(offset + 5)
      );
      if (exifId === 'Exif') {
        const tiffStart = offset + 8;
        if (tiffStart + 8 <= dv.byteLength) {
          const byteOrder = dv.getUint16(tiffStart);
          const little = byteOrder === 0x4949;
          if (little || byteOrder === 0x4d4d) {
            const ifdPos = tiffStart + dv.getUint32(tiffStart + 4, little);
            if (ifdPos + 2 <= dv.byteLength) {
              const entries = dv.getUint16(ifdPos, little);
              let xRes: number | null = null;
              let yRes: number | null = null;
              let resUnit = 2;
              for (let i = 0; i < entries; i++) {
                const ePos = ifdPos + 2 + i * 12;
                if (ePos + 12 > dv.byteLength) break;
                const tag = dv.getUint16(ePos, little);
                const type = dv.getUint16(ePos + 2, little);
                if (tag === 0x011a || tag === 0x011b) {
                  const valOff = tiffStart + dv.getUint32(ePos + 8, little);
                  if (valOff + 8 <= dv.byteLength) {
                    const num = dv.getUint32(valOff, little);
                    const den = dv.getUint32(valOff + 4, little);
                    if (den > 0) {
                      if (tag === 0x011a) xRes = num / den;
                      if (tag === 0x011b) yRes = num / den;
                    }
                  }
                } else if (tag === 0x0128) {
                  resUnit =
                    type === 3
                      ? dv.getUint16(ePos + 8, little)
                      : dv.getUint32(ePos + 8, little);
                }
              }
              if (xRes && yRes) {
                const factor = resUnit === 3 ? 2.54 : 1;
                const dx = xRes * factor;
                const dy = yRes * factor;
                if (dx > 1 && dy > 1) {
                  exifResult = {
                    dpiX: dx,
                    dpiY: dy,
                    source: `JPEG EXIF (${Math.round(dx)} DPI)`,
                  };
                }
              }
            }
          }
        }
      }
    }

    offset += segLen;
  }

  return exifResult || jfifResult;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function injectPngPhys300Dpi(pngArrayBuffer: ArrayBuffer): Uint8Array {
  const orig = new Uint8Array(pngArrayBuffer);
  const insertPos = 33; // 8-byte PNG signature + 25-byte IHDR chunk
  if (orig.length < insertPos) return orig;

  const physChunk = new Uint8Array(21);
  const dv = new DataView(physChunk.buffer);
  dv.setUint32(0, 9);
  physChunk[4] = 0x70; // p
  physChunk[5] = 0x48; // H
  physChunk[6] = 0x59; // Y
  physChunk[7] = 0x73; // s
  dv.setUint32(8, 11811); // 300 DPI = 11811 pixels/meter
  dv.setUint32(12, 11811);
  dv.setUint8(16, 1); // unit = meter
  dv.setUint32(17, crc32(physChunk.subarray(4, 17)));

  const out = new Uint8Array(orig.length + physChunk.length);
  out.set(orig.subarray(0, insertPos), 0);
  out.set(physChunk, insertPos);
  out.set(orig.subarray(insertPos), insertPos + physChunk.length);
  return out;
}
