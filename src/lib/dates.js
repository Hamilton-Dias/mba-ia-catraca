// O produto opera em America/Sao_Paulo (UTC−03:00, sem horário de verão desde 2019).
const OFFSET_MIN = -180;
const OFFSET_STR = '-03:00';

/** "2027-01-15T21:00" (datetime-local, horário de Brasília) -> Date. Inválido -> null. */
export function parseLocalDateTime(input) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(input ?? '').trim());
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}${OFFSET_STR}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function shifted(date) {
  return new Date(new Date(date).getTime() + OFFSET_MIN * 60_000);
}

const pad = (n) => String(n).padStart(2, '0');

/** Date -> "2027-01-15T21:00:00-03:00" (formato do contrato da API). */
export function toApiDateTime(date) {
  const s = shifted(date);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}T${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}:${pad(s.getUTCSeconds())}${OFFSET_STR}`;
}

/** Date -> "2027-01-15T21:00" (valor de <input type="datetime-local">). */
export function toInputDateTime(date) {
  return toApiDateTime(date).slice(0, 16);
}

/** Date -> "15/01/2027 21:00" */
export function formatDateTime(date) {
  const s = shifted(date);
  return `${pad(s.getUTCDate())}/${pad(s.getUTCMonth() + 1)}/${s.getUTCFullYear()} ${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`;
}
