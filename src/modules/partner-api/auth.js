import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(String(value)).digest();

/**
 * Compara a chave recebida com a esperada em tempo constante. As duas passam por SHA-256 antes,
 * para que o tamanho da chave recebida não vaze pelo tempo de comparação.
 */
export function isValidApiKey(received, expected) {
  if (typeof received !== 'string' || received === '' || !expected) return false;
  return timingSafeEqual(digest(received), digest(expected));
}

/** Middleware X-Api-Key: ausente/inválida → 401 {"error":"unauthorized"}, antes de qualquer outra validação. */
export function requireApiKey(expectedKey) {
  return (req, res, next) => {
    if (!isValidApiKey(req.get('x-api-key'), expectedKey)) return res.status(401).json({ error: 'unauthorized' });
    next();
  };
}
