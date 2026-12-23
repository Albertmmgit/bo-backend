import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { fechaLocal, hoy, sumarDias } from '../common/fechas';
import {
  AccionAutomatica,
  Disparador,
  RESPONSABLE,
} from '../common/interfaces';
import {
  AutomatizacionAplicadaEntity,
  AutomatizacionEntity,
  EtiquetaEntity,
  TableroEntity,
  TarjetaEntity,
  UsuarioEntity,
} from '../database/entities';
import {
  AsignacionService,
  AUTOR_AUTOMATICO,
  Autor,
} from '../tarjetas/asignacion.service';
import { EstanciasService } from '../tarjetas/estancias.service';
import { HistorialService } from '../tarjetas/historial.service';
import { TareasService } from '../tareas/tareas.service';

const CADA_MINUTO_MS = 60_000;

/** Una tarjeta a la que se están aplicando las reglas. */
interface Contexto {
  tarjeta: TarjetaEntity;
  tablero: TableroEntity;
  regla: AutomatizacionEntity;
  /** Cambios de la tarjeta, que se guardan juntos al final. */
  cambios: Partial<TarjetaEntity>;
  /** Avisos y tareas, que se envían después de guardar. */
  despues: (() => Promise<void>)[];
}

const mismoTexto = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Aplica las reglas de un tablero cuando pasa algo con una tarjeta. Lo que cambia una regla
 * no dispara otras, así que no pueden encadenarse ni entrar en bucle.
 */
@Injectable()
export class MotorReglasService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(MotorReglasService.name);
  private intervalo?: NodeJS.Timeout;

  constructor(
    @InjectRepository(AutomatizacionEntity)
    private readonly reglaRepo: Repository<AutomatizacionEntity>,
    @InjectRepository(AutomatizacionAplicadaEntity)
    private readonly aplicadaRepo: Repository<AutomatizacionAplicadaEntity>,
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    @InjectRepository(EtiquetaEntity)
    private readonly etiquetaRepo: Repository<EtiquetaEntity>,
    private readonly asignacionService: AsignacionService,
    private readonly historialService: HistorialService,
    private readonly estanciasService: EstanciasService,
    private readonly tareasService: TareasService,
  ) {}

  onApplicationBootstrap() {
    this.intervalo = setInterval(() => void this.revisar(), CADA_MINUTO_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.intervalo);
  }

  /** Un fallo en las reglas no debe impedir el cambio que las ha provocado. */
  async aplicar(
    tarjetaId: string,
    sucesos: Disparador[],
    autor: Autor = AUTOR_AUTOMATICO,
  ): Promise<void> {
    try {
      const tarjeta = await this.buscarTarjeta(tarjetaId);
      const tablero = tarjeta?.columna?.tablero;
      if (!tarjeta || !tablero) return;

      const reglas = (
        await this.reglaRepo.find({
          // Las del tablero general valen para todos los de su sección
          where: [
            { tableroId: tablero.id, activa: true },
            { tablero: { general: true, tipo: tablero.tipo }, activa: true },
          ],
          loadEagerRelations: false,
          order: { fechaCreacion: 'ASC', id: 'ASC' },
        })
      ).filter((r) => sucesos.includes(r.disparador) && cumple(r, tarjeta));

      for (const regla of reglas) {
        await this.aplicarRegla(regla, tarjeta, tablero, autor);
      }
    } catch (err) {
      this.logger.error(
        `No se han podido aplicar las automatizaciones a ${tarjetaId}: ${(err as Error).message}`,
      );
    }
  }

  private async revisar(): Promise<void> {
    await this.revisarCargadas();
    await this.revisarTiempos();
  }

  /** Reglas que no dependen de un cambio, sino de que pase el tiempo. */
  async revisarTiempos(): Promise<void> {
    try {
      await this.estanciasService.actualizar();

      const reglas = await this.reglaRepo.find({
        where: {
          activa: true,
          disparador: In(['dias_en_columna', 'plazo_vencido']),
        },
        relations: { tablero: true },
        loadEagerRelations: false,
        order: { fechaCreacion: 'ASC', id: 'ASC' },
      });
      // Se buscan todas antes de aplicar ninguna: una podría cambiar lo que cumple otra
      const pendientes: {
        regla: AutomatizacionEntity;
        tarjetaId: string;
        clave: string;
      }[] = [];
      for (const regla of reglas) {
        for (const cumplida of await this.buscarCumplidas(regla)) {
          pendientes.push({ regla, ...cumplida });
        }
      }
      for (const { regla, tarjetaId, clave } of pendientes) {
        await this.aplicarUnaVez(regla, tarjetaId, clave);
      }
    } catch (err) {
      this.logger.error(
        `No se han podido revisar las reglas por tiempo: ${(err as Error).message}`,
      );
    }
  }

  /** Tarjetas que cumplen una regla por tiempo y a las que aún no se ha aplicado. */
  private async buscarCumplidas(
    regla: AutomatizacionEntity,
  ): Promise<{ tarjetaId: string; clave: string }[]> {
    const cumplidas =
      regla.disparador === 'dias_en_columna'
        ? (await this.estanciasService.enColumna(regla.columnaId!))
            .filter((e) => sumarDias(fechaLocal(e.desde), regla.dias!) <= hoy())
            .map((e) => ({
              tarjetaId: e.tarjetaId,
              clave: `${regla.dias}:${e.desde.toISOString()}`,
            }))
        : (
            await this.tarjetaRepo.find({
              select: { id: true, fechaLimite: true },
              where: {
                archivada: false,
                columna: {
                  tablero: regla.tablero!.general
                    ? { tipo: regla.tablero!.tipo }
                    : { id: regla.tableroId },
                },
                fechaLimite: LessThan(hoy()),
              },
              loadEagerRelations: false,
            })
          ).map((t) => ({ tarjetaId: t.id, clave: t.fechaLimite! }));

    const aplicadas = new Set(
      (await this.aplicadaRepo.findBy({ reglaId: regla.id })).map(
        (a) => `${a.tarjetaId} ${a.clave}`,
      ),
    );
    return cumplidas.filter((c) => !aplicadas.has(`${c.tarjetaId} ${c.clave}`));
  }

  private async aplicarUnaVez(
    regla: AutomatizacionEntity,
    tarjetaId: string,
    clave: string,
  ): Promise<void> {
    try {
      const tarjeta = await this.buscarTarjeta(tarjetaId);
      if (!tarjeta?.columna) return;
      // Antes de aplicarla, para no repetirla cada minuto si algo falla
      await this.aplicadaRepo.insert({
        reglaId: regla.id,
        tarjetaId,
        clave,
        fecha: new Date(),
      });
      await this.aplicarRegla(
        regla,
        tarjeta,
        tarjeta.columna.tablero,
        AUTOR_AUTOMATICO,
      );
    } catch (err) {
      this.logger.error(
        `No se ha podido aplicar la regla ${regla.id} a ${tarjetaId}: ${(err as Error).message}`,
      );
    }
  }

  private buscarTarjeta(id: string): Promise<TarjetaEntity | null> {
    return this.tarjetaRepo.findOne({
      where: { id },
      relations: { columna: { tablero: true } },
      loadEagerRelations: false,
    });
  }

  /** Las tarjetas cargadas directamente en la base de datos no pasan por la aplicación. */
  async revisarCargadas(): Promise<void> {
    try {
      const nuevas = await this.tarjetaRepo.find({
        select: { id: true, incidencia: true },
        where: { reglasAplicadas: false, archivada: false },
        loadEagerRelations: false,
      });
      for (const { id, incidencia } of nuevas) {
        // Antes de aplicarlas, para no repetirlas si algo falla
        await this.tarjetaRepo.update(id, { reglasAplicadas: true });
        await this.aplicar(id, sucesosAlCrear(incidencia));
      }
    } catch (err) {
      this.logger.error(
        `No se han podido revisar las tarjetas nuevas: ${(err as Error).message}`,
      );
    }
  }

  private async aplicarRegla(
    regla: AutomatizacionEntity,
    tarjeta: TarjetaEntity,
    tablero: TableroEntity,
    autor: Autor,
  ): Promise<void> {
    const ctx: Contexto = { tarjeta, tablero, regla, cambios: {}, despues: [] };
    const hecho: string[] = [];
    for (const accion of regla.acciones) {
      const texto = await this.ejecutar(accion, ctx, autor);
      if (texto) hecho.push(texto);
    }

    if (Object.keys(ctx.cambios).length) {
      await this.tarjetaRepo.update(tarjeta.id, ctx.cambios);
    }
    const motivo = this.motivoDe(regla, tarjeta);
    for (const texto of hecho) {
      await this.historialService.anotar(tarjeta.id, texto, motivo, true);
    }
    for (const enviar of ctx.despues) await enviar();
  }

  /** Devuelve lo que ha hecho, para el historial, o null si no había nada que cambiar. */
  private async ejecutar(
    accion: AccionAutomatica,
    ctx: Contexto,
    autor: Autor,
  ): Promise<string | null> {
    const { tarjeta, tablero, regla } = ctx;
    const cambiar = (cambios: Partial<TarjetaEntity>) => {
      Object.assign(tarjeta, cambios); // Las siguientes acciones ya lo ven
      Object.assign(ctx.cambios, cambios);
    };

    switch (accion.tipo) {
      case 'poner_etiqueta':
      case 'quitar_etiqueta': {
        const etiqueta = await this.etiquetaRepo.findOneBy({
          id: accion.etiquetaId,
        });
        if (!etiqueta) return 'No se ha cambiado una etiqueta: ya no existe.';
        const etiquetas = tarjeta.etiquetas ?? [];
        const laTiene = etiquetas.some((e) =>
          mismoTexto(e.texto, etiqueta.texto),
        );
        const poner = accion.tipo === 'poner_etiqueta';
        if (laTiene === poner) return null;
        cambiar({
          etiquetas: poner
            ? [...etiquetas, { ...etiqueta }]
            : etiquetas.filter((e) => !mismoTexto(e.texto, etiqueta.texto)),
        });
        return `Etiqueta «${etiqueta.texto}» ${poner ? 'añadida' : 'quitada'}.`;
      }

      case 'prioridad':
        if (tarjeta.prioridad === accion.prioridad) return null;
        cambiar({ prioridad: accion.prioridad });
        return `Prioridad cambiada a ${accion.prioridad}.`;

      case 'fecha_limite': {
        const fechaLimite = sumarDias(hoy(), accion.dias);
        if (tarjeta.fechaLimite === fechaLimite) return null;
        cambiar({ fechaLimite });
        return `Fecha límite cambiada al ${fechaLimite.split('-').reverse().join('/')}.`;
      }

      case 'asignar': {
        if (tarjeta.asignadoA?.id === accion.usuarioId) return null;
        const persona = await this.asignacionService.buscarAsignable(
          accion.usuarioId,
          tablero.tipo,
          tablero.id,
        );
        if (!persona)
          return 'No se ha asignado: la persona ya no está disponible.';
        cambiar({ asignadoA: this.asignacionService.datosDe(persona) });
        ctx.despues.push(async () => {
          if (persona.id === autor.id) return;
          await this.asignacionService.avisar(
            persona.id,
            `Se te ha asignado esta tarjeta. ${this.motivoDe(regla, tarjeta)}.`,
            tarjeta,
            tablero,
            AUTOR_AUTOMATICO,
          );
        });
        return `Asignada a ${persona.nombre}.`;
      }

      case 'quitar_responsable':
        if (!tarjeta.asignadoA) return null;
        cambiar({ asignadoA: null });
        return 'Se ha quedado sin responsable.';

      case 'avisar': {
        const persona = await this.destinatario(accion.usuarioId, ctx);
        if (!persona) return 'No se ha avisado: no hay a quién.';
        ctx.despues.push(() =>
          this.asignacionService.avisar(
            persona.id,
            accion.texto || `${this.motivoDe(regla, tarjeta)}.`,
            tarjeta,
            tablero,
            AUTOR_AUTOMATICO,
          ),
        );
        return `Aviso enviado a ${persona.nombre}.`;
      }

      case 'crear_tarea': {
        const persona = await this.destinatario(accion.usuarioId, ctx);
        if (!persona) {
          return `No se ha creado la tarea «${accion.texto}»: no hay a quién asignarla.`;
        }
        ctx.despues.push(() =>
          this.tareasService.crearAutomatica({
            titulo: accion.texto,
            notas: [tarjeta.titulo, tarjeta.descripcion]
              .filter(Boolean)
              .join(' · '),
            fecha: sumarDias(hoy(), accion.dias),
            asignadaAId: persona.id,
            asignadaANombre: persona.nombre,
            creadaPorId: regla.autorId,
            creadaPorNombre: regla.autorNombre,
            tableroId: tablero.id,
            tarjetaId: tarjeta.id,
          }),
        );
        return `Tarea «${accion.texto}» creada para ${persona.nombre}.`;
      }
    }
  }

  private async destinatario(
    usuarioId: string,
    { tarjeta, tablero }: Contexto,
  ): Promise<UsuarioEntity | null> {
    const id = usuarioId === RESPONSABLE ? tarjeta.asignadoA?.id : usuarioId;
    return id
      ? this.asignacionService.buscarAsignable(id, tablero.tipo, tablero.id)
      : null;
  }

  private motivoDe(
    { disparador, dias }: AutomatizacionEntity,
    tarjeta: TarjetaEntity,
  ): string {
    if (disparador === 'crear') return 'Al crearse la tarjeta';
    if (disparador === 'incidencia') {
      return `Al anotarse la incidencia «${tarjeta.incidencia}»`;
    }
    if (disparador === 'plazo_vencido') return 'Al vencer la fecha límite';
    if (disparador === 'dias_en_columna') {
      return `Al llevar ${dias} ${dias === 1 ? 'día' : 'días'} en «${tarjeta.columna!.nombre}»`;
    }
    return `Al entrar en «${tarjeta.columna!.nombre}»`;
  }
}

/** Crear una tarjeta en una columna cuenta también como entrar en ella. */
export const sucesosAlCrear = (incidencia?: string): Disparador[] => [
  'crear',
  'entra_columna',
  ...(incidencia && incidencia !== 'Sin incidencia'
    ? (['incidencia'] as const)
    : []),
];

const cumple = (r: AutomatizacionEntity, tarjeta: TarjetaEntity): boolean => {
  if (r.disparador === 'entra_columna') {
    const { id, comunId } = tarjeta.columna!;
    return r.columnaId === id || r.columnaId === comunId;
  }
  if (r.disparador === 'incidencia') {
    return !r.incidencia || r.incidencia === tarjeta.incidencia;
  }
  return true;
};
