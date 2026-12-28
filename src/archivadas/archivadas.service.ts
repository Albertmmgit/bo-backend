import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import {
  ConPermisos,
  esDeTaller,
  puedeVer,
  seccionDeTablero,
} from '../auth/permisos';
import { ComentarioEntity, TarjetaEntity } from '../database/entities';
import { deSqlite } from '../common/fechas';
import { SIN_INCIDENCIA, Tarjeta } from '../common/interfaces';
import { patronGlob } from '../common/texto';
import { IncidenciasTarjetaService } from '../tableros/incidencias-tarjeta.service';
import { HistorialService } from '../tarjetas/historial.service';
import { CatalogoTramitacionesService } from '../tramitaciones/tramitaciones.service';
import { FacturacionDto } from './facturacion.dto';
import { FiltrosCompletadasDto, SIN_INDICAR } from './filtros-completadas.dto';
import { EstanciasService } from '../tarjetas/estancias.service';
import { TablerosService } from '../tableros/tableros.service';

export type SeccionTablero = 'renting' | 'carroceria';

interface ResumenComentarios {
  total: number;
  ultimo: { autor: string; texto: string; fecha: Date };
}

export type TarjetaCompletada = Omit<Tarjeta, 'comentarios'> & {
  numComentarios: number;
  ultimoComentario: ResumenComentarios['ultimo'] | null;
};

export interface CompletadaInforme {
  tableroId: string | null;
  tableroNombre: string | null;
  incidencia: string | null;
  creada: Date;
  completada: Date | null;
}

/** Como seccionDeTablero. */
const ES_RENTING = "(COALESCE(tarjeta.origenTableroId, '') GLOB 'r*')";

/** Los datos en que se busca, separados para no encontrar un texto a caballo entre dos. */
const TEXTO_BUSCABLE = `(${[
  'titulo',
  'factura',
  'metodoTramitacion',
  'empresa',
  'taller',
  'origenColumnaNombre',
]
  .map((campo) => `COALESCE(tarjeta.${campo}, '')`)
  .join(' || char(10) || ')})`;

@Injectable()
export class ArchivadasService {
  constructor(
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    private readonly tablerosService: TablerosService,
    private readonly incidenciasService: IncidenciasTarjetaService,
    private readonly estanciasService: EstanciasService,
    private readonly historialService: HistorialService,
    private readonly catalogoTramitaciones: CatalogoTramitacionesService,
  ) {}

  /**
   * Una página de completadas. Sin los comentarios de cada una: solo cuántos hay y el último.
   */
  async listar(
    usuario: ConPermisos,
    {
      saltar = 0,
      limite = 50,
      antiguasPrimero,
      ...filtros
    }: FiltrosCompletadasDto,
  ): Promise<{ tarjetas: TarjetaCompletada[]; total: number }> {
    const orden = antiguasPrimero ? 'ASC' : 'DESC';
    const [tarjetas, total] = await (
      await this.filtrar(usuario, filtros)
    )
      .orderBy('tarjeta.fechaArchivado', orden)
      .addOrderBy('tarjeta.id', orden)
      .skip(saltar)
      .take(limite)
      .getManyAndCount();
    const comentarios = await this.resumenComentarios(
      tarjetas.map((t) => t.id),
    );
    return {
      tarjetas: tarjetas.map((t) => ({
        ...t,
        numComentarios: comentarios.get(t.id)?.total ?? 0,
        ultimoComentario: comentarios.get(t.id)?.ultimo ?? null,
      })),
      total,
    };
  }

  async total(usuario: ConPermisos, tableroId: string): Promise<number> {
    return (await this.filtrar(usuario, { tableroId })).getCount();
  }

  async resumen(usuario: ConPermisos) {
    /** Valores distintos de un campo, para los filtros. */
    const usados = async (campo: 'empresa' | 'taller') =>
      (await this.filtrar(usuario))
        .select(`trim(tarjeta.${campo})`, 'nombre')
        .addSelect(`${ES_RENTING}`, 'renting')
        .andWhere(`trim(tarjeta.${campo}) <> ''`)
        .distinct()
        .getRawMany<{ nombre: string; renting: number }>();
    const conSeccion = (valores: { nombre: string; renting: number }[]) =>
      valores.map(({ nombre, renting }) => ({
        nombre,
        seccion: renting ? 'renting' : 'carroceria',
      }));
    const pendientes = () => this.filtrar(usuario, { pago: 'pendientes' });
    const [totales, sinPagar, tableros, empresas, talleres] = await Promise.all([
      (await this.filtrar(usuario)).getCount(),
      (await pendientes())
        .select('COUNT(*)', 'pendientes')
        .addSelect(
          "COALESCE(SUM(trim(COALESCE(tarjeta.factura, '')) = ''), 0)",
          'sinNumero',
        )
        .addSelect('MIN(tarjeta.fechaArchivado)', 'masAntigua')
        .getRawOne<{
          pendientes: number;
          sinNumero: number;
          masAntigua: string | null;
        }>(),
      // Con MAX, SQLite toma el nombre de la última completada: el tablero pudo cambiar de nombre
      (await this.filtrar(usuario))
        .select('tarjeta.origenTableroId', 'id')
        .addSelect('tarjeta.origenTableroNombre', 'nombre')
        .addSelect('MAX(tarjeta.fechaArchivado)', 'ultima')
        .groupBy('tarjeta.origenTableroId')
        .getRawMany<{ id: string | null; nombre: string | null }>(),
      usados('empresa'),
      usados('taller'),
    ]);
    return {
      total: totales,
      pendientes: sinPagar?.pendientes ?? 0,
      sinNumero: sinPagar?.sinNumero ?? 0,
      masAntigua: sinPagar?.masAntigua ? deSqlite(sinPagar.masAntigua) : null,
      tableros: tableros.map(({ id, nombre }) => ({
        id: id ?? '',
        nombre: nombre || 'Sin nombre',
        seccion: seccionDeTablero(id ?? ''),
      })),
      empresas: conSeccion(empresas),
      talleres: conSeccion(talleres),
    };
  }

  /** Lo imprescindible de cada completada, para calcular los informes. */
  async paraInformes(
    usuario: ConPermisos,
    seccion?: SeccionTablero,
  ): Promise<CompletadaInforme[]> {
    const filas = await (
      await this.filtrar(usuario, { seccion })
    )
      .select('tarjeta.origenTableroId', 'tableroId')
      .addSelect('tarjeta.origenTableroNombre', 'tableroNombre')
      .addSelect('tarjeta.incidencia', 'incidencia')
      .addSelect('tarjeta.fechaCreacion', 'creada')
      .addSelect('tarjeta.fechaArchivado', 'completada')
      .getRawMany<{
        tableroId: string | null;
        tableroNombre: string | null;
        incidencia: string | null;
        creada: string;
        completada: string | null;
      }>();
    return filas.map((f) => ({
      ...f,
      creada: deSqlite(f.creada),
      completada: f.completada ? deSqlite(f.completada) : null,
    }));
  }

  /** Las últimas completadas de las que se crearon en un período. */
  async ultimas(
    usuario: ConPermisos,
    {
      seccion,
      tablero,
      desde,
      hasta,
    }: {
      seccion?: SeccionTablero;
      tablero?: string;
      desde?: Date;
      hasta?: Date;
    },
    limite: number,
  ): Promise<TarjetaEntity[]> {
    const qb = await this.filtrar(usuario, { seccion });
    if (tablero) {
      qb.andWhere(
        "COALESCE(NULLIF(tarjeta.origenTableroNombre, ''), 'Sin tablero') = :tablero",
        { tablero },
      );
    }
    if (desde) qb.andWhere('tarjeta.fechaCreacion >= :desde', { desde });
    if (hasta) qb.andWhere('tarjeta.fechaCreacion < :hasta', { hasta });
    return qb.orderBy('tarjeta.fechaArchivado', 'DESC').limit(limite).getMany();
  }

  /** Completadas enteras, sin sus comentarios. */
  async sinComentarios(
    usuario: ConPermisos,
    seccion?: SeccionTablero,
    { soloConIncidencia = false } = {},
  ): Promise<TarjetaEntity[]> {
    const qb = await this.filtrar(usuario, { seccion });
    if (soloConIncidencia) {
      qb.andWhere('tarjeta.incidencia <> :sin', { sin: SIN_INCIDENCIA });
    }
    return qb.orderBy('tarjeta.fechaArchivado', 'DESC').getMany();
  }

  /** Completadas que ve el usuario y cumplen los filtros. */
  async filtrar(
    usuario: ConPermisos,
    {
      pago,
      seccion,
      tableroId,
      empresa,
      taller,
      desde,
      hasta,
      texto,
    }: FiltrosCompletadasDto = {},
  ): Promise<SelectQueryBuilder<TarjetaEntity>> {
    const qb = this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .where('tarjeta.archivada = 1');

    // Los mismos permisos que puedeVerTablero
    if (!puedeVer(usuario, 'renting')) qb.andWhere(`NOT ${ES_RENTING}`);
    if (!puedeVer(usuario, 'carroceria')) qb.andWhere(ES_RENTING);
    if (esDeTaller(usuario)) {
      qb.andWhere('tarjeta.origenTableroId = :suTaller', {
        suTaller: usuario.tableroId ?? '',
      });
    }

    if (pago) {
      qb.andWhere(
        `tarjeta.fechaPago IS ${pago === 'pagadas' ? 'NOT ' : ''}NULL`,
      );
    }
    if (seccion) {
      qb.andWhere(seccion === 'renting' ? ES_RENTING : `NOT ${ES_RENTING}`);
    }
    if (tableroId) {
      if (await this.tablerosService.esGeneral(tableroId)) {
        qb.andWhere(ES_RENTING);
      } else {
        qb.andWhere('tarjeta.origenTableroId = :tableroId', { tableroId });
      }
    }
    for (const [campo, valor] of Object.entries({ empresa, taller })) {
      if (!valor) continue;
      qb.andWhere(`trim(COALESCE(tarjeta.${campo}, '')) GLOB :${campo}`, {
        [campo]: valor === SIN_INDICAR ? '' : patronGlob(valor),
      });
    }
    if (desde) qb.andWhere('tarjeta.fechaArchivado >= :desde', { desde });
    if (hasta) qb.andWhere('tarjeta.fechaArchivado < :hasta', { hasta });
    if (texto && patronGlob(texto)) {
      qb.andWhere(
        `(${TEXTO_BUSCABLE} GLOB :texto OR EXISTS (
          SELECT 1 FROM json_each(CASE WHEN json_valid(tarjeta.etiquetas) THEN tarjeta.etiquetas END) etiqueta
          WHERE json_extract(etiqueta.value, '$.texto') GLOB :texto
        ))`,
        { texto: `*${patronGlob(texto)}*` },
      );
    }
    return qb;
  }

  private async resumenComentarios(ids: string[]) {
    if (!ids.length) return new Map<string, ResumenComentarios>();
    // Con MAX, SQLite toma el autor y el texto del último
    const filas = await this.tarjetaRepo.manager
      .createQueryBuilder(ComentarioEntity, 'c')
      .select('c.tarjetaId', 'tarjetaId')
      .addSelect('c.autor', 'autor')
      .addSelect('c.texto', 'texto')
      .addSelect('MAX(c.fecha)', 'fecha')
      .addSelect('COUNT(*)', 'total')
      .where('c.tarjetaId IN (:...ids)', { ids })
      .groupBy('c.tarjetaId')
      .getRawMany<{
        tarjetaId: string;
        autor: string;
        texto: string;
        fecha: string;
        total: number;
      }>();
    return new Map<string, ResumenComentarios>(
      filas.map(({ tarjetaId, autor, texto, fecha, total }) => [
        tarjetaId,
        { total, ultimo: { autor, texto, fecha: deSqlite(fecha) } },
      ]),
    );
  }

  async findById(id: string): Promise<TarjetaEntity> {
    const tarjeta = await this.tarjetaRepo.findOneBy({ id, archivada: true });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return tarjeta;
  }

  /**
   * Guarda la tarjeta como está en la base de datos: quien la completa puede tener en
   * pantalla una versión anterior a los cambios de otros. Su incidencia sigue pendiente en
   * el seguimiento.
   */
  async archive(tableroId: string, tarjetaId: string): Promise<Tarjeta> {
    const suTablero = await this.tablerosService.tableroDe(
      tableroId,
      tarjetaId,
    );
    const { columna } =
      (await this.tarjetaRepo.findOne({
        where: {
          id: tarjetaId,
          archivada: false,
          columna: { tablero: { id: suTablero } },
        },
        relations: { columna: { tablero: true } },
        loadEagerRelations: false,
      })) ?? {};
    if (!columna) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }

    await this.tarjetaRepo.update(tarjetaId, {
      archivada: true,
      fechaArchivado: new Date(),
      origenTableroId: columna.tablero.id,
      origenTableroNombre: columna.tablero.nombre,
      origenColumnaNombre: columna.nombre,
      columna: null as any, // Quitar la vinculación con la columna del tablero activo
    });
    await this.estanciasService.actualizar();
    return this.tarjetaRepo.findOneByOrFail({ id: tarjetaId });
  }

  async restore(tarjetaId: string, tableroId: string): Promise<Tarjeta> {
    const tarjeta = await this.tarjetaRepo.findOne({
      where: { id: tarjetaId, archivada: true },
      relations: ['comentarios'],
    });
    if (!tarjeta) {
      throw new NotFoundException(
        `Tarjeta archivada ${tarjetaId} no encontrada`,
      );
    }

    // Desde el tablero general, cada una vuelve a su taller
    const tablero = (await this.tablerosService.esGeneral(tableroId))
      ? await this.tallerDe(tarjeta)
      : await this.tablerosService.findById(tableroId);
    let columnaDestino = tablero.columnas.find(
      (c) => c.nombre === tarjeta.origenColumnaNombre,
    );
    if (!columnaDestino && tablero.columnas.length) {
      columnaDestino = tablero.columnas[0];
    }

    tarjeta.archivada = false;
    tarjeta.reglasAplicadas = true; // No es nueva para las automatizaciones
    tarjeta.fechaArchivado = null as any;
    tarjeta.fechaActividad = new Date();
    // Si la incidencia se resolvió mientras estaba completada, no debe volver con ella
    if (!(await this.incidenciasService.buscarPendiente(tarjetaId))) {
      tarjeta.incidencia = 'Sin incidencia';
    }
    if (columnaDestino) {
      tarjeta.columna = { id: columnaDestino.id } as any;
    }

    await this.tarjetaRepo.save(tarjeta);
    await this.incidenciasService.cambiarTablero(tarjetaId, tablero);
    await this.estanciasService.actualizar();
    return tarjeta;
  }

  private async tallerDe({ origenTableroId = '' }: TarjetaEntity) {
    try {
      return await this.tablerosService.findById(origenTableroId);
    } catch {
      throw new ConflictException(
        'El taller de esta tarjeta ya no existe. Restáurala desde el tablero de otro taller.',
      );
    }
  }

  /** Marca o desmarca como pagada una tarjeta completada. */
  async marcarPago(id: string, pagada: boolean, usuario: string) {
    const pago = {
      fechaPago: pagada ? new Date() : null,
      pagadaPor: pagada ? usuario : '',
    };
    const res = await this.tarjetaRepo.update({ id, archivada: true }, pago);
    if (!res.affected) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return pago;
  }

  /** Factura, tramitación y empresa de una tarjeta ya completada. */
  async cambiarFacturacion(
    id: string,
    { factura, metodoTramitacion, empresa }: FacturacionDto,
    usuario: string,
  ) {
    const tarjeta = await this.findById(id);
    await this.catalogoTramitaciones.comprobarCambio(
      seccionDeTablero(tarjeta.origenTableroId),
      metodoTramitacion,
      tarjeta.metodoTramitacion,
    );
    const datos = { factura, metodoTramitacion, empresa };
    const res = await this.tarjetaRepo.update({ id, archivada: true }, datos);
    if (!res.affected) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    await this.historialService.anotar(
      id,
      `Datos de facturación: factura ${factura || 'sin indicar'}, tramitación ${metodoTramitacion || 'sin indicar'}, empresa ${empresa || 'sin indicar'}.`,
      usuario,
    );
    return datos;
  }

  async empresas(visible: (tableroId: string) => boolean): Promise<string[]> {
    const usadas = await this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .leftJoin('tarjeta.columna', 'columna')
      .leftJoin('columna.tablero', 'tablero')
      .select('tarjeta.empresa', 'empresa')
      .addSelect('COALESCE(tablero.id, tarjeta.origenTableroId)', 'tableroId')
      .where("tarjeta.empresa <> ''")
      .distinct()
      .getRawMany<{ empresa: string; tableroId: string }>();
    return [
      ...new Set(
        usadas.filter((u) => visible(u.tableroId)).map((u) => u.empresa),
      ),
    ].sort((a, b) => a.localeCompare(b, 'es'));
  }

  async delete(id: string): Promise<{ success: boolean }> {
    const res = await this.tarjetaRepo.delete({ id, archivada: true });
    if (!res.affected) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return { success: true };
  }
}
