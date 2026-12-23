/** Para @Transform: quita los espacios sobrantes de un texto. */
export const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
