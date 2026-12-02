const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'fitcore_auth_token';
const USER_STORAGE_KEY = 'fitcore_auth_user';

const FIELD_LABELS: Record<string, string> = {
  phone: 'Số điện thoại',
  birthday: 'Ngày sinh',
  gender: 'Giới tính',
  full_name: 'Họ tên',
  email: 'Email',
  address: 'Địa chỉ',
  note: 'Ghi chú',
};

export class HttpError extends Error {
  status: number;
  detail?: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
};

type ErrorPayload = {
  detail?: string;
  message?: string;
  non_field_errors?: unknown;
  [key: string]: unknown;
};

type StoredAuthPayload = {
  token?: string;
  authToken?: string;
  accessToken?: string;
};

const toMessageString = (value: unknown): string => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join('; ');
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value);
};

const parseFieldErrors = (payload: ErrorPayload): string[] => {
  return Object.entries(payload)
    .filter(([key, value]) => !['detail', 'message', 'non_field_errors'].includes(key) && value !== undefined && value !== null)
    .map(([field, value]) => {
      const label = FIELD_LABELS[field] || field;
      const text = toMessageString(value);
      const normalizedText = text.trim();
      if (!normalizedText) return '';
      const lowerLabel = label.toLowerCase();
      if (normalizedText.toLowerCase().startsWith(lowerLabel)) {
        return normalizedText;
      }
      return `${label}: ${normalizedText}`;
    })
    .filter(Boolean);
};

const parseErrorMessage = (payload: ErrorPayload): string => {
  if (typeof payload.detail === 'string' && payload.detail.trim()) return payload.detail;
  if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;

  const nonField = payload.non_field_errors;
  if (nonField !== undefined && nonField !== null) {
    const nonFieldMessage = toMessageString(nonField).trim();
    if (nonFieldMessage) return nonFieldMessage;
  }

  const fieldErrors = parseFieldErrors(payload);
  if (fieldErrors.length > 0) return fieldErrors.join('\n');

  return 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.';
};


const clearAuthStorage = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
};

const parseAuthPayload = (raw: string | null): StoredAuthPayload | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as StoredAuthPayload;
  } catch {
    return null;
  }
};

export const getStoredAuthToken = (): string | null => {
  if (typeof window === 'undefined') return null;

  const directToken = localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (directToken && directToken.trim()) {
    return directToken.trim();
  }

  const userPayload = parseAuthPayload(localStorage.getItem(USER_STORAGE_KEY))
    ?? parseAuthPayload(sessionStorage.getItem(USER_STORAGE_KEY));

  const tokenFromUser = userPayload?.token || userPayload?.authToken || userPayload?.accessToken;
  if (typeof tokenFromUser === 'string' && tokenFromUser.trim()) {
    return tokenFromUser.trim();
  }

  return null;
};

export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  const resolvedToken = token || getStoredAuthToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(resolvedToken ? { Authorization: `Token ${resolvedToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = response.status === 403 ? 'Bạn không có quyền truy cập khu vực này.' : 'Không thể thực hiện yêu cầu. Vui lòng thử lại.';
    let detail: string | undefined;
    try {
      const payload = await response.json() as ErrorPayload;
      message = parseErrorMessage(payload);
      detail = message;
    } catch {
      // no-op
    }
    if (response.status === 401) {
      clearAuthStorage();
    }

    throw new HttpError(response.status, message, detail);
  }

  return response.json() as Promise<T>;
}
