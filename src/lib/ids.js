import { randomBytes, randomInt } from 'node:crypto';

const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
// Sem 0/O/1/I para códigos lidos em voz alta na porta do evento.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function pick(alphabet, length) {
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export const newId = (prefix) => `${prefix}_${pick(ID_ALPHABET, 10)}`;
export const newTicketCode = () => pick(CODE_ALPHABET, 8);
export const newToken = () => randomBytes(32).toString('hex');
