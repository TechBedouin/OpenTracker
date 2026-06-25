import { randomBytes } from "crypto";

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  contentType: string;
}

export interface UploadOptions {
  fileName?: string;
  contentType?: string;
  prefix?: string;
  maxBytes?: number;
}

const BASE64_DATA_URL_PREFIX = /^data:([\w/-]+);base64,(.+)$/;

function inferContentTypeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}

function generateKey(prefix: string, fileName: string | undefined): string {
  const id = randomBytes(12).toString("hex");
  const safeName = fileName
    ? fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80)
    : "upload";
  return `${prefix.replace(/^\/+|\/+$/g, "")}/${id}-${safeName}`;
}

export function bytesFromDataUrl(dataUrl: string): {
  buffer: Buffer;
  contentType: string;
  byteLength: number;
} {
  const match = BASE64_DATA_URL_PREFIX.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid data URL");
  }
  const contentType = match[1] ?? "application/octet-stream";
  const payload = match[2] ?? "";
  const buffer = Buffer.from(payload, "base64");
  return { buffer, contentType, byteLength: buffer.byteLength };
}

export async function uploadBase64(
  dataUrl: string,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const { buffer, contentType, byteLength } = bytesFromDataUrl(dataUrl);
  const maxBytes = options.maxBytes ?? 10 * 1024 * 1024;
  if (byteLength > maxBytes) {
    throw new Error(`File exceeds ${maxBytes} bytes`);
  }
  const key = generateKey(options.prefix ?? "uploads", options.fileName);
  const url = `data:${contentType};base64,${buffer.toString("base64")}`;

  return {
    url,
    key,
    size: byteLength,
    contentType,
  };
}

export function uploadBuffer(
  buffer: Buffer,
  options: UploadOptions = {}
): UploadResult {
  const maxBytes = options.maxBytes ?? 10 * 1024 * 1024;
  if (buffer.byteLength > maxBytes) {
    throw new Error(`File exceeds ${maxBytes} bytes`);
  }
  const contentType =
    options.contentType ??
    (options.fileName ? inferContentTypeFromName(options.fileName) : "application/octet-stream");
  const key = generateKey(options.prefix ?? "uploads", options.fileName);
  const url = `data:${contentType};base64,${buffer.toString("base64")}`;

  return {
    url,
    key,
    size: buffer.byteLength,
    contentType,
  };
}
