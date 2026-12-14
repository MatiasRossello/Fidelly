import { z } from "zod";

export const userIdSchema = z.uuid().brand<"UserId">();
export type UserId = z.infer<typeof userIdSchema>;

export const businessIdSchema = z.uuid().brand<"BusinessId">();
export type BusinessId = z.infer<typeof businessIdSchema>;

export const eventIdSchema = z.uuid().brand<"EventId">();
export type EventId = z.infer<typeof eventIdSchema>;
