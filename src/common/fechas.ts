/** Las fechas sin hora se guardan como AAAA-MM-DD, en hora local. */
export const fechaLocal = (d: Date): string => {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};

export const hoy = (): string => fechaLocal(new Date());

export const sumarDias = (fecha: string | Date, dias: number): string => {
  // A mediodía, para que los cambios de hora no muevan el día
  const d = new Date(
    typeof fecha === 'string' ? `${fecha.slice(0, 10)}T12:00:00` : fecha,
  );
  d.setDate(d.getDate() + dias);
  return fechaLocal(d);
};

/** Fecha leída directamente de SQLite, donde TypeORM las guarda en UTC sin indicarlo. */
export const deSqlite = (fecha: string): Date =>
  new Date(
    /^\d{4}-\d{2}-\d{2} [\d:.]+$/.test(fecha)
      ? `${fecha.replace(' ', 'T')}Z`
      : fecha,
  );
