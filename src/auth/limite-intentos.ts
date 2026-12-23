import { HttpException, HttpStatus } from '@nestjs/common';

const VENTANA_MS = 15 * 60_000;

/** Cuántas veces se puede intentar algo cada 15 minutos. Se guarda en memoria. */
export class LimiteIntentos {
  private readonly intentos = new Map<string, { n: number; hasta: number }>();

  constructor(private readonly maximo: number) {}

  /** Se cuenta antes de comprobar nada, para que no se cuelen muchos intentos a la vez. */
  contar(clave: string): void {
    const ahora = Date.now();
    if (this.intentos.size > 10_000) {
      for (const [c, { hasta }] of this.intentos) {
        if (hasta <= ahora) this.intentos.delete(c);
      }
    }
    let actual = this.intentos.get(clave);
    if (!actual || actual.hasta <= ahora) {
      actual = { n: 0, hasta: ahora + VENTANA_MS };
      this.intentos.set(clave, actual);
    }
    if (actual.n >= this.maximo) {
      const minutos = Math.ceil((actual.hasta - ahora) / 60_000);
      throw new HttpException(
        `Demasiados intentos. Vuelve a probar dentro de ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    actual.n++;
  }

  /** El último intento ha sido correcto y no cuenta. */
  descontar(clave: string): void {
    const actual = this.intentos.get(clave);
    if (actual?.n) actual.n--;
  }

  olvidar(clave: string): void {
    this.intentos.delete(clave);
  }
}
