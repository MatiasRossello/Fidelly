import "server-only";
import type { Job, JobQueue } from "@fidelly/domain";
import { z } from "zod";
import { inngest } from "./client";

const jobSchema = z.object({
  name: z.string().regex(/^[a-z]+(\/[a-z-]+)+$/),
  data: z.record(z.string(), z.unknown()),
});

/** JobQueue port backed by Inngest events. Callers never wait for the job itself. */
export class InngestJobQueue implements JobQueue {
  async enqueue(job: Job): Promise<void> {
    const { name, data } = jobSchema.parse(job);
    await inngest.send({ name, data });
  }
}
