export interface ImportedImageAsset {
  name: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  displayWidth: number;
  displayHeight: number;
  isGif: boolean;
  isTiff: boolean;
  pageCount?: number;
}

const TIFF_EXT_RE = /\.(tif|tiff)$/i;
const RASTER_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|tif|tiff)$/i;
const SPECTRUM_EXT_RE = /\.(jdx|dx|jcamp|csv|tsv|txt|asc|xy|dpt)$/i;

export function isTiffFile(file: File): boolean {
  return (
    TIFF_EXT_RE.test(file.name) ||
    file.type === 'image/tiff' ||
    file.type === 'image/x-tiff'
  );
}

export function isSvgFile(file: File): boolean {
  return (
    file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml'
  );
}

export function isRasterImageFile(file: File): boolean {
  if (isSvgFile(file)) return false;
  return (
    isTiffFile(file) ||
    RASTER_EXT_RE.test(file.name) ||
    (file.type.startsWith('image/') && file.type !== 'image/svg+xml')
  );
}

export function isSpectrumFile(file: File): boolean {
  return SPECTRUM_EXT_RE.test(file.name);
}

function prettifyFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imagen';
}

function computeDisplaySize(
  naturalW: number,
  naturalH: number,
  maxDim = 320
): { displayWidth: number; displayHeight: number } {
  const safeW = Math.max(1, naturalW || 180);
  const safeH = Math.max(1, naturalH || 140);
  const scale = Math.min(1, maxDim / Math.max(safeW, safeH));
  const minScale = Math.max(scale, Math.min(1.5, 96 / Math.max(safeW, safeH)));
  const finalScale = Math.max(safeW, safeH) < 96 ? minScale : scale;
  return {
    displayWidth: Math.max(40, Math.round(safeW * finalScale)),
    displayHeight: Math.max(32, Math.round(safeH * finalScale)),
  };
}

/**
 * Decodes a TIFF / multi-page microscopy TIFF ArrayBuffer into a crisp PNG data URL.
 * Supports 8-bit & 16-bit grayscale, RGB, RGBA, LZW, PackBits, and Deflate compression.
 */
export async function decodeTiffBufferToPngDataUrl(
  buffer: ArrayBuffer,
  pageIndex = 0
): Promise<{ dataUrl: string; width: number; height: number; pageCount: number }> {
  const { default: UTIF } = await import('utif2');
  const ifds = UTIF.decode(buffer);
  if (!ifds || ifds.length === 0) {
    throw new Error('El archivo TIFF no contiene imágenes válidas.');
  }

  const clampedIdx = Math.max(0, Math.min(ifds.length - 1, pageIndex));
  const ifd = ifds[clampedIdx];
  UTIF.decodeImage(buffer, ifd);
  const rgba = UTIF.toRGBA8(ifd);
  const width = ifd.width || (ifd.t256?.[0] ?? 0);
  const height = ifd.height || (ifd.t257?.[0] ?? 0);
  if (!width || !height || rgba.length === 0) {
    throw new Error('No se pudieron decodificar los píxeles de este TIFF.');
  }

  // Gentle auto-contrast only for very dim 16-bit scientific fluorescence TIFFs
  const bitsPerSample = ifd.t258?.[0] ?? 8;
  const pixels = new Uint8ClampedArray(rgba);
  if (bitsPerSample >= 16) {
    let maxVal = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > maxVal) maxVal = pixels[i];
      if (pixels[i + 1] > maxVal) maxVal = pixels[i + 1];
      if (pixels[i + 2] > maxVal) maxVal = pixels[i + 2];
    }
    if (maxVal > 0 && maxVal < 64) {
      const gain = 245 / maxVal;
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = Math.min(255, Math.round(pixels[i] * gain));
        pixels[i + 1] = Math.min(255, Math.round(pixels[i + 1] * gain));
        pixels[i + 2] = Math.min(255, Math.round(pixels[i + 2] * gain));
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo 2D para decodificar TIFF.');
  const imgData = new ImageData(pixels, width, height);
  ctx.putImageData(imgData, 0, 0);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    pageCount: ifds.length,
  };
}

function measureImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 200,
        height: img.naturalHeight || 160,
      });
    img.onerror = () => resolve({ width: 200, height: 160 });
    img.src = dataUrl;
  });
}

/**
 * Converts any raster image file (PNG, JPG, WebP, animated GIF, BMP, TIFF)
 * into a self-contained data URL asset ready to insert onto SVGlab's canvas.
 */
export async function importImageFileToCanvasAsset(
  file: File,
  maxDisplayDim = 320
): Promise<ImportedImageAsset> {
  const name = prettifyFileName(file.name);
  const isGif =
    file.name.toLowerCase().endsWith('.gif') || file.type === 'image/gif';

  if (isTiffFile(file)) {
    const buffer = await file.arrayBuffer();
    const decoded = await decodeTiffBufferToPngDataUrl(buffer, 0);
    const { displayWidth, displayHeight } = computeDisplaySize(
      decoded.width,
      decoded.height,
      maxDisplayDim
    );
    return {
      name,
      dataUrl: decoded.dataUrl,
      naturalWidth: decoded.width,
      naturalHeight: decoded.height,
      displayWidth,
      displayHeight,
      isGif: false,
      isTiff: true,
      pageCount: decoded.pageCount,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(file);
  });

  const dims = await measureImageDimensions(dataUrl);
  const { displayWidth, displayHeight } = computeDisplaySize(
    dims.width,
    dims.height,
    maxDisplayDim
  );

  return {
    name,
    dataUrl,
    naturalWidth: dims.width,
    naturalHeight: dims.height,
    displayWidth,
    displayHeight,
    isGif,
    isTiff: false,
  };
}
