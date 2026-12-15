import { domainError, type DomainError } from "./errors";
import { err, ok, type Result } from "./result";

/** Brand images (logos, covers): PNG only, because Apple Wallet requires PNG (CLAUDE.md §4.4). */
export const IMAGE_MAX_BYTES = 1024 * 1024;
export const IMAGE_MAX_SIDE = 2000;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export interface PngInfo {
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
}

export type ImageError = DomainError<
  "image_not_png" | "image_too_large" | "image_too_big_dimensions"
>;

/**
 * Checks the file by its bytes, never by name or declared type: PNG signature, then the IHDR
 * chunk (always first) for the dimensions. SVG and anything else are rejected.
 */
export function inspectPng(data: Uint8Array): Result<PngInfo, ImageError> {
  if (data.byteLength > IMAGE_MAX_BYTES) return err(domainError("image_too_large"));
  const hasSignature = PNG_SIGNATURE.every((byte, index) => data[index] === byte);
  const ihdr = String.fromCharCode(...data.subarray(12, 16));
  if (!hasSignature || data.byteLength < 24 || ihdr !== "IHDR") {
    return err(domainError("image_not_png"));
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0) return err(domainError("image_not_png"));
  if (width > IMAGE_MAX_SIDE || height > IMAGE_MAX_SIDE) {
    return err(domainError("image_too_big_dimensions"));
  }
  return ok({ width, height, bytes: data.byteLength });
}
