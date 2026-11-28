import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import env from "../../src/config/env.js";
import { getStatus, createSnapTransaction, verifySignature } from "../../src/services/midtrans.service.js";

afterEach(() => vi.unstubAllGlobals());
const respond = (status, body) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: status < 400, status, json: async () => body }))
  );

describe("Midtrans status transport and provider codes", () => {
  it("uses Midtrans default Snap expiry so the sandbox page opens normally", async () => {
    respond(201, { token: "snap-token", redirect_url: "https://app.sandbox.midtrans.com/test" });
    await createSnapTransaction({ orderId: "TEST-EXPIRY", amount: 10000, expiryDurationMinutes: 60 });
    const payload = JSON.parse(fetch.mock.calls[0][1].body);
    expect(payload).not.toHaveProperty("page_expiry");
    expect(payload).not.toHaveProperty("expiry");
  });
  it("accepts the matching pending transaction", async () => {
    respond(200, { status_code: "201", order_id: "TEST-1", transaction_status: "pending" });
    await expect(getStatus("TEST-1")).resolves.toMatchObject({ transaction_status: "pending" });
  });
  it("accepts provider code 407 as an expired transaction", async () => {
    respond(200, { status_code: "407", order_id: "TEST-1", transaction_status: "expire" });
    await expect(getStatus("TEST-1")).resolves.toMatchObject({ transaction_status: "expire" });
  });
  it("rejects provider code 407 without a matching expired transaction", async () => {
    respond(200, { status_code: "407", status_message: "Expired transaction" });
    await expect(getStatus("TEST-1")).rejects.toMatchObject({ code: "MIDTRANS_GATEWAY_ERROR" });
  });
  it.each([200, 404])(
    "maps provider 404 carried by HTTP %s to PAYMENT_NOT_FOUND",
    async (httpStatus) => {
      respond(httpStatus, { status_code: "404", status_message: "Transaction doesn't exist" });
      await expect(getStatus("TEST-1")).rejects.toMatchObject({
        statusCode: 404,
        code: "PAYMENT_NOT_FOUND",
      });
    }
  );
  it("rejects a provider authentication error carried by HTTP 200", async () => {
    respond(200, { status_code: "401", status_message: "Access denied" });
    await expect(getStatus("TEST-1")).rejects.toMatchObject({
      statusCode: 502,
      code: "MIDTRANS_GATEWAY_ERROR",
    });
  });
  it("rejects a different transaction in the status response", async () => {
    respond(200, { status_code: "200", order_id: "OTHER", transaction_status: "settlement" });
    await expect(getStatus("TEST-1")).rejects.toMatchObject({ code: "MIDTRANS_GATEWAY_ERROR" });
  });
  it("rejects a malformed status response", async () => {
    respond(200, {});
    await expect(getStatus("TEST-1")).rejects.toMatchObject({ code: "MIDTRANS_GATEWAY_ERROR" });
  });
  it("verifies Midtrans signatures with the new Signature Secret Key", () => {
    const previous = env.MIDTRANS_SIGNATURE_SECRET_KEY;
    env.MIDTRANS_SIGNATURE_SECRET_KEY = "sandbox-signature-secret-test";
    try {
      const fields = { orderId: "TEST-1", statusCode: "407", grossAmount: "10000.00" };
      const signatureKey = crypto.createHash("sha512")
        .update(`${fields.orderId}${fields.statusCode}${fields.grossAmount}${env.MIDTRANS_SIGNATURE_SECRET_KEY}`)
        .digest("hex");
      expect(verifySignature({ ...fields, signatureKey })).toBe(true);
      expect(verifySignature({ ...fields, signatureKey: "f".repeat(128) })).toBe(false);
    } finally {
      env.MIDTRANS_SIGNATURE_SECRET_KEY = previous;
    }
  });
});
