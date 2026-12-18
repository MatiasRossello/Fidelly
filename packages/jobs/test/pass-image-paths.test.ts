import { randomUUID } from "node:crypto";
import {
  branchIdSchema,
  businessIdSchema,
  programDetailsSchema,
  programIdSchema,
  type PassContent,
} from "@fidelly/domain";
import { describe, expect, it } from "vitest";
import { passImagePaths } from "../src/pass-images";

const ids = {
  id: programIdSchema.parse(randomUUID()),
  businessId: businessIdSchema.parse(randomUUID()),
  branchId: branchIdSchema.parse(randomUUID()),
};

function program(gradient: { from: string; to: string } | null): PassContent["program"] {
  return {
    ...programDetailsSchema.parse({
      name: "Diez cafés",
      stampsRequired: 10,
      rewardDescription: "Un café gratis",
      design: {
        backgroundColor: "#603BC2",
        foregroundColor: "#FFFFFF",
        labelColor: "#FFE08A",
        stampIcon: "coffee",
        gradient,
      },
      proximity: { enabled: false, text: "" },
      milestones: [],
      minMinutesBetweenStamps: 10,
      terms: "",
    }),
    ...ids,
    status: "active",
    images: { logoPath: null, coverPath: null },
    createdAt: new Date(),
    activatedAt: new Date(),
    archivedAt: null,
  };
}

const stripOf = (p: PassContent["program"]) =>
  passImagePaths({ program: p, logoPath: null, card: { stamps: 3 } }).strip;

describe("pass image folders (ADR 0014)", () => {
  it("get a new folder when the strip gradient changes, and keep it otherwise", () => {
    const plain = stripOf(program(null));
    expect(stripOf(program(null))).toBe(plain);
    const blended = stripOf(program({ from: "#603BC2", to: "#1D4E89" }));
    expect(blended).not.toBe(plain);
    expect(stripOf(program({ from: "#603BC2", to: "#2A9D8F" }))).not.toBe(blended);
  });
});
