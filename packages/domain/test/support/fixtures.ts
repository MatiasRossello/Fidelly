import { randomUUID } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import {
  ALWAYS_CLOSED,
  branchDetailsSchema,
  branchIdSchema,
  businessIdSchema,
  businessNameSchema,
  DEFAULT_BRAND_PRIMARY,
  DEFAULT_BRAND_SECONDARY,
  programDetailsSchema,
  programIdSchema,
  type Branch,
  type Business,
  type BusinessId,
  type Program,
} from "../../src";

export function aBusiness(overrides: Partial<Business> = {}): Business {
  return {
    id: businessIdSchema.parse(randomUUID()),
    name: businessNameSchema.parse("Café La Esquina"),
    defaultLocale: "es",
    brandPrimary: DEFAULT_BRAND_PRIMARY,
    brandSecondary: DEFAULT_BRAND_SECONDARY,
    contact: { email: null, phone: null, website: null, instagram: null },
    logoPath: null,
    status: "active",
    category: "cafe",
    birthday: { enabled: false, text: "", validDays: 7 },
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    ...overrides,
  };
}

/** Raw form-like input for a branch (what the server action receives). */
export function branchInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Sucursal Palermo",
    address: {
      street: "Av. Santa Fe",
      number: "3253",
      city: "Ciudad Autónoma de Buenos Aires",
      province: "caba",
      postalCode: "C1425BGH",
    },
    timezone: "America/Argentina/Buenos_Aires",
    phone: "",
    hours: [
      [
        { opens: "08:00", closes: "13:00" },
        { opens: "16:00", closes: "20:00" },
      ],
      [{ opens: "08:00", closes: "20:00" }],
      [{ opens: "08:00", closes: "20:00" }],
      [{ opens: "08:00", closes: "20:00" }],
      [{ opens: "08:00", closes: "20:00" }],
      [{ opens: "09:00", closes: "13:00" }],
      [],
    ],
    ...overrides,
  };
}

export function aBranch(businessId: BusinessId, overrides: Partial<Branch> = {}): Branch {
  return {
    ...branchDetailsSchema.parse(branchInput()),
    id: branchIdSchema.parse(randomUUID()),
    businessId,
    location: null,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    ...overrides,
  };
}

export const confirmedLocation = {
  latitude: -34.5885,
  longitude: -58.4108,
  confirmedAt: new Date("2026-12-02T12:00:00.000Z"),
};

/** Raw editor input for a program. */
export function programInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Café gratis",
    stampsRequired: 10,
    rewardDescription: "Un café chico gratis",
    design: {
      backgroundColor: "#603BC2",
      foregroundColor: "#FFFFFF",
      labelColor: "#FFE08A",
      stampIcon: "coffee",
    },
    proximity: { enabled: false, text: "" },
    milestones: [],
    minMinutesBetweenStamps: 10,
    terms: "",
    ...overrides,
  };
}

export function aProgram(branch: Branch, overrides: Partial<Program> = {}): Program {
  return {
    ...programDetailsSchema.parse(programInput()),
    id: programIdSchema.parse(randomUUID()),
    businessId: branch.businessId,
    branchId: branch.id,
    status: "draft",
    images: { logoPath: null, coverPath: null },
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    activatedAt: null,
    archivedAt: null,
    ...overrides,
  };
}

function chunk(type: string, data: Uint8Array): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.byteLength);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A real, decodable RGBA PNG of the given size (transparent pixels). */
export function pngOf(width: number, height: number): Uint8Array {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc((width * 4 + 1) * height);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(rows)),
      chunk("IEND", new Uint8Array()),
    ]),
  );
}

export { ALWAYS_CLOSED };
