import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { TEST_PASS_TYPE } from "./support/apple";

/*
 * Apple Wallet web service v1 (CLAUDE.md §4.4) against the running app. The successful download
 * and update path (200 / 304) is covered by the sign-up flow, which issues a real pass.
 */
test.skip(({ isMobile }) => isMobile, "API checks run on the desktop project only");

const serial = () => randomBytes(24).toString("base64url");
const device = () => randomBytes(16).toString("hex");

test("registering with a bad or missing token answers 401 and reveals nothing", async ({
  request,
}) => {
  const path = `/v1/devices/${device()}/registrations/${TEST_PASS_TYPE}/${serial()}`;
  const missing = await request.post(path, { data: { pushToken: "abc123" } });
  expect(missing.status()).toBe(401);
  const forged = await request.post(path, {
    data: { pushToken: "abc123" },
    headers: { Authorization: `ApplePass ${randomBytes(32).toString("base64url")}` },
  });
  expect(forged.status()).toBe(401);
  expect(await forged.text()).toBe("");
});

test("an unknown pass type is 404 and malformed segments are 400", async ({ request }) => {
  const other = await request.get(`/v1/passes/pass.someone.else/${serial()}`, {
    headers: { Authorization: "ApplePass abcdefghijklmnop0123" },
  });
  expect(other.status()).toBe(404);
  const bad = await request.get(`/v1/passes/${TEST_PASS_TYPE}/short`);
  expect(bad.status()).toBe(400);
});

test("a pass is only served with its token, and a device with no passes gets 204", async ({
  request,
}) => {
  const pass = await request.get(`/v1/passes/${TEST_PASS_TYPE}/${serial()}`, {
    headers: { Authorization: `ApplePass ${randomBytes(32).toString("base64url")}` },
  });
  expect(pass.status()).toBe(401);
  const serials = await request.get(`/v1/devices/${device()}/registrations/${TEST_PASS_TYPE}`);
  expect(serials.status()).toBe(204);
});

test("device logs are accepted", async ({ request }) => {
  const response = await request.post("/v1/log", { data: { logs: ["Web service error"] } });
  expect(response.status()).toBe(200);
});
