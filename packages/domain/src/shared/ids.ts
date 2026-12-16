import { z } from "zod";

export const userIdSchema = z.uuid().brand<"UserId">();
export type UserId = z.infer<typeof userIdSchema>;

export const businessIdSchema = z.uuid().brand<"BusinessId">();
export type BusinessId = z.infer<typeof businessIdSchema>;

export const eventIdSchema = z.uuid().brand<"EventId">();
export type EventId = z.infer<typeof eventIdSchema>;

export const branchIdSchema = z.uuid().brand<"BranchId">();
export type BranchId = z.infer<typeof branchIdSchema>;

export const programIdSchema = z.uuid().brand<"ProgramId">();
export type ProgramId = z.infer<typeof programIdSchema>;

export const customerIdSchema = z.uuid().brand<"CustomerId">();
export type CustomerId = z.infer<typeof customerIdSchema>;

export const cardIdSchema = z.uuid().brand<"CardId">();
export type CardId = z.infer<typeof cardIdSchema>;

export const tagIdSchema = z.uuid().brand<"TagId">();
export type TagId = z.infer<typeof tagIdSchema>;
