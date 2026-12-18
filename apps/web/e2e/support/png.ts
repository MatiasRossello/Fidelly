import { crc32, deflateSync } from "node:zlib";

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A real, valid RGBA PNG of `width` x `height` filled with Fidelly violet. */
export function violetPng(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(6, 9); // RGBA
  const pixel = Buffer.from([0x60, 0x3b, 0xc2, 0xff]);
  const line = Buffer.concat([Buffer.from([0]), ...Array.from({ length: width }, () => pixel)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => line));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A logo-like RGBA PNG: the top part in `main`, the rest in `detail` (#RRGGBB each). */
export function twoColourPng(width: number, height: number, main: string, detail: string): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8);
  header.writeUInt8(6, 9);
  const rgba = (hex: string) =>
    Buffer.from([1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).concat(0xff));
  const line = (hex: string) =>
    Buffer.concat([Buffer.from([0]), ...Array.from({ length: width }, () => rgba(hex))]);
  const split = Math.round(height * 0.7);
  const raw = Buffer.concat(
    Array.from({ length: height }, (_, row) => line(row < split ? main : detail)),
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
