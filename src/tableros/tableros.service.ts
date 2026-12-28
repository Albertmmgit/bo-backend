import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
  UsuarioEntity,
} from '../database/entities';
import { nuevoId } from '../common/nuevo-id';
import { seccionDeTablero } from '../auth/permisos';
import {
  Seccion,
  SIN_INCIDENCIA,
  Tablero,
  Tarjeta,
} from '../common/interfaces';
import {
  MotorReglasService,
  sucesosAlCrear,
} from '../automatizaciones/motor-reglas.service';
import { AsignacionService, Autor } from '../tarjetas/asignacion.service';
import { EstanciasService } from '../tarjetas/estancias.service';
import { HistorialService } from '../tarjetas/historial.service';
import {
  ActualizarColumnaDto,
  ActualizarTableroDto,
  ColumnaDto,
  CrearTableroDto,
} from './dto/tablero.dto';
import { ActualizarTarjetaDto, TarjetaDto } from './dto/tarjeta.dto';
import {
  AutorComentario,
  ComentariosService,
} from '../comentarios/comentarios.service';
import { CatalogoIncidenciasService } from '../incidencias/incidencias.service';
import { CatalogoTramitacionesService } from '../tramitaciones/tramitaciones.service';
import { IncidenciasTarjetaService } from './incidencias-tarjeta.service';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';

const COLUMNAS_INICIALES = [
  { nombre: 'Pendiente', color: '#64748b' },
  { nombre: 'En proceso', color: '#f59e0b' },
  { nombre: 'Completado', color: '#10b981' },
];

/** Pone en las columnas del tablero general las tarjetas de los demás, sin copiarlas. */
const reunirTarjetas = (general: TableroEntity, tableros: TableroEntity[]) => {
  if (!general.columnas.length) return;
  const porId = new Map(general.columnas.map((c) => [c.id, c]));
  for (const columna of general.columnas) {
    columna.tarjetas = conTablero(columna.tarjetas, general);
  }
  for (const tablero of tableros) {
    if (tablero.general || tablero.tipo !== general.tipo) continue;
    for (const { comunId, tarjetas } of tablero.columnas) {
      const columna = porId.get(comunId ?? '') ?? general.columnas[0];
      columna.tarjetas.push(...conTablero(tarjetas, tablero));
    }
  }
  ordenarTarjetas(general);
};

const conTablero = (tarjetas: TarjetaEntity[], { id, nombre }: TableroEntity) =>
  tarjetas.map((t) => ({ ...t, tableroId: id, tableroNombre: nombre }));

/**
 * Las más antiguas arriba y las nuevas abajo. Se comparan las fechas ya leídas porque las
 * cargadas directamente en la base de datos pueden estar escritas en otro formato.
 */
const ordenarTarjetas = (tablero: TableroEntity) => {
  for (const { tarjetas } of tablero.columnas) {
    tarjetas.sort(
      (a, b) =>
        a.fechaCreacion.getTime() - b.fechaCreacion.getTime() ||
        a.id.localeCompare(b.id),
    );
  }
};

@Injectable()
export class TablerosService {
  constructor(
    @InjectRepository(TableroEntity)
    private readonly tableroRepo: Repository<TableroEntity>,
    @InjectRepository(ColumnaEntity)
    private readonly columnaRepo: Repository<ColumnaEntity>,
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    private readonly comentariosService: ComentariosService,
    private readonly incidenciasService: IncidenciasTarjetaService,
    private readonly catalogoIncidencias: CatalogoIncidenciasService,
    private readonly catalogoTramitaciones: CatalogoTramitacionesService,
    private readonly asignacionService: AsignacionService,
    private readonly historialService: HistorialService,
    private readonly estanciasService: EstanciasService,
    private readonly motorReglas: MotorReglasService,
  ) {}

  /** Con `soloId`, únicamente ese tablero, si existe. */
  async findAll(tipo?: Seccion, soloId?: string): Promise<Tablero[]> {
    const tableros = await this.cargar(tipo, soloId);
    for (const tablero of tableros) {
      if (tablero.general) reunirTarjetas(tablero, tableros);
    }
    return tableros as any;
  }

  private async cargar(
    tipo?: Seccion,
    soloId?: string,
  ): Promise<TableroEntity[]> {
    const query = this.tableroRepo
      .createQueryBuilder('tablero')
      .leftJoinAndSelect('tablero.columnas', 'columna')
      .leftJoinAndSelect(
        'columna.tarjetas',
        'tarjeta',
        'tarjeta.archivada = :archivada',
        { archivada: false },
      )
      .leftJoinAndSelect('tarjeta.comentarios', 'comentario')
      // El general primero y el resto por orden de creación: los primeros tienen ids cortos
      // y los demás, la fecha
      .orderBy('tablero.general', 'DESC')
      .addOrderBy('LENGTH(tablero.id)', 'ASC')
      .addOrderBy('tablero.id', 'ASC')
      .addOrderBy('columna.orden', 'ASC');

    if (tipo) {
      query.andWhere('tablero.tipo = :tipo', { tipo });
    }
    if (soloId !== undefined) {
      query.andWhere('tablero.id = :soloId', { soloId });
    }

    const tableros = await query.getMany();
    tableros.forEach(ordenarTarjetas);
    return tableros;
  }

  async findById(id: string): Promise<Tablero> {
    const [tablero] = await this.cargar(undefined, id);
    if (!tablero) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }
    if (tablero.general) {
      reunirTarjetas(tablero, await this.cargar(tablero.tipo));
    }
    return tablero as any;
  }

  esGeneral(id: string): Promise<boolean> {
    return this.tableroRepo.existsBy({ id, general: true });
  }

  async update(id: string, datos: ActualizarTableroDto): Promise<Tablero> {
    const { nombre, descripcion, color, colorDark, icono } = datos;
    const res = await this.tableroRepo.update(id, {
      nombre,
      descripcion,
      color,
      colorDark,
      icono,
    });
    if (!res.affected) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }
    return this.findById(id);
  }

  async create(datos: CrearTableroDto): Promise<Tablero> {
    if (datos.tipo === 'carroceria') {
      throw new ConflictException('Carrocería solo puede tener un tablero.');
    }
    const id = nuevoId(datos.tipo === 'renting' ? 'r-' : '');
    const tablero = await this.tableroRepo.save(
      this.tableroRepo.create({
        // El prefijo distingue la sección: ver seccionDeTablero()
        id,
        nombre: datos.nombre,
        descripcion: datos.descripcion ?? '',
        color: datos.color,
        colorDark: datos.colorDark,
        icono: datos.icono,
        tipo: datos.tipo,
      }),
    );
    const comunes = await this.columnaRepo.find({
      where: { tablero: { general: true, tipo: datos.tipo } },
      order: { orden: 'ASC' },
      loadEagerRelations: false,
    });
    const columnas = comunes.length
      ? comunes.map((c) => ({ nombre: c.nombre, color: c.color, comunId: c.id }))
      : COLUMNAS_INICIALES;
    await this.columnaRepo.save(
      columnas.map((columna, orden) =>
        this.columnaRepo.create({
          ...columna,
          id: `col-${id}-${orden}`,
          orden,
          tablero,
        }),
      ),
    );
    return this.findById(tablero.id);
  }

  async delete(id: string): Promise<{ success: boolean }> {
    if (await this.esGeneral(id)) {
      throw new ConflictException('El tablero general no se puede eliminar.');
    }
    if (await this.tableroRepo.existsBy({ id, tipo: 'carroceria' })) {
      throw new ConflictException(
        'El tablero de carrocería no se puede eliminar.',
      );
    }
    const res = await this.tableroRepo.delete(id);
    if (!res.affected) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }
    // Sus usuarios se quedan sin taller hasta que se les asigne otro
    await this.tableroRepo.manager.update(
      UsuarioEntity,
      { tableroId: id },
      { tableroId: null },
    );
    return { success: true };
  }

  // --- COLUMNAS ---
  // Las del tablero general son comunes: un cambio en uno de sus tableros vale para todos.

  /** Los tableros que comparten columnas con este, con el general el primero. */
  private async conColumnasComunes(id: string): Promise<TableroEntity[]> {
    const tablero = await this.tableroRepo.findOne({
      where: { id },
      loadEagerRelations: false,
    });
    if (!tablero) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }
    const deLaSeccion = await this.tableroRepo.find({
      where: { tipo: tablero.tipo },
      order: { general: 'DESC' },
      loadEagerRelations: false,
    });
    return deLaSeccion[0].general ? deLaSeccion : [tablero];
  }

  /** La columna y las que le corresponden en los demás tableros. */
  private async comunesCon(columna: ColumnaEntity): Promise<ColumnaEntity[]> {
    const id = columna.comunId ?? columna.id;
    return this.columnaRepo.find({
      where: [{ id }, { comunId: id }],
      loadEagerRelations: false,
    });
  }

  private async buscarColumna(
    tableroId: string,
    id: string,
  ): Promise<ColumnaEntity> {
    const columna = await this.columnaRepo.findOne({
      where: { id, tablero: { id: tableroId } },
      loadEagerRelations: false,
    });
    if (!columna) throw new NotFoundException(`Columna ${id} no encontrada`);
    return columna;
  }

  async addColumn(tableroId: string, columna: ColumnaDto): Promise<Tablero> {
    const tableros = await this.conColumnasComunes(tableroId);
    if (columna.id) {
      const existe = await this.columnaRepo.findOne({
        where: { id: columna.id },
        relations: { tablero: true },
        loadEagerRelations: false,
      });
      if (existe && existe.tablero?.id !== tableroId) {
        throw new NotFoundException(
          `La columna ${columna.id} no pertenece al tablero ${tableroId}`,
        );
      }
      // Repetir la petición no crea otra
      if (existe) return this.findById(tableroId);
    }

    const nuevas: ColumnaEntity[] = [];
    for (const tablero of tableros) {
      // Tras la última, no según cuántas hay: al borrar una intermedia quedan huecos
      const ultima = await this.columnaRepo.maximum('orden', {
        tablero: { id: tablero.id },
      });
      nuevas.push(
        this.columnaRepo.create({
          id: (tablero.id === tableroId && columna.id) || nuevoId('col-'),
          nombre: columna.nombre,
          color: columna.color || '#64748b',
          orden: (ultima ?? -1) + 1,
          comunId: tablero.general ? null : nuevas[0]?.id,
          tablero,
        }),
      );
    }
    await this.columnaRepo.save(nuevas);
    return this.findById(tableroId);
  }

  async updateColumn(
    tableroId: string,
    columnaId: string,
    datos: ActualizarColumnaDto,
  ): Promise<Tablero> {
    const columnas = await this.comunesCon(
      await this.buscarColumna(tableroId, columnaId),
    );
    for (const columna of columnas) {
      if (datos.nombre) columna.nombre = datos.nombre;
      if (datos.color) columna.color = datos.color;
    }
    await this.columnaRepo.save(columnas);
    return this.findById(tableroId);
  }

  async ordenarColumnas(tableroId: string, ids: string[]): Promise<Tablero> {
    const { columnas } = await this.findById(tableroId);
    if (
      ids.length !== columnas.length ||
      !columnas.every((c) => ids.includes(c.id))
    ) {
      throw new BadRequestException(
        'Las columnas del tablero han cambiado. Recarga la página.',
      );
    }
    const cambiadas: ColumnaEntity[] = [];
    for (const [orden, id] of ids.entries()) {
      const comunes = await this.comunesCon(
        await this.buscarColumna(tableroId, id),
      );
      cambiadas.push(...comunes.map((c) => Object.assign(c, { orden })));
    }
    await this.columnaRepo.save(cambiadas);
    return this.findById(tableroId);
  }

  async deleteColumn(tableroId: string, columnaId: string): Promise<Tablero> {
    const columnas = await this.comunesCon(
      await this.buscarColumna(tableroId, columnaId),
    );
    const ids = columnas.map((c) => c.id);
    // Quien la elimina puede no estar viendo las tarjetas de los demás talleres
    if (ids.length > 1) {
      const tarjetas = await this.tarjetaRepo.countBy({ columna: { id: In(ids) } });
      if (tarjetas) {
        throw new ConflictException(
          `No se ha eliminado la columna: es común a todos los talleres y tiene ${tarjetas === 1 ? 'una tarjeta' : `${tarjetas} tarjetas`} entre todos. Muévelas antes.`,
        );
      }
    }
    await this.columnaRepo.delete(ids);
    return this.findById(tableroId);
  }

  // --- TARJETAS ---

  async addCard(
    tableroId: string,
    columnaId: string,
    tarjeta: TarjetaDto,
    usuario: Autor,
  ): Promise<Tablero> {
    const taller = (await this.esGeneral(tableroId))
      ? tarjeta.tableroId
      : tableroId;
    if (!taller || (await this.esGeneral(taller))) {
      throw new BadRequestException('Elige en qué taller se crea la tarjeta.');
    }
    const columna = await this.columnaDestino(taller, columnaId);

    // Repetir la petición no molesta, pero no se puede ocupar el id de otra tarjeta
    if (
      tarjeta.id &&
      (await this.tarjetaRepo.existsBy({ id: tarjeta.id })) &&
      !(await this.tarjetaRepo.existsBy({
        id: tarjeta.id,
        archivada: false,
        columna: { id: columna.id },
      }))
    ) {
      throw new ConflictException(`Ya existe una tarjeta con ID ${tarjeta.id}`);
    }

    await this.comprobarIncidencia(taller, tarjeta.incidencia);
    await this.catalogoTramitaciones.comprobarCambio(
      seccionDeTablero(taller),
      tarjeta.metodoTramitacion,
    );
    const nueva = this.tarjetaRepo.create({
      id: tarjeta.id || nuevoId('t-'),
      titulo: tarjeta.titulo,
      descripcionDetalle: tarjeta.descripcionDetalle || '',
      etiquetas: tarjeta.etiquetas || [],
      incidencia: tarjeta.incidencia || 'Sin incidencia',
      fechaCreacion: tarjeta.fechaCreacion
        ? new Date(tarjeta.fechaCreacion)
        : new Date(),
      asignadoA: null,
      reglasAplicadas: true,
      factura: tarjeta.factura,
      metodoTramitacion: tarjeta.metodoTramitacion,
      empresa: tarjeta.empresa,
      taller: tarjeta.taller,
      fechaActividad: new Date(),
      archivada: false,
      columna,
    });
    await this.tarjetaRepo.save(nueva);
    await this.estanciasService.actualizar();
    await this.incidenciasService.registrarCambio(
      nueva,
      undefined,
      taller,
      usuario.nombre,
    );
    await this.historialService.anotar(
      nueva.id,
      `Creada en «${columna.nombre}».`,
      usuario.nombre,
    );
    await this.motorReglas.aplicar(
      nueva.id,
      sucesosAlCrear(nueva.incidencia),
      usuario,
    );
    return this.findById(tableroId);
  }

  async updateCard(
    tableroId: string,
    tarjeta: ActualizarTarjetaDto & { id: string },
    usuario: Autor,
  ): Promise<Tablero> {
    const suTablero = await this.tableroDe(tableroId, tarjeta.id);
    const existe = await this.tarjetaRepo.findOne({
      where: { id: tarjeta.id },
      // Sin cargar comentarios: al guardar podría desvincular uno recién añadido
      loadEagerRelations: false,
    });
    if (!existe) {
      throw new NotFoundException(`Tarjeta ${tarjeta.id} no encontrada`);
    }

    const incidenciaAnterior = existe.incidencia;
    if (tarjeta.incidencia !== incidenciaAnterior) {
      await this.comprobarIncidencia(suTablero, tarjeta.incidencia);
    }
    await this.catalogoTramitaciones.comprobarCambio(
      seccionDeTablero(suTablero),
      tarjeta.metodoTramitacion,
      existe.metodoTramitacion,
    );
    existe.titulo = tarjeta.titulo || existe.titulo;
    existe.descripcionDetalle =
      tarjeta.descripcionDetalle !== undefined
        ? tarjeta.descripcionDetalle
        : existe.descripcionDetalle;
    existe.incidencia = tarjeta.incidencia || existe.incidencia;
    if (tarjeta.factura !== undefined) existe.factura = tarjeta.factura;
    if (tarjeta.metodoTramitacion !== undefined) existe.metodoTramitacion = tarjeta.metodoTramitacion;
    if (tarjeta.empresa !== undefined) existe.empresa = tarjeta.empresa;
    if (tarjeta.taller !== undefined) existe.taller = tarjeta.taller;
    if (tarjeta.etiquetas) existe.etiquetas = tarjeta.etiquetas;
    existe.fechaActividad = new Date();

    await this.tarjetaRepo.save(existe);
    await this.incidenciasService.registrarCambio(
      existe,
      incidenciaAnterior,
      suTablero,
      usuario.nombre,
    );
    if (
      existe.incidencia !== incidenciaAnterior &&
      existe.incidencia !== 'Sin incidencia'
    ) {
      await this.motorReglas.aplicar(existe.id, ['incidencia'], usuario);
    }
    return this.findById(tableroId);
  }

  private async comprobarIncidencia(
    tableroId: string,
    incidencia = SIN_INCIDENCIA,
  ): Promise<void> {
    if (!incidencia || incidencia === SIN_INCIDENCIA) return;
    await this.catalogoIncidencias.comprobar(
      seccionDeTablero(tableroId),
      incidencia,
    );
  }

  /**
   * Tablero donde está la tarjeta. El general sirve para trabajar con las de cualquiera de
   * su sección; con los demás, se rechaza la operación si la tarjeta es de otro.
   */
  async tableroDe(tableroId: string, tarjetaId: string): Promise<string> {
    const tarjeta = await this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .leftJoinAndSelect('tarjeta.columna', 'columna')
      .leftJoinAndSelect('columna.tablero', 'tablero')
      .where('tarjeta.id = :tarjetaId', { tarjetaId })
      .getOne();
    if (!tarjeta) return tableroId;

    const suTablero =
      tarjeta.columna?.tablero?.id ?? tarjeta.origenTableroId ?? '';
    if (
      suTablero !== tableroId &&
      !(await this.tableroRepo.existsBy({
        id: tableroId,
        general: true,
        tipo: seccionDeTablero(suTablero),
      }))
    ) {
      throw new NotFoundException(
        `La tarjeta ${tarjetaId} no pertenece al tablero ${tableroId}`,
      );
    }
    return suTablero;
  }

  /** Columna de ese tablero, indicada con su id o con el de la del tablero general. */
  private async columnaDestino(
    tableroId: string,
    columnaId: string,
  ): Promise<ColumnaEntity> {
    const columna = await this.columnaRepo.findOne({
      where: [
        { id: columnaId, tablero: { id: tableroId } },
        { comunId: columnaId, tablero: { id: tableroId } },
      ],
      loadEagerRelations: false,
    });
    if (!columna) {
      throw new NotFoundException(`Columna ${columnaId} no encontrada`);
    }
    return columna;
  }

  async deleteCard(tableroId: string, tarjetaId: string): Promise<Tablero> {
    await this.tableroDe(tableroId, tarjetaId);
    await this.tarjetaRepo.delete(tarjetaId);
    return this.findById(tableroId);
  }

  /** Cambia quién lleva la tarjeta y se lo comunica. Con null, se queda sin responsable. */
  async asignar(
    tableroId: string,
    tarjetaId: string,
    usuarioId: string | null,
    autor: Autor,
  ): Promise<Tablero> {
    const suTablero = await this.tableroDe(tableroId, tarjetaId);
    const tarjeta = await this.tarjetaRepo.findOne({
      where: {
        id: tarjetaId,
        archivada: false,
        columna: { tablero: { id: suTablero } },
      },
      relations: { columna: { tablero: true } },
      loadEagerRelations: false,
    });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }
    const anterior = tarjeta.asignadoA ?? null;
    if ((anterior?.id ?? null) === usuarioId) return this.findById(tableroId);

    const { tablero } = tarjeta.columna!;
    const persona =
      usuarioId === null
        ? null
        : await this.asignacionService.exigirAsignable(
            usuarioId,
            tablero.tipo,
            tablero.id,
          );
    await this.tarjetaRepo.update(tarjetaId, {
      asignadoA: persona && this.asignacionService.datosDe(persona),
      fechaActividad: new Date(),
    });

    await this.historialService.anotar(
      tarjetaId,
      persona
        ? `Asignada a ${persona.nombre}.`
        : `${anterior!.nombre} deja de ser responsable.`,
      autor.nombre,
    );
    if (persona) {
      await this.asignacionService.avisar(
        persona.id,
        `${autor.nombre} te ha asignado esta tarjeta.`,
        tarjeta,
        tablero,
        autor,
      );
    }
    return this.findById(tableroId);
  }

  async historial(tableroId: string, tarjetaId: string) {
    await this.tableroDe(tableroId, tarjetaId);
    return this.historialService.listar(tarjetaId);
  }

  async moveCard(
    tableroId: string,
    tarjetaId: string,
    destinoColumnaId: string,
    usuario: Autor,
  ): Promise<Tablero> {
    const suTablero = await this.tableroDe(tableroId, tarjetaId);
    const tarjeta = await this.tarjetaRepo.findOne({
      where: {
        id: tarjetaId,
        archivada: false,
        columna: { tablero: { id: suTablero } },
      },
      relations: { columna: true },
      loadEagerRelations: false,
    });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }

    const destino = await this.columnaDestino(suTablero, destinoColumnaId);

    const origen = tarjeta.columna!;
    const cambiaColumna = origen.id !== destino.id;
    await this.tarjetaRepo.update(tarjetaId, {
      columna: { id: destino.id },
      fechaActividad: new Date(),
    });

    if (cambiaColumna) {
      await this.estanciasService.actualizar();
      await this.historialService.anotar(
        tarjetaId,
        `Movida de «${origen.nombre}» a «${destino.nombre}».`,
        usuario.nombre,
      );
      await this.motorReglas.aplicar(tarjetaId, ['entra_columna'], usuario);
    }
    return this.findById(tableroId);
  }

  async addComment(
    tableroId: string,
    tarjetaId: string,
    dto: CrearComentarioDto,
    autor: AutorComentario,
  ): Promise<Tarjeta> {
    const suTablero = await this.tableroDe(tableroId, tarjetaId);
    const tarjeta = await this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .leftJoinAndSelect('tarjeta.columna', 'columna')
      .leftJoinAndSelect('columna.tablero', 'tablero')
      .where('tarjeta.id = :tarjetaId', { tarjetaId })
      .getOne();
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }
    // Una completada ya no está en ninguna columna
    const tablero = tarjeta.columna?.tablero ?? {
      id: suTablero,
      nombre: tarjeta.origenTableroNombre ?? '',
      tipo: seccionDeTablero(suTablero),
    };

    await this.comentariosService.crear(dto, autor, {
      relacion: { tarjeta: { id: tarjetaId } },
      aviso: {
        tableroId: tablero.id,
        tableroTipo: tablero.tipo,
        tableroNombre: tablero.nombre,
        tarjetaId,
        tarjetaTitulo: tarjeta.titulo,
      },
    });

    await this.tarjetaRepo.update(tarjetaId, { fechaActividad: new Date() });

    const actualizada = await this.tarjetaRepo.findOne({
      where: { id: tarjetaId },
      relations: ['comentarios'],
    });
    return actualizada as any;
  }

  async search(query: string, tipo?: Seccion): Promise<Tarjeta[]> {
    const q = query.toLowerCase().trim();
    if (!q) return [];

    const builder = this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .leftJoinAndSelect('tarjeta.columna', 'columna')
      .leftJoinAndSelect('columna.tablero', 'tablero')
      .leftJoinAndSelect('tarjeta.comentarios', 'comentario')
      .where('tarjeta.archivada = :archivada', { archivada: false })
      .andWhere(
        '(LOWER(tarjeta.titulo) LIKE :q OR LOWER(tarjeta.descripcionDetalle) LIKE :q)',
        { q: `%${q}%` },
      );

    if (tipo) {
      builder.andWhere('tablero.tipo = :tipo', { tipo });
    }

    const resultados = await builder.getMany();
    return resultados.map((r) => ({
      ...r,
      origenTableroId: r.columna?.tablero?.id,
      origenTableroNombre: r.columna?.tablero?.nombre,
      origenColumnaNombre: r.columna?.nombre,
    })) as any;
  }
}
