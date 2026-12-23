import { AvisoResuelta, Mencion } from './interfaces';

export interface Etiquetado extends Mencion {
  /** Nombres de quienes le han mencionado. */
  por: string[];
}

/** Personas mencionadas en los comentarios, sin repetir. */
export const etiquetadosEn = (
  comentarios: { autor: string; menciones?: Mencion[] | null }[],
): Etiquetado[] => {
  const personas = new Map<string, Etiquetado>();
  for (const { autor, menciones } of comentarios) {
    for (const { id, nombre } of menciones ?? []) {
      const persona = personas.get(id) ?? { id, nombre, por: [] };
      if (!persona.por.includes(autor)) persona.por.push(autor);
      personas.set(id, persona);
    }
  }
  return [...personas.values()];
};

/**
 * El aviso deja de valer si después se menciona a alguien que no sea de los avisados:
 * es que backoffice vuelve a pedir que se resuelva.
 */
export const avisoVigente = (
  aviso: AvisoResuelta | null | undefined,
  comentarios: { fecha: Date; menciones?: Mencion[] | null }[],
): AvisoResuelta | null =>
  aviso &&
  !comentarios.some(
    (c) =>
      c.fecha > new Date(aviso.fecha) &&
      c.menciones?.some((m) => !aviso.avisados.includes(m.id)),
  )
    ? aviso
    : null;
