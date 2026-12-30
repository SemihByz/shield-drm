import type {
  DeliveryInfo,
  DownloadLog,
  ForensicInspectResponse,
  License,
  LicenseActivateResponse,
  LicenseVerifyResponse,
  Product,
  User,
} from "@/types";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

export const API_ROOT = API_BASE.replace(/\/api\/v1\/?$/, "");

const TOKEN_STORAGE_KEY = "shielddrm_token";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export function clearToken(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authRequired = true
): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (authRequired) {
    const token = getToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text || res.statusText };
  }

  if (!res.ok) {
    if (
      authRequired &&
      res.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.includes("/login")
    ) {
      clearToken();
      window.location.replace(`${BASE_PATH}/login/`);
    }
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : JSON.stringify(data.detail || data);
    throw new ApiError(res.status, detail);
  }

  return data as T;
}

export const api = {
  // Auth
  register: (payload: { email: string; password: string; full_name: string }) =>
    request<User>(
      "/auth/register",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  login: (payload: { email: string; password: string }) =>
    request<{ access_token: string; token_type: string }>(
      "/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  demoLogin: () =>
    request<{ access_token: string; token_type: string }>(
      "/auth/demo-login",
      { method: "POST" },
      false
    ),

  healthCheck: async (): Promise<boolean> => {
    try {
      const res = await fetch(`${API_ROOT}/health`, { method: "GET" });
      return res.ok;
    } catch {
      return false;
    }
  },

  getMe: () => request<User>("/auth/me"),

  // Products
  listProducts: () => request<Product[]>("/products"),

  createProduct: (payload: {
    name: string;
    description?: string;
    slug_prefix: string;
    max_devices: number;
    max_ips: number;
  }) =>
    request<Product>("/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadProductPdf: (productId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<Product>(`/products/${productId}/upload`, {
      method: "POST",
      body: formData,
    });
  },

  deleteProduct: (productId: string) =>
    request<void>(`/products/${productId}`, { method: "DELETE" }),

  // Licenses (Seller)
  listLicenses: (productId?: string) => {
    const query = productId ? `?product_id=${encodeURIComponent(productId)}` : "";
    return request<License[]>(`/licenses${query}`);
  },

  createLicense: (payload: {
    product_id: string;
    customer_name: string;
    customer_email: string;
    expires_at?: string | null;
    send_email?: boolean;
    attach_pdf?: boolean;
  }) =>
    request<License>("/licenses", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resendLicenseEmail: (licenseId: string, attachPdf = false) =>
    request<License>(`/licenses/${licenseId}/resend-email`, {
      method: "POST",
      body: JSON.stringify({ attach_pdf: attachPdf }),
    }),

  revokeLicense: (licenseId: string) =>
    request<License>(`/licenses/${licenseId}/revoke`, { method: "POST" }),

  removeActivation: (licenseId: string, activationId: string) =>
    request<void>(`/licenses/${licenseId}/activations/${activationId}`, {
      method: "DELETE",
    }),

  // Public Client Licensing API
  verifyLicense: (payload: {
    license_key: string;
    hwid_fingerprint?: string;
  }) =>
    request<LicenseVerifyResponse>(
      "/licenses/verify",
      { method: "POST", body: JSON.stringify(payload) },
      false
    ),

  activateLicense: (
    payload: {
      license_key: string;
      hwid_fingerprint: string;
      device_label?: string;
      ip_address?: string;
    },
    apiKey?: string
  ) => {
    const headers: Record<string, string> = {};
    if (apiKey && apiKey.trim()) {
      headers["X-API-Key"] = apiKey.trim();
    }
    return request<LicenseActivateResponse>(
      "/licenses/activate",
      { method: "POST", headers, body: JSON.stringify(payload) },
      false
    );
  },

  // Downloads & Forensics
  listDownloadLogs: (productId?: string) => {
    const query = productId ? `?product_id=${encodeURIComponent(productId)}` : "";
    return request<DownloadLog[]>(`/downloads/logs${query}`);
  },

  inspectLeakedPdf: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<ForensicInspectResponse>("/downloads/inspect", {
      method: "POST",
      body: formData,
    });
  },

  downloadWatermarkedPdf: async (
    productId: string,
    licenseKey: string
  ): Promise<{ blob: Blob; filename: string; forensicRef: string | null }> => {
    const url = `${API_BASE}/products/${encodeURIComponent(
      productId
    )}/download?license_key=${encodeURIComponent(licenseKey)}`;

    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      const text = await res.text();
      let detail = res.statusText;
      try {
        const parsed = JSON.parse(text);
        detail = parsed.detail || detail;
      } catch {
        if (text) detail = text;
      }
      throw new ApiError(res.status, detail);
    }

    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : "watermarked-product.pdf";
    const forensicRef = res.headers.get("X-Forensic-Ref");
    const blob = await res.blob();
    return { blob, filename, forensicRef };
  },

  // Customer Delivery Portal
  getDeliveryInfo: (token: string) =>
    request<DeliveryInfo>(
      `/delivery/${encodeURIComponent(token)}/info`,
      { method: "GET" },
      false
    ),

  downloadDeliveryPdf: async (
    token: string
  ): Promise<{ blob: Blob; filename: string; forensicRef: string | null }> => {
    const url = `${API_BASE}/delivery/${encodeURIComponent(token)}/download`;
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      const text = await res.text();
      let detail = res.statusText;
      try {
        const parsed = JSON.parse(text);
        detail = parsed.detail || detail;
      } catch {
        if (text) detail = text;
      }
      throw new ApiError(res.status, detail);
    }

    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : "licensed-product.pdf";
    const forensicRef = res.headers.get("X-Forensic-Ref");
    const blob = await res.blob();
    return { blob, filename, forensicRef };
  },
};
