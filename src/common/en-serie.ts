const colas = new Map<string, Promise<unknown>>();

/**
 * Ejecuta las tareas de una misma clave de una en una. Para lo que primero consulta y luego
 * guarda: dos peticiones a la vez verían lo mismo y se pisarían.
 */
export function enSerie<T>(clave: string, tarea: () => Promise<T>): Promise<T> {
  const actual = (colas.get(clave) ?? Promise.resolve()).then(tarea);
  const terminada = actual.then(
    () => undefined,
    () => undefined,
  );
  colas.set(clave, terminada);
  void terminada.then(() => {
    if (colas.get(clave) === terminada) colas.delete(clave);
  });
  return actual;
}
