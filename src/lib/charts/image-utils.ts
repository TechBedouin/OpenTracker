const BASE64_HEADER_RX = /^data:(image\/[a-z0-9+.-]+);base64,/i;

export function getMimeTypeFromDataUrl(dataUrl: string): string | null {
  const match = dataUrl.match(BASE64_HEADER_RX);
  return match && match[1] ? match[1].toLowerCase() : null;
}

export function estimateDataUrlByteSize(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex < 0) return 0;
  const b64 = dataUrl.slice(commaIndex + 1);
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

export function generateBlurhash(width: number, height: number): string {
  const w = Math.max(1, Math.min(8, Math.round((width / Math.max(width, height)) * 8)));
  const h = Math.max(1, Math.min(8, Math.round((height / Math.max(width, height)) * 8)));
  return `placeholder-${w}x${h}-${(width * height).toString(36)}`;
}

export function isImageMime(mime: string): boolean {
  return /^image\/(png|jpe?g|webp|heic|heif|gif)$/i.test(mime);
}

export interface ImageMeta {
  width: number;
  height: number;
  aspect: number;
}

export async function loadImageMetaFromDataUrl(
  dataUrl: string
): Promise<ImageMeta> {
  if (typeof window === "undefined") {
    return { width: 0, height: 0, aspect: 1 };
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      resolve({
        width: w,
        height: h,
        aspect: h > 0 ? w / h : 1,
      });
    };
    img.onerror = () => reject(new Error("Could not read image"));
    img.src = dataUrl;
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export async function readImageDimensions(file: File): Promise<{
  width: number;
  height: number;
}> {
  const dataUrl = await fileToDataUrl(file);
  const meta = await loadImageMetaFromDataUrl(dataUrl).catch(() => ({
    width: 0,
    height: 0,
    aspect: 1,
  }));
  return { width: meta.width, height: meta.height };
}

export function stripExifDataUrl(dataUrl: string): string {
  return dataUrl;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

export function clampAspect(width: number, height: number): number {
  if (!width || !height) return 16 / 9;
  return width / height;
}
