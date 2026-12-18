import { createHash, randomBytes } from "node:crypto";
import { hexColorSchema } from "@fidelly/domain";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  applePassToken,
  authTokenMatches,
  buildPassJson,
  hashAuthToken,
  manifestOf,
  passAuthToken,
  passFiles,
  passJsonSchema,
  placeholderLogo,
  SharpStripRenderer,
  signPass,
  stripSvg,
  type PassIdentity,
} from "../src";
import { aView, selfSignedCertificates } from "./support";

// Generated per run: no literal that looks like a key (gitleaks).
const SECRET = randomBytes(32).toString("hex");
const SERIAL = "s".repeat(24);
const SERIAL_A = "a".repeat(20);
const SERIAL_B = "b".repeat(20);
const identity: PassIdentity = {
  passTypeIdentifier: "pass.ar.fidelly.test",
  teamIdentifier: "ABCDE12345",
  serialNumber: SERIAL,
  authenticationToken: passAuthToken(SECRET, SERIAL),
  webServiceURL: "https://fidelly.test",
};

const strip = {
  stamps: 7,
  stampsRequired: 10,
  milestones: [] as number[],
  backgroundColor: hexColorSchema.parse("#603BC2"),
  foregroundColor: hexColorSchema.parse("#FFFFFF"),
};

describe("authentication token (CLAUDE.md §4.4)", () => {
  it("is derived per serial and secret, so the pass can be rebuilt without storing it", () => {
    const token = passAuthToken(SECRET, SERIAL_A);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(passAuthToken(SECRET, SERIAL_A)).toBe(token);
    expect(passAuthToken(SECRET, SERIAL_B)).not.toBe(token);
    expect(passAuthToken(`${SECRET}x`, SERIAL_A)).not.toBe(token);
  });

  it("matches only against its own hash", () => {
    const token = passAuthToken(SECRET, SERIAL_A);
    const stored = hashAuthToken(token);
    expect(authTokenMatches(token, stored)).toBe(true);
    expect(authTokenMatches(passAuthToken(SECRET, SERIAL_B), stored)).toBe(false);
    expect(authTokenMatches(token, new Uint8Array(32))).toBe(false);
    expect(authTokenMatches(token, new Uint8Array(3))).toBe(false);
  });

  it.each([
    ["ApplePass abcdefghijklmnop0123", "abcdefghijklmnop0123"],
    ["Bearer abcdefghijklmnop0123", null],
    ["ApplePass short", null],
    ["ApplePass abcdefghijklmnop0123 extra", null],
    [null, null],
  ])("reads the Authorization header %s", (header, expected) => {
    expect(applePassToken(header)).toBe(expected);
  });
});

describe("pass.json of a store card", () => {
  it("carries identity, brand colours, progress with change message and the public token", () => {
    const view = aView();
    const pass = buildPassJson(view, identity);
    expect(passJsonSchema.parse(pass)).toEqual(pass);
    expect(pass).toMatchObject({
      formatVersion: 1,
      passTypeIdentifier: "pass.ar.fidelly.test",
      serialNumber: SERIAL,
      webServiceURL: "https://fidelly.test",
      organizationName: "Café La Esquina",
      backgroundColor: "rgb(96, 59, 194)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 224, 138)",
      barcodes: [{ format: "PKBarcodeFormatQR", message: view.card.publicToken }],
      voided: false,
      storeCard: {
        headerFields: [{ key: "stamps", value: "7/10", changeMessage: "Ahora tenés %@ sellos" }],
        auxiliaryFields: [{ key: "holder", value: "Ana Pérez" }],
      },
    });
    expect(JSON.stringify(pass)).not.toContain(view.card.id);
  });

  it("adds the branch location with the proximity text only when enabled and pinned (§2.6)", () => {
    const view = aView();
    expect(buildPassJson(view, identity).locations).toEqual([
      { latitude: -34.6037, longitude: -58.3816, relevantText: "¡Pasá por tu café!" },
    ]);
    const unpinned = aView({ branch: { ...view.branch, location: null } });
    expect(buildPassJson(unpinned, identity).locations).toEqual([]);
    const off = { ...view, program: { ...view.program, proximity: { enabled: false, text: "" } } };
    expect(buildPassJson(off, identity).locations).toEqual([]);
  });

  it("shows the next partial reward and lists them all on the back (ADR 0011)", () => {
    const view = aView();
    const milestones = [
      { stamp: 3, reward: "10 % off" },
      { stamp: 8, reward: "Una medialuna" },
    ];
    const pass = buildPassJson({ ...view, program: { ...view.program, milestones } }, identity);
    // 7 stamps: the next partial reward is the one at 8.
    expect(pass.storeCard.auxiliaryFields[0]).toEqual({
      key: "next",
      label: "Sello 8",
      value: "Una medialuna",
      changeMessage: "Próximo premio: %@",
    });
    expect(pass.storeCard.backFields.find((field) => field.key === "milestones")?.value).toBe(
      "Sello 3: 10 % off\nSello 8: Una medialuna",
    );
    const past = buildPassJson(
      { ...view, card: { ...view.card, stamps: 8 }, program: { ...view.program, milestones } },
      identity,
    );
    expect(past.storeCard.auxiliaryFields.map((field) => field.key)).toEqual(["holder"]);
  });

  it("marks a voided card as voided and skips empty terms", () => {
    const view = aView();
    const voided = { ...view, card: { ...view.card, status: "voided" as const } };
    expect(buildPassJson(voided, identity).voided).toBe(true);
    const noTerms = { ...view, program: { ...view.program, terms: "" } };
    expect(buildPassJson(noTerms, identity).storeCard.backFields.map((f) => f.key)).toEqual([
      "branch",
    ]);
  });

  it("refuses a web service without HTTPS or a malformed identity", () => {
    expect(() => buildPassJson(aView(), { ...identity, webServiceURL: "http://x.test" })).toThrow();
    const local = buildPassJson(aView(), { ...identity, webServiceURL: "http://localhost:3000" });
    expect(local.webServiceURL).toBe("http://localhost:3000");
    expect(() => buildPassJson(aView(), { ...identity, teamIdentifier: "abc" })).toThrow();
    expect(() => buildPassJson(aView(), { ...identity, serialNumber: "short" })).toThrow();
  });
});

describe("progress strip", () => {
  it("paints the background plain, or blended when the program has a gradient (ADR 0014)", () => {
    expect(stripSvg(strip)).not.toContain("linearGradient");
    const blended = stripSvg({
      ...strip,
      gradient: {
        from: hexColorSchema.parse("#603BC2"),
        to: hexColorSchema.parse("#1D4E89"),
      },
    });
    expect(blended).toContain('<stop offset="0" stop-color="#603BC2"/>');
    expect(blended).toContain('<stop offset="1" stop-color="#1D4E89"/>');
    expect(blended).toContain('fill="url(#g)"');
  });

  it("draws one circle per stamp and fills as many as earned", () => {
    const svg = stripSvg(strip);
    expect(svg.match(/<circle/g)).toHaveLength(10);
    expect(svg.match(/fill="#FFE08A"/g)).toHaveLength(7);
    expect(stripSvg({ ...strip, stampsRequired: 30, stamps: 0 }).match(/<circle/g)).toHaveLength(
      30,
    );
  });

  it("never draws more than five stamps in a row", () => {
    const rowsOf = (stampsRequired: number) =>
      new Set(
        [
          ...stripSvg({ ...strip, stampsRequired, stamps: 0, milestones: [] }).matchAll(
            /cy="([\d.]+)"/g,
          ),
        ].map((match) => match[1]),
      ).size;
    expect(rowsOf(5)).toBe(1);
    expect(rowsOf(10)).toBe(2);
    expect(rowsOf(30)).toBe(6);
  });

  it("marks the stamps with a partial reward still ahead", () => {
    const svg = stripSvg({ ...strip, milestones: [3, 9] });
    expect(svg.match(/<circle/g)).toHaveLength(10);
    // Stamp 3 is already earned (filled as usual); stamp 9 is ahead: a butter disc with a star.
    expect(svg.match(/fill="#FFF2C9"/g)).toHaveLength(1);
    expect(svg).toContain('fill-opacity="0.75"');
  });

  it("renders 375 × 144 points at each density, deterministically", async () => {
    const renderer = new SharpStripRenderer();
    const one = await renderer.render(strip, 1);
    const three = await renderer.render(strip, 3);
    expect(await sharp(one).metadata()).toMatchObject({ format: "png", width: 375, height: 144 });
    expect(await sharp(three).metadata()).toMatchObject({ width: 1125, height: 432 });
    expect(Buffer.from(await renderer.render(strip, 3)).equals(Buffer.from(three))).toBe(true);
  });
});

async function aLogo(): Promise<Uint8Array> {
  return sharp({ create: { width: 400, height: 200, channels: 4, background: "#FFE08A" } })
    .png()
    .toBuffer();
}

describe("pass files and manifest", () => {
  it("includes pass.json, icon, logo and strip at @1x/@2x/@3x, hashed in the manifest", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: await aLogo(),
      strip,
      renderer: new SharpStripRenderer(),
    });
    expect(Object.keys(files).sort()).toEqual(
      [
        "icon.png",
        "icon@2x.png",
        "icon@3x.png",
        "logo.png",
        "logo@2x.png",
        "logo@3x.png",
        "pass.json",
        "strip.png",
        "strip@2x.png",
        "strip@3x.png",
      ].sort(),
    );
    expect(await sharp(files["icon@3x.png"]).metadata()).toMatchObject({ width: 87, height: 87 });
    expect(await sharp(files["logo.png"]).metadata()).toMatchObject({ width: 100, height: 50 });
    const manifest = manifestOf(files);
    expect(manifest["pass.json"]).toBe(
      createHash("sha1")
        .update(files["pass.json"] ?? new Uint8Array())
        .digest("hex"),
    );
    expect(Object.keys(manifest)).toHaveLength(10);
  });

  it("still has an icon without a business logo", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: null,
      strip,
      renderer: new SharpStripRenderer(),
    });
    expect(files["icon.png"]).toBeDefined();
    expect(files["logo.png"]).toBeUndefined();
  });
});

describe("signing (feature flag on)", () => {
  const certificates = selfSignedCertificates();

  it("produces a .pkpass archive with manifest and signature", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: null,
      strip,
      renderer: new SharpStripRenderer(),
    });
    const archive = signPass(files, certificates);
    expect(archive.subarray(0, 2).toString("latin1")).toBe("PK");
    const names = archive.toString("latin1");
    for (const name of ["pass.json", "manifest.json", "signature", "strip@3x.png"]) {
      expect(names).toContain(name);
    }
  });
});

describe("placeholder logo", () => {
  it("is a 660 × 660 PNG in the card colours", async () => {
    const logo = await placeholderLogo("#603BC2", "#FFFFFF");
    expect(await sharp(logo).metadata()).toMatchObject({ format: "png", width: 660, height: 660 });
  });
});

describe("pass.json: birthday benefit and campaign message (Fase 5)", () => {
  const identity = {
    passTypeIdentifier: "pass.ar.fidelly.test",
    teamIdentifier: "ABCDE12345",
    serialNumber: "a".repeat(32),
    authenticationToken: "t".repeat(43),
    webServiceURL: "https://fidelly.test/api/apple",
  };

  it("announces the birthday benefit and the latest message on the lock screen", () => {
    const pass = buildPassJson(
      aView({
        birthdayBenefit: { text: "Un café de regalo", expiresAt: new Date() },
        message: { id: "c1", body: "2x1 el viernes" },
      }),
      identity,
    );
    expect(pass.storeCard.secondaryFields).toContainEqual({
      key: "birthday",
      label: "¡Feliz cumpleaños!",
      value: "Un café de regalo",
      changeMessage: "%@",
    });
    expect(pass.storeCard.backFields[0]).toEqual({
      key: "message",
      label: "Novedades",
      value: "2x1 el viernes",
      changeMessage: "%@",
    });
  });

  it("has neither without a benefit or a message", () => {
    const pass = buildPassJson(aView(), identity);
    expect(pass.storeCard.secondaryFields.map((field) => field.key)).toEqual(["reward"]);
    expect(pass.storeCard.backFields.map((field) => field.key)).not.toContain("message");
  });
});
