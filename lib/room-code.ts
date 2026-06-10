/**
 * Alfabeto do código de sala — EXATO conforme project-profile (`A-HJ-NP-Z2-9`).
 *
 * Exclui caracteres ambíguos para evitar erro de digitação ao compartilhar
 * o código verbalmente ou por mensagem:
 *  - `0` e `O` (zero vs. ó)
 *  - `1` e `I` (um vs. i maiúsculo)
 *  - removidos também os que poderiam confundir na sequência: nenhum outro.
 *
 * Resultado: 24 letras + 8 dígitos = 32 símbolos.
 *   Letras: A B C D E F G H | J K L M N | P Q R S T U V W X Y Z  (sem I, O)
 *   Dígitos: 2 3 4 5 6 7 8 9                                     (sem 0, 1)
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Comprimento fixo do código de sala. */
export const ROOM_CODE_LENGTH = 6;

/** Regex de validação derivada do alfabeto — case-sensitive (só maiúsculas/dígitos permitidos). */
const ROOM_CODE_REGEX = new RegExp(
  `^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`,
);

/**
 * Sorteia um índice uniforme em [0, max) usando a Web Crypto API
 * (`crypto.getRandomValues`, não `Math.random`), disponível tanto no Node 18+
 * quanto no browser — assim o módulo é isomórfico e não puxa `node:crypto`
 * para o bundle do client.
 *
 * Usa rejection sampling para eliminar o viés de módulo: descarta bytes na
 * "cauda" que não cabe num múltiplo exato de `max`.
 */
function randomIndex(max: number): number {
  const limit = Math.floor(256 / max) * max;
  const buf = new Uint8Array(1);
  let byte: number;
  do {
    crypto.getRandomValues(buf);
    byte = buf[0]!;
  } while (byte >= limit);
  return byte % max;
}

/**
 * Gera um código de sala de 6 caracteres com aleatoriedade criptográfica,
 * uniforme e sem viés de módulo (ver `randomIndex`).
 */
export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[randomIndex(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * Valida um código de sala: 6 caracteres, todos pertencentes ao alfabeto.
 * Rejeita comprimento errado, caracteres ambíguos/fora do alfabeto e minúsculas.
 */
export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code);
}
