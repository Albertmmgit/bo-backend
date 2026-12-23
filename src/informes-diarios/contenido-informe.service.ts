import { Injectable } from '@nestjs/common';
import { esDeTaller, puedeVer, puedeVerEn } from '../auth/permisos';
import { hoy, sumarDias } from '../common/fechas';
import {
  ContenidoInforme,
  InformeDiarioEntity,
  UsuarioEntity,
} from '../database/entities';
import { MiDiaService, responsablesDe } from '../mi-dia/mi-dia.service';
import { urlApp } from '../notificaciones/email.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { TareasService } from '../tareas/tareas.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { Bloque, Resumen, redactar } from './redactar-informe';

/** Las tarjetas que vencen más tarde no se incluyen todavía. */
const DIAS_PROXIMAS = 2;

/** Reúne lo que recibe una persona en un informe, sin salir de lo que puede ver. */
@Injectable()
export class ContenidoInformeService {
  constructor(
    private readonly miDiaService: MiDiaService,
    private readonly tareasService: TareasService,
    private readonly notificacionesService: NotificacionesService,
    private readonly usuariosService: UsuariosService,
  ) {}

  /**
   * Null si no hay nada pendiente. Sin `conPersonales` se omiten los recordatorios que el
   * destinatario se ha puesto a sí mismo, que solo puede leer él.
   */
  async preparar(
    informe: InformeDiarioEntity,
    destinatario: UsuarioEntity,
    conPersonales: boolean,
  ): Promise<Resumen | null> {
    const { alcance, seccion } = informe;
    const personas = new Set(
      alcance === 'propio' ? [destinatario.id] : informe.usuarios,
    );
    const entra = (ids: string[], suya: UsuarioEntity['seccion']): boolean =>
      alcance === 'seccion'
        ? suya === seccion
        : ids.some((id) => personas.has(id));
    const conNombre = alcance !== 'propio';
    const base = urlApp();
    const enlaceTarjeta = (s: string, tablero: string, id: string) =>
      `${base}/${s === 'renting' ? 'rentings' : 'carroceria'}/${encodeURIComponent(tablero)}?tarjeta=${encodeURIComponent(id)}`;

    const [todasTarjetas, todasIncidencias, tareas, usuarios] =
      await Promise.all([
        this.miDiaService.tarjetasPendientes(),
        this.miDiaService.incidenciasPendientes(),
        this.tareasService.paraRecordar(),
        this.usuariosService.findAll(),
      ]);
    const porId = new Map(usuarios.map((u) => [u.id, u]));

    const tarjetas = todasTarjetas.filter(
      (t) =>
        puedeVerEn(destinatario, t.seccion, t.tableroId) &&
        entra(t.asignadaA ? [t.asignadaA.id] : [], t.seccion),
    );
    const enFila = (t: (typeof tarjetas)[number], extra = '') => ({
      titulo: t.titulo,
      detalle: [
        t.descripcion,
        t.tableroNombre,
        t.columna,
        conNombre && (t.asignadaA?.nombre ?? 'Sin asignar'),
        extra,
      ],
      fechaLimite: t.fechaLimite,
      enlace: enlaceTarjeta(t.seccion, t.tableroId, t.id),
    });

    const bloques: Record<Exclude<ContenidoInforme, 'menciones'>, Bloque> = {
      tareas: {
        titulo: 'Tareas para hoy o atrasadas',
        filas: tareas
          .filter((t) => {
            const asignada = porId.get(t.asignadaAId);
            const suSeccion = asignada?.seccion;
            if (t.creadaPorId === t.asignadaAId) {
              return (
                conPersonales &&
                t.asignadaAId === destinatario.id &&
                entra([t.asignadaAId], suSeccion)
              );
            }
            const visible =
              t.asignadaAId === destinatario.id ||
              destinatario.rol === 'Administrador general' ||
              (!!suSeccion &&
                puedeVer(destinatario, suSeccion) &&
                // Los de un taller no ven las de otro
                (!esDeTaller(destinatario) ||
                  asignada?.tableroId === destinatario.tableroId));
            return visible && entra([t.asignadaAId], suSeccion);
          })
          .map((t) => ({
            titulo: t.titulo,
            detalle: [
              t.hora && `A las ${t.hora}`,
              t.notas,
              conNombre && t.asignadaANombre,
            ],
            fechaLimite: t.fecha,
            enlace: `${base}/mi-dia`,
          })),
      },
      tarjetas: {
        titulo: `Tarjetas vencidas o que vencen en ${DIAS_PROXIMAS} días`,
        filas: tarjetas
          .filter(
            (t) =>
              t.fechaLimite && t.fechaLimite <= sumarDias(hoy(), DIAS_PROXIMAS),
          )
          .map((t) => enFila(t)),
      },
      paradas: {
        titulo: 'Tarjetas paradas',
        filas: tarjetas
          .filter((t) => t.diasParada)
          .map((t) => enFila(t, `${t.diasParada} días sin cambios`)),
      },
      incidencias: {
        titulo: 'Incidencias pendientes',
        filas: todasIncidencias
          .filter(
            (i) =>
              puedeVerEn(destinatario, i.seccion, i.tableroId) &&
              entra(responsablesDe(i), i.seccion),
          )
          .map((i) => {
            const responsables = new Set([
              ...(i.asignadaA ? [i.asignadaA.nombre] : []),
              ...i.etiquetados.map((e) => e.nombre),
            ]);
            return {
              titulo: i.incidencia,
              detalle: [
                i.titulo,
                i.descripcion,
                i.tableroNombre,
                conNombre &&
                  ([...responsables].join(', ') || 'Sin responsable'),
                i.avisoResuelta && 'Avisada como resuelta en el DMS',
              ],
              fechaLimite: i.fechaLimite,
              enlace:
                i.seccion === 'garantias'
                  ? `${base}/garantias?incidencia=${encodeURIComponent(i.id)}`
                  : i.tarjetaId
                    ? enlaceTarjeta(i.seccion, i.tableroId, i.tarjetaId)
                    : `${base}/mi-dia`,
            };
          }),
      },
    };

    const elegidos = Object.entries(bloques)
      .filter(
        ([id, b]) =>
          informe.contenido.includes(id as ContenidoInforme) && b.filas.length,
      )
      .map(([, b]) => b);
    // Las menciones son siempre las del destinatario
    const menciones = informe.contenido.includes('menciones')
      ? await this.notificacionesService.contarMencionesSinLeer(destinatario.id)
      : 0;
    if (!elegidos.length && !menciones) return null;
    return redactar(informe.nombre, destinatario.nombre, elegidos, menciones);
  }
}
