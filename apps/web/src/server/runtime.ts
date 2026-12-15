import "server-only";
import type { Clock, IdGenerator } from "@fidelly/domain";

/** Real clock and UUID v4 generator, injected into use cases. */
export const clock: Clock = { now: () => new Date() };
export const ids: IdGenerator = { uuid: () => crypto.randomUUID() };
