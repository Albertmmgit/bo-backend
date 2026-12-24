const CON_ACENTO: Record<string, string> = {
  a: 'áàâäã',
  e: 'éèêë',
  i: 'íìîï',
  o: 'óòôöõ',
  u: 'úùûü',
  n: 'ñ',
  c: 'ç',
};

/** Sin mayúsculas, acentos ni espacios alrededor. */
export const normalizar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * Patrón GLOB de SQLite que encuentra un texto con o sin mayúsculas y acentos: ni LIKE ni
 * LOWER tienen en cuenta las letras acentuadas. Con `*` a los lados, en cualquier parte.
 */
export const patronGlob = (texto: string): string =>
  [...normalizar(texto)]
    .map((letra) => {
      const variantes = letra + (CON_ACENTO[letra] ?? '');
      const todas = new Set(variantes + variantes.toUpperCase());
      // Entre corchetes, los comodines son letras como las demás
      return todas.size > 1 || '*?['.includes(letra)
        ? `[${[...todas].join('')}]`
        : letra;
    })
    .join('');
