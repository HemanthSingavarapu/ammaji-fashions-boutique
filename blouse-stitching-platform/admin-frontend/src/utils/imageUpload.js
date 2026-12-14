import api from '../services/api';

/**
 * Resolves a backend-provided asset path (such as /static/images/... or /uploads/...)
 * to a full URL using the configured backend API origin.
 */
export function resolveBackendAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const baseUrl = api.defaults.baseURL || '';
  const origin = baseUrl.replace(/\/api\/?$/, '');
  return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
}

/**
 * Reads an uploaded image file as a raw Data URL without scaling yet,
 * so the admin can crop at full resolution before compressing.
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please upload a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = (e) => resolve(e.target.result);
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to load image for processing.'));
    img.src = src;
  });
}

/**
 * Compresses an image Data URL (or CORS-enabled image URL) to JPEG.
 */
export async function compressDataUrl(sourceUrl, maxWidth = 1400, quality = 0.85) {
  const img = await loadImageElement(sourceUrl);
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceUrl;

  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Rotates an image by 0 / 90 / 180 / 270 degrees onto a Data URL.
 */
export async function rotateImageToDataUrl(sourceUrl, rotationDeg = 0, quality = 0.92) {
  const deg = ((rotationDeg % 360) + 360) % 360;
  if (deg === 0 && sourceUrl.startsWith('data:')) {
    return sourceUrl;
  }
  const img = await loadImageElement(sourceUrl);
  const swapAxes = deg === 90 || deg === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swapAxes ? img.height : img.width;
  canvas.height = swapAxes ? img.width : img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceUrl;

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Crops the selected percentage region ({ x, y, width, height } in 0..100)
 * from the source image and exports a compressed JPEG Data URL.
 */
export async function cropImageToDataUrl(
  sourceUrl,
  cropPercent,
  maxWidth = 960,
  quality = 0.86
) {
  const img = await loadImageElement(sourceUrl);
  const sx = Math.max(0, Math.round((cropPercent.x / 100) * img.width));
  const sy = Math.max(0, Math.round((cropPercent.y / 100) * img.height));
  const sw = Math.max(1, Math.min(img.width - sx, Math.round((cropPercent.width / 100) * img.width)));
  const sh = Math.max(1, Math.min(img.height - sy, Math.round((cropPercent.height / 100) * img.height)));

  const scale = sw > maxWidth ? maxWidth / sw : 1;
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  try {
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    throw new Error(
      'Cannot crop this external URL directly due to browser CORS protection. Please download the image and upload the file instead.'
    );
  }
}

/**
 * Compresses an uploaded image file to a clean JPEG data URL so it stores reliably
 * inside the backend database across restarts and ephemeral cloud deployments.
 */
export async function compressImageToDataUrl(file, maxWidth = 1400, quality = 0.85) {
  const rawDataUrl = await readFileAsDataUrl(file);
  try {
    return await compressDataUrl(rawDataUrl, maxWidth, quality);
  } catch {
    return rawDataUrl;
  }
}
