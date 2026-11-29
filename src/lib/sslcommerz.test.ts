import { afterEach, describe, expect, it, vi } from "vitest";
import { initiateSslCommerzPayment, validateSslCommerzPayment } from "@/lib/sslcommerz";

const credentials = { storeId: "test-store", storePassword: "test-password", sandbox: true };
const input = {
  credentials, tranId: "SRTEST123456789012", amount: 125.5, currency: "BDT" as const,
  customerName: "Restaurant", customerEmail: "billing@example.com", customerPhone: "01700000000",
  address: "Dhaka, Bangladesh", successUrl: "https://app.example.com/payment/return?status=success",
  failUrl: "https://app.example.com/payment/return?status=failed",
  cancelUrl: "https://app.example.com/payment/return?status=cancelled",
  ipnUrl: "https://app.example.com/api/webhooks/sslcommerz",
};

afterEach(() => vi.unstubAllGlobals());

describe("SSLCommerz adapter", () => {
  it("creates a hosted checkout session and validates the returned host", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      status: "SUCCESS", sessionkey: "gateway-session", GatewayPageURL: "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?SESSIONKEY=abc",
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await initiateSslCommerzPayment(input);
    expect(result).toEqual({ sessionKey: "gateway-session", gatewayUrl: "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?SESSIONKEY=abc" });
    const body = String(fetchMock.mock.calls[0][1]?.body);
    expect(body).toContain("total_amount=125.50");
    expect(body).toContain("currency=BDT");
  });

  it("rejects an untrusted provider redirect", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      status: "SUCCESS", sessionkey: "gateway-session", GatewayPageURL: "https://evil.example/steal",
    }), { status: 200 })));
    await expect(initiateSslCommerzPayment(input)).rejects.toThrow(/untrusted checkout URL/);
  });

  it("validates transactions only through the server-side validation endpoint", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      status: "VALID", tran_id: input.tranId, amount: "125.50", currency: "BDT", currency_type: "BDT", risk_level: "0",
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await validateSslCommerzPayment(credentials, "validation-id");
    expect(result.status).toBe("VALID");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/validator/api/validationserverAPI.php");
  });
});
