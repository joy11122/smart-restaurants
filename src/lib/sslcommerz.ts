export type SslCommerzCredentials = { storeId: string; storePassword: string; sandbox: boolean };
export type SslCommerzValidation = { status?: string; tran_id?: string; val_id?: string; amount?: string; currency?: string; currency_type?: string; risk_level?: string; bank_tran_id?: string; card_type?: string };

const SANDBOX = "https://sandbox.sslcommerz.com";
const LIVE = "https://securepay.sslcommerz.com";

function baseUrl(sandbox: boolean) { return sandbox ? SANDBOX : LIVE; }

export async function initiateSslCommerzPayment(input: {
  credentials: SslCommerzCredentials; tranId: string; amount: number; currency: "BDT";
  customerName: string; customerEmail: string; customerPhone: string; address: string;
  successUrl: string; failUrl: string; cancelUrl: string; ipnUrl: string;
}) {
  const form = new URLSearchParams({
    store_id: input.credentials.storeId,
    store_passwd: input.credentials.storePassword,
    total_amount: input.amount.toFixed(2),
    currency: input.currency,
    tran_id: input.tranId,
    product_category: "restaurant",
    product_name: "Restaurant table bill",
    product_profile: "general",
    shipping_method: "NO",
    num_of_item: "1",
    cus_name: input.customerName.slice(0, 50) || "Restaurant Guest",
    cus_email: input.customerEmail.slice(0, 50),
    cus_phone: input.customerPhone.slice(0, 20),
    cus_add1: input.address.slice(0, 50) || "Bangladesh",
    cus_city: "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    success_url: input.successUrl,
    fail_url: input.failUrl,
    cancel_url: input.cancelUrl,
    ipn_url: input.ipnUrl,
  });
  const response = await fetch(baseUrl(input.credentials.sandbox) + "/gwprocess/v4/api.php", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("SSLCommerz session request failed.");
  const data = await response.json() as { status?: string; failedreason?: string; sessionkey?: string; GatewayPageURL?: string };
  if (data.status !== "SUCCESS" || !data.sessionkey || !data.GatewayPageURL) throw new Error("SSLCommerz could not create a checkout session.");
  const redirect = new URL(data.GatewayPageURL);
  const allowedHosts = input.credentials.sandbox ? ["sandbox.sslcommerz.com"] : ["securepay.sslcommerz.com"];
  if (redirect.protocol !== "https:" || !allowedHosts.includes(redirect.hostname)) throw new Error("SSLCommerz returned an untrusted checkout URL.");
  return { sessionKey: data.sessionkey, gatewayUrl: redirect.toString() };
}

export async function validateSslCommerzPayment(credentials: SslCommerzCredentials, validationId: string) {
  const url = new URL(baseUrl(credentials.sandbox) + "/validator/api/validationserverAPI.php");
  url.searchParams.set("val_id", validationId);
  url.searchParams.set("store_id", credentials.storeId);
  url.searchParams.set("store_passwd", credentials.storePassword);
  url.searchParams.set("format", "json");
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!response.ok) throw new Error("SSLCommerz validation request failed.");
  return await response.json() as SslCommerzValidation;
}
