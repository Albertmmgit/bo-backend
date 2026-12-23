import { ValidateIf } from 'class-validator';

/** Se puede omitir, pero no enviar vacío (null): la base de datos no lo admite. */
export const Omitible = () => ValidateIf((_, valor) => valor !== undefined);
