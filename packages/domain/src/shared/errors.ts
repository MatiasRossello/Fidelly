/**
 * Typed business error. `code` is stable and machine-readable: the UI maps it to a
 * translated message, so errors never carry user-facing text.
 */
export interface DomainError<Code extends string> {
  readonly code: Code;
}

export function domainError<Code extends string>(code: Code): DomainError<Code> {
  return { code };
}
