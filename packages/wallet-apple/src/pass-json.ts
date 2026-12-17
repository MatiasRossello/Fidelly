import "server-only";
import { nextRewardOf, progressText, type Milestone, type PassContent } from "@fidelly/domain";
import { z } from "zod";

const rgbSchema = z.string().regex(/^rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)$/);

const fieldSchema = z.strictObject({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  label: z.string().optional(),
  value: z.string().min(1),
  /** Lock-screen message on change; `%@` is replaced with the new value. */
  changeMessage: z.string().includes("%@").optional(),
});

/** pass.json of a store card, limited to what Fidelly writes (Apple "PassKit Package Format"). */
export const passJsonSchema = z.strictObject({
  formatVersion: z.literal(1),
  passTypeIdentifier: z.string().regex(/^pass\.[A-Za-z0-9.-]+$/),
  teamIdentifier: z.string().regex(/^[A-Z0-9]{10}$/),
  serialNumber: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  authenticationToken: z.string().min(16),
  // HTTPS, as Apple requires; plain HTTP only on this machine (development, CLAUDE.md §4.4).
  webServiceURL: z.url({ protocol: /^https?$/ }).refine((url) => {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" || hostname === "localhost" || hostname === "127.0.0.1";
  }, "webServiceURL must use HTTPS"),
  organizationName: z.string().min(1),
  description: z.string().min(1),
  logoText: z.string().min(1),
  backgroundColor: rgbSchema,
  foregroundColor: rgbSchema,
  labelColor: rgbSchema,
  barcodes: z
    .array(
      z.strictObject({
        format: z.literal("PKBarcodeFormatQR"),
        message: z.string().min(1),
        messageEncoding: z.literal("iso-8859-1"),
      }),
    )
    .length(1),
  locations: z
    .array(
      z.strictObject({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        relevantText: z.string().max(60).optional(),
      }),
    )
    .max(10),
  voided: z.boolean(),
  storeCard: z.strictObject({
    headerFields: z.array(fieldSchema).max(3),
    secondaryFields: z.array(fieldSchema).max(4),
    auxiliaryFields: z.array(fieldSchema).max(4),
    backFields: z.array(fieldSchema),
  }),
});
export type PassJson = z.infer<typeof passJsonSchema>;

/** Values that identify the pass and its web service; the same for every rebuild of a card. */
export interface PassIdentity {
  readonly passTypeIdentifier: string;
  readonly teamIdentifier: string;
  readonly serialNumber: string;
  readonly authenticationToken: string;
  /** Base URL; the device appends `/v1/...` (CLAUDE.md §4.4). */
  readonly webServiceURL: string;
}

function rgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${String(value >> 16)}, ${String((value >> 8) & 0xff)}, ${String(value & 0xff)})`;
}

/** Partial rewards, one per line: "Sello 5: 10 % off" (ADR 0011). */
export function milestonesText(milestones: readonly Milestone[]): string {
  return milestones
    .map((milestone) => `Sello ${String(milestone.stamp)}: ${milestone.reward}`)
    .join("\n");
}

/** Builds and validates pass.json for one card. Texts in Spanish: the market is Argentina. */
export function buildPassJson(view: PassContent, identity: PassIdentity): PassJson {
  const { card, program, branch } = view;
  const { address } = branch;
  const location = program.proximity.enabled ? branch.location : null;
  const next = nextRewardOf(program, card.stamps);
  const back = [
    // A campaign (CLAUDE.md §2.5): the changeMessage shows it on the lock screen when it changes.
    ...(view.message === null
      ? []
      : [{ key: "message", label: "Novedades", value: view.message.body, changeMessage: "%@" }]),
    ...(program.milestones.length === 0
      ? []
      : [
          {
            key: "milestones",
            label: "Premios en el camino",
            value: milestonesText(program.milestones),
          },
        ]),
    {
      key: "branch",
      label: "Sucursal",
      value: `${branch.name}\n${address.street} ${address.number}, ${address.city}`,
    },
    ...(program.terms === "" ? [] : [{ key: "terms", label: "Condiciones", value: program.terms }]),
  ];
  return passJsonSchema.parse({
    formatVersion: 1,
    ...identity,
    organizationName: view.businessName,
    description: program.name,
    logoText: view.businessName,
    backgroundColor: rgb(program.design.backgroundColor),
    foregroundColor: rgb(program.design.foregroundColor),
    labelColor: rgb(program.design.labelColor),
    barcodes: [
      { format: "PKBarcodeFormatQR", message: card.publicToken, messageEncoding: "iso-8859-1" },
    ],
    locations: location
      ? [
          {
            latitude: location.latitude,
            longitude: location.longitude,
            relevantText: program.proximity.text,
          },
        ]
      : [],
    voided: card.status === "voided",
    storeCard: {
      headerFields: [
        {
          key: "stamps",
          label: "Sellos",
          value: progressText(card.stamps, program.stampsRequired),
          changeMessage: "Ahora tenés %@ sellos",
        },
      ],
      secondaryFields: [
        { key: "reward", label: "Premio", value: program.rewardDescription },
        // Birthday benefit (§2.4), announced when it appears.
        ...(view.birthdayBenefit === null
          ? []
          : [
              {
                key: "birthday",
                label: "¡Feliz cumpleaños!",
                value: view.birthdayBenefit.text,
                changeMessage: "%@",
              },
            ]),
      ],
      auxiliaryFields: [
        // The next partial reward, announced when it changes (ADR 0011).
        ...(next.stamp < program.stampsRequired
          ? [
              {
                key: "next",
                label: `Sello ${String(next.stamp)}`,
                value: next.reward,
                changeMessage: "Próximo premio: %@",
              },
            ]
          : []),
        ...(view.holderName === ""
          ? []
          : [{ key: "holder", label: "Cliente", value: view.holderName }]),
      ],
      backFields: back,
    },
  });
}
