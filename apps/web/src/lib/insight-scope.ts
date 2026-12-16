import { insightPeriodSchema } from "@fidelly/domain";
import { z } from "zod";

/** Query string of Resumen and Analíticas; anything malformed falls back to the default view. */
const scopeSchema = z.object({
  periodo: insightPeriodSchema,
  sucursal: z.uuid().optional().catch(undefined),
});

export function insightScopeOf(params: Record<string, string | string[] | undefined>) {
  const parsed = scopeSchema.parse(params);
  return { period: parsed.periodo, branchId: parsed.sucursal ?? null };
}
