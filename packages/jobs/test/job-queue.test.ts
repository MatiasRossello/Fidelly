import { describe, expect, it } from "vitest";
import { InngestJobQueue } from "../src/job-queue";

describe("InngestJobQueue", () => {
  it("rejects malformed jobs before sending anything", async () => {
    const queue = new InngestJobQueue();
    await expect(queue.enqueue({ name: "Not A Name", data: {} })).rejects.toThrow();
    await expect(queue.enqueue({ name: "system/ping", data: "x" })).rejects.toThrow();
  });
});
