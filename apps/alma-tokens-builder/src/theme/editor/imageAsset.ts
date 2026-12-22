import { assetCss, type AssetKind, type ImageAsset } from '@alma-tokens/tokens/backgrounds';

export const imageTypes = 'image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml';

const MiB = 1024 * 1024;
const maxImageBytes = 16 * MiB;
const maxBatchBytes = 32 * MiB;
const maxPixels = 16_777_216;
const maxBatchPixels = 2 * maxPixels;
const maxFiles = 32;

export function checkEmbeddedImageSize(src: string) {
  const padding = src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0;
  const bytes = (src.length - src.indexOf(',') - 1) * 3 / 4 - padding;
  if (bytes > maxImageBytes) throw Error('Choose images up to 16 MiB each.');
}

export interface ImageContent {
  src: string;
  alt: string;
}

// Product JSON carries embedded images, just like the project's asset library.
export function isImageContent(value: unknown): value is ImageContent {
  if (!value || typeof value !== 'object' || !('src' in value) || typeof value.src !== 'string'
    || !('alt' in value) || typeof value.alt !== 'string') return false;
  try {
    checkEmbeddedImageSize(value.src);
    assetCss({ kind: 'images', name: '', src: value.src });
    return true;
  } catch {
    return false;
  }
}

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function checkDimensions(file: File, remainingPixels: number) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(Error('Cannot open this image.'));
      image.src = url;
    });
    const pixels = image.naturalWidth * image.naturalHeight;
    if (!pixels || pixels > maxPixels) throw Error('Choose images up to 16,777,216 pixels each.');
    if (pixels > remainingPixels) throw Error('Choose up to 33,554,432 pixels per batch.');
    await image.decode();
    return pixels;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readImageAssets(files: readonly File[], kind: AssetKind): Promise<ImageAsset[]> {
  if (files.length > maxFiles) throw Error('Choose up to 32 images at a time.');
  let bytes = 0;
  for (const file of files) {
    if (!imageTypes.split(',').includes(file.type)) throw Error('Choose a PNG, JPEG, WebP, AVIF, GIF or SVG image.');
    if (file.size > maxImageBytes) throw Error('Choose images up to 16 MiB each.');
    bytes += file.size;
  }
  if (bytes > maxBatchBytes) throw Error('Choose up to 32 MiB of images at a time.');

  // Process one image at a time and commit only after the entire selection passes.
  const assets: ImageAsset[] = [];
  let remainingPixels = maxBatchPixels;
  for (const file of files) {
    remainingPixels -= await checkDimensions(file, remainingPixels);
    const asset = { name: file.name, kind, src: await readDataUrl(file) };
    assetCss(asset);
    assets.push(asset);
  }
  return assets;
}

export async function readImageAsset(file: File, kind: AssetKind): Promise<ImageAsset> {
  const [asset] = await readImageAssets([file], kind);
  return asset;
}
