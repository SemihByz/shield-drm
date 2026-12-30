export interface User {
  id: string;
  email: string;
  full_name: string;
  api_key: string;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  seller_id: string;
  name: string;
  description: string | null;
  slug_prefix: string;
  original_filename: string | null;
  file_size_bytes: number;
  max_devices: number;
  max_ips: number;
  created_at: string;
}

export interface Activation {
  id: string;
  hwid_fingerprint: string;
  ip_address: string;
  device_label: string | null;
  first_activated_at: string;
  last_seen_at: string;
}

export interface License {
  id: string;
  product_id: string;
  license_key: string;
  customer_name: string;
  customer_email: string;
  status: "active" | "revoked" | "expired" | string;
  email_status: "pending" | "sent" | "failed" | "skipped" | string;
  email_error: string | null;
  delivery_url: string | null;
  expires_at: string | null;
  created_at: string;
  activations: Activation[];
}

export interface DeliveryInfo {
  product_id: string;
  product_name: string;
  product_description: string | null;
  has_pdf: boolean;
  original_filename: string | null;
  license_key: string;
  customer_name: string;
  customer_email: string;
  status: string;
  active_devices: number;
  max_devices: number;
  expires_at: string | null;
}

export interface LicenseVerifyResponse {
  valid: boolean;
  status: string;
  license_key: string;
  product_id: string;
  customer_name: string;
  expires_at: string | null;
  active_devices: number;
  max_devices: number;
  device_bound: boolean | null;
  message: string;
}

export interface LicenseActivateResponse {
  activated: boolean;
  license_key: string;
  product_id: string;
  hwid_fingerprint: string;
  ip_address: string;
  active_devices: number;
  max_devices: number;
  active_ips: number;
  max_ips: number;
  message: string;
}

export interface DownloadLog {
  id: string;
  license_id: string;
  product_id: string;
  ip_address: string;
  user_agent: string | null;
  forensic_hash: string;
  downloaded_at: string;
}

export interface ForensicInspectResponse {
  detected: boolean;
  detection_method?:
    | "metadata_and_steganography"
    | "metadata_only"
    | "steganography_only"
    | string
    | null;
  layer1_metadata_present?: boolean;
  layer2_steganography_present?: boolean;
  metadata_stripped?: boolean;
  stego_license_id?: string | null;
  forensic_hash: string | null;
  payload: {
    license_id?: string;
    license_key?: string;
    product_id?: string;
    product_name?: string;
    customer_name?: string;
    customer_email?: string;
    license_status?: string;
    ip_address?: string;
    downloaded_at?: string;
    recovery_source?: string;
    [key: string]: unknown;
  } | null;
  message: string;
}
