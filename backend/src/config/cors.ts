import type { CorsOptions } from 'cors';

const parseAllowedOrigins = (): string[] | null => {
  const raw = process.env.CORS_ORIGINS || process.env.ALLOWED_ORIGINS || '';
  const list = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length > 0 ? list : null;
};

const createCorsOptions = (): CorsOptions => {
  const allowedOrigins = parseAllowedOrigins();
  return {
    credentials: true,
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      // Allow non-browser requests (no Origin header) and when no allowlist is configured.
      if (!origin || !allowedOrigins) {
        return callback(null, true);
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  };
};

export { createCorsOptions };
