import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { puedeEditar, puedeVerEn } from '../auth/permisos';
import { Etiquetado, etiquetadosEn } from '../common/etiquetados';
import { DIAS_PARADA } from '../common/plazos';
import {
  AvisoResuelta,
  Mencion,
  Prioridad,
  Seccion,
} from '../common/interfaces';
import {
  ComentarioEntity,
  TarjetaEntity,
  UsuarioEntity,
} from '../database/entities';
import { IncidenciasService } from '../garantias/incidencias.service';
import { IncidenciasTarjetaService } from '../tableros/incidencias-tarjeta.service';
import { TablerosService } from '../tableros/tableros.service';
import { UsuariosService } from '../usuarios/usuarios.service';

const MS_DIA = 86_400_000;

export interface TarjetaPendiente {
  id: string;
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  tableroId: string;
  tableroNombre: string;
  seccion: Seccion;
  columna: string;
  fechaLimite: string | null;
  asignadaA: Mencion | null;
  /** Último cambio o comentario. */
  fechaActividad: Date;
  /** Días sin cambios ni comentarios; 0 mientras no llegue a considerarse parada. */
  diasParada: number;
}

export interface IncidenciaPendiente {
  id: string;
  seccion: Seccion;
  titulo: string;
  descripcion: string;
  incidencia: string;
  fechaDeteccion: string | Date;
  fechaLimite: string;
  /** Vacío en garantías. */
  tableroId: string;
  tableroNombre: string;
  /** Vacío en garantías. */
  tarjetaId: string;
  /** Tarjeta donde comentar, aunque esté completada. Vacío en garantías o si se eliminó. */
  tarjetaComentarios: string;
  asignadaA: Mencion | null;
  etiquetados: Etiquetado[];
  avisoResuelta: AvisoResuelta | null;
  ultimoComentario: { autor: string; texto: string; fecha: Date } | null;
}

/** Ids de las personas etiquetadas y de quien tiene la tarjeta asignada. */
export const responsablesDe = (i: IncidenciaPendiente): string[] => [
  ...new Set([
    ...i.etiquetados.map((e) => e.id),
    ...(i.asignadaA ? [i.asignadaA.id] : []),
  ]),
];

@Injectable()
export class MiDiaService {
  constructor(
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    private readonly incidenciasTarjeta: IncidenciasTarjetaService,
    private readonly incidenciasGarantia: IncidenciasService,
    private readonly tablerosService: TablerosService,
    private readonly usuariosService: UsuariosService,
  ) {}

  /**
   * Lo pendiente de una persona: tarjetas asignadas e incidencias en las que está
   * etiquetada o cuya tarjeta tiene asignada. Un usuario de sección recibe todas las de su
   * sección (en renting, las de su taller), porque puede resolver cualquiera. Con `equipo`, todo lo de las secciones que administra.
   */
  async para(usuario: UsuarioEntity, equipo: boolean) {
    const [tarjetas, incidencias] = await Promise.all([
      this.tarjetasPendientes(),
      this.incidenciasPendientes(),
    ]);
    return {
      tarjetas: tarjetas.filter((t) =>
        equipo
          ? puedeEditar(usuario, t.seccion)
          : puedeVerEn(usuario, t.seccion, t.tableroId) && t.asignadaA?.id === usuario.id,
      ),
      incidencias: incidencias.filter((i) =>
        equipo
          ? puedeEditar(usuario, i.seccion)
          : puedeVerEn(usuario, i.seccion, i.tableroId) &&
            (puedeEditar(usuario, i.seccion)
              ? responsablesDe(i).includes(usuario.id)
              : // Una vez avisada, solo le falta a backoffice cerrarla
                !i.avisoResuelta),
      ),
    };
  }

  /**
   * Cualquiera de la sección, esté o no etiquetado, indica que está resuelta en el DMS.
   * Avisa a backoffice, que es quien la cierra.
   */
  async avisarResuelta(id: string, usuario: UsuarioEntity): Promise<void> {
    const inc = (await this.incidenciasPendientes()).find((i) => i.id === id);
    if (!inc || !puedeVerEn(usuario, inc.seccion, inc.tableroId)) {
      throw new NotFoundException('Incidencia pendiente no encontrada.');
    }
    const enGarantias = inc.seccion === 'garantias';
    if (!enGarantias && !inc.tarjetaComentarios) {
      throw new ConflictException(
        'La tarjeta de esta incidencia se ha eliminado.',
      );
    }
    if (inc.avisoResuelta) return;

    const avisados = await this.aQuienAvisar(inc, usuario);
    const comentario = {
      texto: [
        `✅ Resuelta en el DMS: ${inc.incidencia}.`,
        ...avisados.map((u) => `@${u.nombre}`),
      ].join(' '),
      menciones: avisados.map((u) => u.id),
    };
    if (enGarantias) {
      await this.incidenciasGarantia.comentar(id, comentario, usuario);
    } else {
      await this.tablerosService.addComment(
        inc.tableroId,
        inc.tarjetaComentarios,
        comentario,
        usuario,
      );
    }

    const servicio = enGarantias
      ? this.incidenciasGarantia
      : this.incidenciasTarjeta;
    await servicio.guardarAvisoResuelta(id, {
      id: usuario.id,
      nombre: usuario.nombre,
      fecha: new Date().toISOString(),
      avisados: comentario.menciones,
    });
  }

  /** Quienes han etiquetado a alguien y los administradores de la sección; si no hay nadie, los generales. */
  private async aQuienAvisar(inc: IncidenciaPendiente, usuario: UsuarioEntity) {
    const etiquetadores = inc.etiquetados.flatMap((e) => e.por);
    const otros = (
      await this.usuariosService.findMencionables(
        inc.seccion,
        inc.tableroId,
      )
    ).filter((u) => u.id !== usuario.id);
    const elegidos = otros.filter(
      (u) =>
        u.rol === 'Administrador de sección' ||
        etiquetadores.includes(u.nombre),
    );
    return elegidos.length
      ? elegidos
      : otros.filter((u) => u.rol === 'Administrador general');
  }

  async tarjetasPendientes(): Promise<TarjetaPendiente[]> {
    const tarjetas = await this.tarjetaRepo.find({
      where: { archivada: false },
      relations: { columna: { tablero: true } },
      loadEagerRelations: false,
    });
    return tarjetas
      .filter((t) => t.columna?.tablero)
      .map((t) => {
        const { tablero, nombre } = t.columna!;
        const fechaActividad = t.fechaActividad ?? t.fechaCreacion;
        const dias = Math.floor(
          (Date.now() - fechaActividad.getTime()) / MS_DIA,
        );
        return {
          id: t.id,
          titulo: t.titulo,
          descripcion: t.descripcion ?? '',
          prioridad: t.prioridad,
          tableroId: tablero.id,
          tableroNombre: tablero.nombre,
          seccion: tablero.tipo,
          columna: nombre,
          fechaLimite: t.fechaLimite ?? null,
          asignadaA: t.asignadoA
            ? { id: t.asignadoA.id, nombre: t.asignadoA.nombre }
            : null,
          fechaActividad,
          diasParada: dias >= DIAS_PARADA ? dias : 0,
        };
      })
      .sort(porFechaLimite);
  }

  async incidenciasPendientes(): Promise<IncidenciaPendiente[]> {
    const [deTarjetas, deGarantias] = await Promise.all([
      this.incidenciasTarjeta.listar(),
      this.incidenciasGarantia.findAll(),
    ]);

    return [
      ...deTarjetas
        .filter((i) => i.estado === 'PENDIENTE')
        .map((i) => ({
          id: i.id,
          seccion: i.tableroTipo,
          titulo: i.tarjetaTitulo,
          descripcion: i.tarjetaDescripcion,
          incidencia: i.incidencia,
          fechaDeteccion: i.fechaDeteccion,
          fechaLimite: i.fechaLimite,
          tableroId: i.tableroId,
          tableroNombre: i.tableroNombre,
          // Sin tarjeta activa no hay nada que abrir
          tarjetaId: i.tarjetaSituacion === 'activa' ? i.tarjetaId : '',
          tarjetaComentarios:
            i.tarjetaSituacion === 'eliminada' ? '' : i.tarjetaId,
          asignadaA: i.asignadaAId
            ? { id: i.asignadaAId, nombre: i.asignadaA }
            : null,
          etiquetados: i.etiquetados,
          avisoResuelta: i.avisoResuelta ?? null,
          ultimoComentario: i.ultimoComentario,
        })),
      ...deGarantias
        .filter((i) => i.estado === 'PENDIENTE')
        .map((i) => {
          const ultimo = i.comentarios.reduce<ComentarioEntity | null>(
            (a, c) => (!a || c.fecha > a.fecha ? c : a),
            null,
          );
          return {
            id: i.id,
            seccion: 'garantias' as const,
            titulo: i.expediente || `O/R ${i.or}`,
            descripcion: i.observaciones,
            incidencia: i.incidencia,
            fechaDeteccion: i.fecha,
            fechaLimite: i.fechaLimite,
            tableroId: '',
            tableroNombre: 'Garantías',
            tarjetaId: '',
            tarjetaComentarios: '',
            asignadaA: null,
            etiquetados: etiquetadosEn(i.comentarios),
            avisoResuelta: i.avisoResuelta ?? null,
            ultimoComentario: ultimo && {
              autor: ultimo.autor,
              texto: ultimo.texto,
              fecha: ultimo.fecha,
            },
          };
        }),
    ].sort(porFechaLimite);
  }
}

/** Lo más urgente primero; sin fecha, al final. */
const porFechaLimite = (
  a: { fechaLimite: string | null },
  b: { fechaLimite: string | null },
): number => (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999');
