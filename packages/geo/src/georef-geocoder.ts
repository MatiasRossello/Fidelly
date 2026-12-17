import {
  coordinatesSchema,
  domainError,
  err,
  ok,
  type Coordinates,
  type GeocodeQuery,
  type DomainError,
  type Geocoder,
  type Province,
  type Result,
} from "@fidelly/domain";
import { z } from "zod";

/**
 * Georef, Argentina's open-data geocoding API (CC BY 4.0, no key, CORS open). ADR 0006.
 * No secrets: the panel calls it from the owner's browser, because Georef's CDN refuses many
 * data-center addresses, Vercel's among them (ADR 0006, 2026-12-16).
 */
export const GEOREF_BASE_URL = "https://apis.datos.gob.ar/georef/api/v2.1";
const TIMEOUT_MS = 5000;

/** Province names as Georef spells them. */
const PROVINCE_NAMES: Record<Province, string> = {
  buenos_aires: "Buenos Aires",
  caba: "Ciudad Autónoma de Buenos Aires",
  catamarca: "Catamarca",
  chaco: "Chaco",
  chubut: "Chubut",
  cordoba: "Córdoba",
  corrientes: "Corrientes",
  entre_rios: "Entre Ríos",
  formosa: "Formosa",
  jujuy: "Jujuy",
  la_pampa: "La Pampa",
  la_rioja: "La Rioja",
  mendoza: "Mendoza",
  misiones: "Misiones",
  neuquen: "Neuquén",
  rio_negro: "Río Negro",
  salta: "Salta",
  san_juan: "San Juan",
  san_luis: "San Luis",
  santa_cruz: "Santa Cruz",
  santa_fe: "Santa Fe",
  santiago_del_estero: "Santiago del Estero",
  tierra_del_fuego: "Tierra del Fuego, Antártida e Islas del Atlántico Sur",
  tucuman: "Tucumán",
};

const point = z.object({ lat: z.number().nullable(), lon: z.number().nullable() });
const addressesResponse = z.object({ direcciones: z.array(z.object({ ubicacion: point })) });
const localitiesResponse = z.object({ localidades: z.array(z.object({ centroide: point })) });
const named = z.object({ nombre: z.string().nullable() }).nullable().optional();
const locationResponse = z.object({
  ubicacion: z.object({ gobierno_local: named, departamento: named }),
});

type Unavailable = DomainError<"geocoder_unavailable">;

function coordinatesOf(candidate: z.infer<typeof point>): Coordinates | null {
  const parsed = coordinatesSchema.safeParse({ latitude: candidate.lat, longitude: candidate.lon });
  return parsed.success ? parsed.data : null;
}

/**
 * Address → approximate point. Georef's street coordinates have gaps outside large cities, so
 * the answer degrades in steps: the street address, then the town's centre, then null (the owner
 * places the pin by hand). The owner always confirms the pin, so an approximate answer is fine.
 */
export class GeorefGeocoder implements Geocoder {
  constructor(
    private readonly baseUrl: string = GEOREF_BASE_URL,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async geocode(address: GeocodeQuery): Promise<Result<Coordinates | null, Unavailable>> {
    const province = PROVINCE_NAMES[address.province];
    // Without a number Georef answers any point of the street: the town's centre is closer.
    if (address.number === "") return this.townCentre(address.city, province);
    const street = await this.get("direcciones", addressesResponse, {
      direccion: `${address.street} ${address.number}`,
      provincia: province,
      // In CABA the "localidades" are neighbourhoods: the city name would match none.
      ...(address.province === "caba" ? {} : { localidad: address.city }),
      max: "5",
      campos: "ubicacion",
    });
    if (!street.ok) return street;
    const exact = street.value.direcciones.map((d) => coordinatesOf(d.ubicacion)).find(Boolean);
    if (exact) return ok(exact);
    return this.townCentre(address.city, province);
  }

  /** The local government (municipio) a point is in, else its department. */
  async locate(coordinates: Coordinates): Promise<Result<string | null, Unavailable>> {
    const place = await this.get("ubicacion", locationResponse, {
      lat: String(coordinates.latitude),
      lon: String(coordinates.longitude),
    });
    if (!place.ok) return place;
    const { gobierno_local: local, departamento } = place.value.ubicacion;
    return ok(local?.nombre ?? departamento?.nombre ?? null);
  }

  private async townCentre(
    city: string,
    province: string,
  ): Promise<Result<Coordinates | null, Unavailable>> {
    const town = await this.get("localidades", localitiesResponse, {
      nombre: city,
      provincia: province,
      max: "1",
      campos: "centroide",
    });
    if (!town.ok) return town;
    const centre = town.value.localidades[0];
    return ok(centre ? coordinatesOf(centre.centroide) : null);
  }

  private async get<T>(
    resource: string,
    schema: z.ZodType<T>,
    query: Record<string, string>,
  ): Promise<Result<T, Unavailable>> {
    const url = `${this.baseUrl}/${resource}?${new URLSearchParams(query).toString()}`;
    try {
      const response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept: "application/json" },
      });
      if (!response.ok) return err(domainError("geocoder_unavailable"));
      const body = schema.safeParse(await response.json());
      return body.success ? ok(body.data) : err(domainError("geocoder_unavailable"));
    } catch {
      return err(domainError("geocoder_unavailable"));
    }
  }
}
