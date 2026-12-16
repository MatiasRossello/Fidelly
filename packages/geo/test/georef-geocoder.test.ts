import type { Address } from "@fidelly/domain";
import { describe, expect, it, type TestContext } from "vitest";
import { GeorefGeocoder } from "../src";

type GeocodeResult =
  Awaited<ReturnType<GeorefGeocoder["geocode"]>> | Awaited<ReturnType<GeorefGeocoder["locate"]>>;

/**
 * Georef is a public service that sometimes refuses or drops shared CI addresses. When it cannot
 * be reached the live answer says nothing about the adapter: the test is skipped, visibly,
 * instead of failing. Any other answer is checked as usual.
 */
function skipIfUnreachable(context: TestContext, result: GeocodeResult): void {
  // geocoder_unavailable is the only error the adapter reports.
  if (!result.ok) {
    context.skip("Georef could not be reached from this machine");
  }
}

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
  it("finds a street address in Buenos Aires", async (context) => {
    const result = await geocoder.geocode(address({}));
    skipIfUnreachable(context, result);
    expect(result.ok).toBe(true);
    if (!result.ok || !result.value) throw new Error("expected coordinates");
    expect(result.value.latitude).toBeCloseTo(-34.5885, 2);
    expect(result.value.longitude).toBeCloseTo(-58.4109, 2);
  });

  it("falls back to the town centre when the street has no coordinates", async (context) => {
    const result = await geocoder.geocode(
      address({
        street: "Av. San Martín",
        number: "100",
        city: "Villa Carlos Paz",
        province: "cordoba",
        postalCode: "5152",
      }),
    );
    skipIfUnreachable(context, result);
    if (!result.ok || !result.value) throw new Error("expected coordinates");
    expect(result.value.latitude).toBeCloseTo(-31.418, 1);
    expect(result.value.longitude).toBeCloseTo(-64.494, 1);
  });

  it("returns null when neither the address nor the town exist", async (context) => {
    const result = await geocoder.geocode(
      address({
        street: "Calle Inexistente Xyzzy",
        city: "Pueblo Inventado Xyzzy",
        province: "salta",
        postalCode: "4400",
      }),
    );
    skipIfUnreachable(context, result);
    expect(result).toEqual({ ok: true, value: null });
  });

  it("answers the town's centre while the number is still empty", async (context) => {
    const result = await geocoder.geocode({
      street: "San Martín",
      number: "",
      city: "Godoy Cruz",
      province: "mendoza",
    });
    skipIfUnreachable(context, result);
    if (!result.ok || !result.value) throw new Error("expected coordinates");
    expect(result.value.latitude).toBeCloseTo(-32.93, 1);
    expect(result.value.longitude).toBeCloseTo(-68.85, 1);
  });

  it("names the town a point is in", async (context) => {
    const result = await geocoder.locate({ latitude: -32.927, longitude: -68.845 });
    skipIfUnreachable(context, result);
    expect(result).toEqual({ ok: true, value: "Godoy Cruz" });
  });

  it("reports the service as unavailable when it cannot be reached", async () => {
    const offline = new GeorefGeocoder("https://georef.invalid/api");
    expect(await offline.geocode(address({}))).toEqual({
      ok: false,
      error: { code: "geocoder_unavailable" },
    });
  });
});
