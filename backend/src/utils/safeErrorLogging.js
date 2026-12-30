const sensitiveName = /(password|passwd|token|secret|key|credential|authorization)/i;

function collectSensitiveValues(value, key, values) {
  if (typeof value === 'string') {
    if (sensitiveName.test(key) && value.length > 0) values.add(value);
    return;
  }
  if (!value || typeof value !== 'object') return;

  for (const [childKey, childValue] of Object.entries(value)) {
    collectSensitiveValues(childValue, childKey, values);
  }
}

function redact(text, values) {
  let result = text;
  for (const value of [...values].sort((a, b) => b.length - a.length)) {
    result = result.split(value).join('[REDACTED]');
  }

  return result
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\b(password|passwd|token|secret|api[_-]?key|private[_-]?key|authorization)\b(\s*[:=]\s*|\s+)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1$2[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{35}\b/g, '[REDACTED]')
    .replace(/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]');
}

export function safeErrorDetails(error, request) {
  const values = new Set();
  collectSensitiveValues(request?.body, 'body', values);
  collectSensitiveValues(request?.headers, 'headers', values);
  const authorization = request?.get?.('authorization') ?? request?.headers?.authorization;
  if (typeof authorization === 'string' && authorization.length > 0) values.add(authorization);

  for (const [name, value] of Object.entries(process.env)) {
    if (sensitiveName.test(name) && value) values.add(value);
  }

  const safeText = (value) => typeof value === 'string' ? redact(value, values) : value;
  return {
    name: safeText(error?.name ?? 'Error'),
    code: typeof error?.code === 'string' ? safeText(error.code) : undefined,
    message: safeText(typeof error?.message === 'string' ? error.message : String(error)),
    stack: safeText(error?.stack)
  };
}
