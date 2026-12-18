import { z } from "zod";
import { hexColorSchema } from "../shared/color";
import type { DomainEvent } from "../shared/events";
import type { BranchId, BusinessId, ProgramId } from "../shared/ids";

export const programStatuses = ["draft", "active", "archived"] as const;
export type ProgramStatus = (typeof programStatuses)[number];

export const STAMPS_MIN = 2;
export const STAMPS_MAX = 30;
/** Apple shows the proximity text on the lock screen; longer texts are cut (CLAUDE.md §2.2). */
export const PROXIMITY_TEXT_MAX = 60;
export const DEFAULT_MIN_MINUTES_BETWEEN_STAMPS = 10;

/**
 * Built-in stamp icons; the UI maps each key to a drawing. Same list as the database check
 * (migration 20261219120000_partial_rewards). New keys go at the end.
 */
export const stampIcons = [
  "stamp",
  "coffee",
  "star",
  "heart",
  "scissors",
  "pizza",
  "ice_cream",
  "paw",
  "gift",
  "sparkles",
  "croissant",
  "burger",
  "cupcake",
  "donut",
  "beer",
  "nail_polish",
  "shirt",
  "shopping_bag",
  "flower",
  "dumbbell",
] as const;
export type StampIcon = (typeof stampIcons)[number];

/**
 * Gradient of the stamp strip (ADR 0014). Wallets paint the card background in one colour;
 * the strip is an image we draw, so it can blend two.
 */
export const cardGradientSchema = z.object({ from: hexColorSchema, to: hexColorSchema });
export type CardGradient = z.infer<typeof cardGradientSchema>;

export const programDesignSchema = z.object({
  backgroundColor: hexColorSchema,
  foregroundColor: hexColorSchema,
  labelColor: hexColorSchema,
  stampIcon: z.enum(stampIcons),
  gradient: cardGradientSchema.nullable().default(null),
});
export type ProgramDesign = z.infer<typeof programDesignSchema>;

/** Partial rewards along the way ("a la 5.ª visita, 10 % off"): at most this many per program. */
export const MILESTONES_MAX = 5;
export const MILESTONE_REWARD_MAX = 60;

/**
 * A partial reward: given at the visit that reaches `stamp`. The card keeps going; the final
 * reward is still the one at `stampsRequired`.
 */
export const milestoneSchema = z.object({
  stamp: z
    .number()
    .int()
    .min(1)
    .max(STAMPS_MAX - 1),
  reward: z.string().trim().normalize().min(2).max(MILESTONE_REWARD_MAX),
});
export type Milestone = z.infer<typeof milestoneSchema>;
/** Partial rewards as stored (already checked by the database and sorted by stamp). */
export const milestoneListSchema = z.array(milestoneSchema).max(MILESTONES_MAX);

/** Every field the owner edits in the program editor (CLAUDE.md §2.2). Images go apart. */
export const programDetailsSchema = z
  .object({
    name: z.string().trim().normalize().min(2).max(60),
    stampsRequired: z.number().int().min(STAMPS_MIN).max(STAMPS_MAX),
    rewardDescription: z.string().trim().min(2).max(120),
    milestones: z
      .array(milestoneSchema)
      .max(MILESTONES_MAX)
      .transform((list) => [...list].sort((a, b) => a.stamp - b.stamp)),
    design: programDesignSchema,
    proximity: z.object({
      enabled: z.boolean(),
      text: z.string().trim().max(PROXIMITY_TEXT_MAX),
    }),
    minMinutesBetweenStamps: z.number().int().min(0).max(1440),
    terms: z.string().trim().max(2000),
  })
  .superRefine((details, context) => {
    if (details.proximity.enabled && details.proximity.text === "") {
      context.addIssue({ code: "custom", message: "required", path: ["proximity", "text"] });
    }
    const seen = new Set<number>();
    details.milestones.forEach((milestone, index) => {
      // Before the final reward, and one partial reward per stamp.
      if (milestone.stamp >= details.stampsRequired || seen.has(milestone.stamp)) {
        context.addIssue({
          code: "custom",
          message: "stamp",
          path: ["milestones", index, "stamp"],
        });
      }
      seen.add(milestone.stamp);
    });
  });
export type ProgramDetails = z.infer<typeof programDetailsSchema>;

export const programImageKinds = ["logo", "cover"] as const;
export type ProgramImageKind = (typeof programImageKinds)[number];

export interface ProgramImages {
  /** Null: the card uses the business logo. */
  readonly logoPath: string | null;
  readonly coverPath: string | null;
}

export interface Program extends ProgramDetails {
  readonly id: ProgramId;
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly status: ProgramStatus;
  readonly images: ProgramImages;
  readonly createdAt: Date;
  readonly activatedAt: Date | null;
  readonly archivedAt: Date | null;
}

/**
 * What a wallet pass shows (CLAUDE.md §2.2: a design change propagates to every card). The
 * sync job (Fase 2) updates the passes of the program.
 */
export type ProgramDesignChanged = DomainEvent<
  "ProgramDesignChanged",
  { readonly programId: ProgramId }
>;

/** Fields that end up on the pass: changing any of them on an active program updates passes. */
export function passFieldsOf(program: ProgramDetails & { readonly images: ProgramImages }) {
  return {
    name: program.name,
    stampsRequired: program.stampsRequired,
    rewardDescription: program.rewardDescription,
    milestones: program.milestones,
    design: program.design,
    proximity: program.proximity,
    terms: program.terms,
    images: program.images,
  };
}

/** The partial reward given at exactly this many stamps, if any. */
export function milestoneAt(
  program: { readonly milestones: readonly Milestone[] },
  stamps: number,
): Milestone | null {
  return program.milestones.find((milestone) => milestone.stamp === stamps) ?? null;
}

/** The next reward ahead of a card: a partial one or the final one. */
export function nextRewardOf(
  program: {
    readonly milestones: readonly Milestone[];
    readonly stampsRequired: number;
    readonly rewardDescription: string;
  },
  stamps: number,
): Milestone {
  return (
    program.milestones.find((milestone) => milestone.stamp > stamps) ?? {
      stamp: program.stampsRequired,
      reward: program.rewardDescription,
    }
  );
}
