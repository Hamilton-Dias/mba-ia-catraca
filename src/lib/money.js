/** Converte "150", "150,00", "150.5" ou "1.234,56" em centavos. Retorna NaN se inválido. */
export function parseReaisToCents(input) {
  let s = String(input ?? '').trim().replace(/^R\$\s*/i, '');
  if (s === '') return Number.NaN;
  if (s.includes(',')) s = s.replaceAll('.', '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return Number.NaN;
  return Math.round(Number(s) * 100);
}

/** 35000 -> "R$ 350,00" */
export function formatCents(cents) {
  const n = Number(cents);
  const reais = Math.floor(Math.abs(n) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centavos = String(Math.abs(n) % 100).padStart(2, '0');
  return `${n < 0 ? '-' : ''}R$ ${reais},${centavos}`;
}

export const centsToInput = (cents) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
