import type { Enrollment, EnrollmentRepository, JoinCode, SignupBranch } from "../../src";

/** Test double for EnrollmentRepository: branches by join code, enrollments in memory. */
export class InMemoryEnrollmentRepository implements EnrollmentRepository {
  readonly branches = new Map<string, SignupBranch>();
  readonly enrollments: Enrollment[] = [];
  /** Simulates the program being archived between loading the page and sending the form. */
  programUnavailable = false;

  addBranch(joinCode: string, signup: SignupBranch): void {
    this.branches.set(joinCode, signup);
  }

  findSignupBranch(joinCode: JoinCode): Promise<SignupBranch | null> {
    return Promise.resolve(this.branches.get(joinCode) ?? null);
  }

  enroll(enrollment: Enrollment): Promise<"issued" | "existing" | "program_unavailable"> {
    if (this.programUnavailable) return Promise.resolve("program_unavailable");
    const taken = this.enrollments.some(
      (stored) =>
        stored.customer.branchId === enrollment.customer.branchId &&
        stored.customer.email === enrollment.customer.email,
    );
    if (taken) return Promise.resolve("existing");
    this.enrollments.push(enrollment);
    return Promise.resolve("issued");
  }
}
