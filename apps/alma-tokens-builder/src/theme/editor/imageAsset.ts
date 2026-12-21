import { assetCss, type AssetKind, type ImageAsset } from '@alma-tokens/tokens/backgrounds';

export const imageTypes = 'image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml';

export interface ImageContent {
  src: string;
  alt: string;
}

// Product JSON carries embedded images, just like the project's asset library.
export function isImageContent(value: unknown): value is ImageContent {
  if (!value || typeof value !== 'object' || !('src' in value) || typeof value.src !== 'string'
    || !('alt' in value) || typeof value.alt !== 'string') return false;
  try {
    assetCss({ kind: 'images', name: '', src: value.src });
    return true;
  } catch {
    return false;
  }
}

export async function readImageAsset(file: File, kind: AssetKind): Promise<ImageAsset> {
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const asset = { name: file.name, kind, src };
  assetCss(asset);
  const image = new Image();
  image.src = src;
  await image.decode();
  return asset;
}
