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

/** Built-in stamp icons; the UI maps each key to an icon. */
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
] as const;
export type StampIcon = (typeof stampIcons)[number];

export const programDesignSchema = z.object({
  backgroundColor: hexColorSchema,
  foregroundColor: hexColorSchema,
  labelColor: hexColorSchema,
  stampIcon: z.enum(stampIcons),
});
export type ProgramDesign = z.infer<typeof programDesignSchema>;

/** Every field the owner edits in the program editor (CLAUDE.md §2.2). Images go apart. */
export const programDetailsSchema = z
  .object({
    name: z.string().trim().normalize().min(2).max(60),
    stampsRequired: z.number().int().min(STAMPS_MIN).max(STAMPS_MAX),
    rewardDescription: z.string().trim().min(2).max(120),
    design: programDesignSchema,
    proximity: z.object({
      enabled: z.boolean(),
      text: z.string().trim().max(PROXIMITY_TEXT_MAX),
    }),
    birthday: z.object({
      enabled: z.boolean(),
      text: z.string().trim().max(120),
      validDays: z.number().int().min(1).max(60),
    }),
    minMinutesBetweenStamps: z.number().int().min(0).max(1440),
    terms: z.string().trim().max(2000),
  })
  .superRefine((details, context) => {
    if (details.proximity.enabled && details.proximity.text === "") {
      context.addIssue({ code: "custom", message: "required", path: ["proximity", "text"] });
    }
    if (details.birthday.enabled && details.birthday.text === "") {
      context.addIssue({ code: "custom", message: "required", path: ["birthday", "text"] });
    }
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
    design: program.design,
    proximity: program.proximity,
    terms: program.terms,
    images: program.images,
  };
}
