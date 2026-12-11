import { createHmac } from 'node:crypto';

const HASH_LENGTH = 32;
const UNKNOWN_IP = 'unknown';

/** Normaliza la IP: sin espacios, minúsculas, sin corchetes ni prefijo IPv4 mapeado. */
function normalizeIp(ip: string | null | undefined): string {
  let value = (ip ?? '').trim().toLowerCase();
  if (value.startsWith('[') && value.endsWith(']')) {
    value = value.slice(1, -1);
  }
  if (value.startsWith('::ffff:') && value.includes('.')) {
    value = value.slice('::ffff:'.length);
  }
  return value === '' ? UNKNOWN_IP : value;
}

/**
 * HMAC-SHA-256 de la IP normalizada con la sal, primeros 32 caracteres hex.
 * Una IP vacía o ausente se agrupa bajo `unknown`. No registra la IP ni la sal.
 */
export async function hashIp(ip: string | null | undefined, salt: string): Promise<string> {
  return createHmac('sha256', salt).update(normalizeIp(ip)).digest('hex').slice(0, HASH_LENGTH);
}
