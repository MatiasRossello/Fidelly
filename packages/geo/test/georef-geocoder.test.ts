import type { Address } from "@fidelly/domain";
import { describe, expect, it } from "vitest";
import { GeorefGeocoder } from "../src";

/** Real calls to Georef (no doubles): the adapter is only worth what the live API answers. */
const geocoder = new GeorefGeocoder();

const address = (overrides: Partial<Address>): Address => ({
  street: "Av. Santa Fe",
  number: "3253",
  city: "Ciudad Autónoma de Buenos Aires",
  province: "caba",
  postalCode: "C1425BGH",
  country: "AR",
  ...overrides,
});

describe("GeorefGeocoder (live API)", () => {
  it("finds a street address in Buenos Aires", async () => {
    const result = await geocoder.geocode(address({}));
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) throw new Error("expected coordinates");
    expect(result.value.latitude).toBeCloseTo(-34.5885, 2);
    expect(result.value.longitude).toBeCloseTo(-58.4109, 2);
  });

  it("falls back to the town centre when the street has no coordinates", async () => {
    const result = await geocoder.geocode(
      address({
        street: "Av. San Martín",
        number: "100",
        city: "Villa Carlos Paz",
        province: "cordoba",
        postalCode: "5152",
      }),
    );
    if (!result.ok || !result.value) throw new Error("expected coordinates");
    expect(result.value.latitude).toBeCloseTo(-31.418, 1);
    expect(result.value.longitude).toBeCloseTo(-64.494, 1);
  });

  it("returns null when neither the address nor the town exist", async () => {
    const result = await geocoder.geocode(
      address({
        street: "Calle Inexistente Xyzzy",
        city: "Pueblo Inventado Xyzzy",
        province: "salta",
        postalCode: "4400",
      }),
    );
    expect(result).toEqual({ ok: true, value: null });
  });

  it("reports the service as unavailable when it cannot be reached", async () => {
    const offline = new GeorefGeocoder("https://georef.invalid/api");
    expect(await offline.geocode(address({}))).toEqual({
      ok: false,
      error: { code: "geocoder_unavailable" },
    });
  });
});
