/** Título de las tarjetas: «OR: » y el número de la orden de reparación. */
export const TITULO_OR = /^OR: [\p{L}\d][\p{L}\d./-]{0,29}$/u;

/** Para @Transform: admite «12345», «or 12345» u «O/R:12345» y lo deja en «OR: 12345». */
export const comoTituloOr = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const numero = value.trim().replace(/^o\/?r(?=[\s:.\d-]|$)[\s:.-]*/i, '');
  return numero && `OR: ${numero}`;
};
