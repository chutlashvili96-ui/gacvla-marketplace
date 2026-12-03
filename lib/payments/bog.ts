import "server-only";

const tokenUrl = process.env.BOG_TOKEN_URL ?? "https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token";
const apiUrl = (process.env.BOG_API_URL ?? "https://api.bog.ge").replace(/\/$/, "");

export class BogPaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BogPaymentError";
  }
}

function getCredentials() {
  const clientId = process.env.BOG_CLIENT_ID;
  const clientSecret = process.env.BOG_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new BogPaymentError("Bank of Georgia payment credentials are missing");
  return { clientId, clientSecret };
}

export async function getBogAccessToken() {
  const { clientId, clientSecret } = getCredentials();
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    cache: "no-store",
  });
  if (!response.ok) throw new BogPaymentError(`Bank of Georgia auth failed (${response.status})`);
  const data = await response.json() as { access_token?: string };
  if (!data.access_token) throw new BogPaymentError("Bank of Georgia did not return an access token");
  return data.access_token;
}

export async function createBogSplitOrder(input: {
  accessToken: string;
  orderId: string;
  idempotencyKey: string;
  amountGel: number;
  listingId: string;
  title: string;
  sellerIban: string;
  origin: string;
}) {
  const response = await fetch(`${apiUrl}/payments/v1/ecommerce/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
      "Accept-Language": "ka",
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      callback_url: `${input.origin}/api/payments/bog/callback`,
      external_order_id: input.orderId,
      capture: "automatic",
      // Order lifetime in minutes (BOG default 15). Keep below market_orders.expires_at (40 min, migration 0006).
      ttl: 30,
      payment_method: ["card"],
      purchase_units: {
        currency: "GEL",
        total_amount: input.amountGel,
        basket: [{
          product_id: input.listingId,
          description: input.title.slice(0, 120),
          quantity: 1,
          unit_price: input.amountGel,
          total_price: input.amountGel,
        }],
      },
      redirect_urls: {
        success: `${input.origin}/account?payment=checking`,
        fail: `${input.origin}/account?payment=failed`,
      },
      config: {
        split: {
          split_payments: [{
            iban: input.sellerIban,
            amount: input.amountGel,
            description: "Marketplace sale",
          }],
        },
      },
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new BogPaymentError(`Bank of Georgia order request failed (${response.status})`);
  const data = await response.json() as { id?: string; _links?: { redirect?: { href?: string } } };
  if (!data.id || !data._links?.redirect?.href) throw new BogPaymentError("Bank of Georgia returned an incomplete payment order");
  return { providerOrderId: data.id, redirectUrl: data._links.redirect.href };
}

export async function getBogPaymentDetails(accessToken: string, providerOrderId: string) {
  const response = await fetch(`${apiUrl}/payments/v1/receipt/${encodeURIComponent(providerOrderId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new BogPaymentError(`Bank of Georgia payment lookup failed (${response.status})`);
  return await response.json() as {
    order_id?: string;
    external_order_id?: string;
    order_status?: { key?: string };
    purchase_units?: { request_amount?: string; transfer_amount?: string; refund_amount?: string; currency_code?: string };
    split?: { split_status?: string } | null;
  };
}

export const bogCallbackPublicKey = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu4RUyAw3+CdkS3ZNILQh
zHI9Hemo+vKB9U2BSabppkKjzjjkf+0Sm76hSMiu/HFtYhqWOESryoCDJoqffY0Q
1VNt25aTxbj068QNUtnxQ7KQVLA+pG0smf+EBWlS1vBEAFbIas9d8c9b9sSEkTrr
TYQ90WIM8bGB6S/KLVoT1a7SnzabjoLc5Qf/SLDG5fu8dH8zckyeYKdRKSBJKvhx
tcBuHV4f7qsynQT+f2UYbESX/TLHwT5qFWZDHZ0YUOUIvb8n7JujVSGZO9/+ll/g
4ZIWhC1MlJgPObDwRkRd8NFOopgxMcMsDIZIoLbWKhHVq67hdbwpAq9K9WMmEhPn
PwIDAQAB
-----END PUBLIC KEY-----`;
