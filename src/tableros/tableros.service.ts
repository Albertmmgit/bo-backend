import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
} from '../database/entities';
import { nuevoId } from '../common/nuevo-id';
import { hoy, sumarDias } from '../common/fechas';
import { DIAS_TARJETA } from '../common/plazos';
import {
  Seccion,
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
import { IncidenciasTarjetaService } from './incidencias-tarjeta.service';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';

const COLUMNAS_INICIALES = [
  { nombre: 'Pendiente', color: '#64748b' },
  { nombre: 'En proceso', color: '#f59e0b' },
  { nombre: 'Completado', color: '#10b981' },
];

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
    private readonly asignacionService: AsignacionService,
    private readonly historialService: HistorialService,
    private readonly estanciasService: EstanciasService,
    private readonly motorReglas: MotorReglasService,
  ) {}

  async findAll(tipo?: Seccion): Promise<Tablero[]> {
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
      // Orden de creación: los primeros tableros tienen ids cortos y el resto, la fecha
      .orderBy('LENGTH(tablero.id)', 'ASC')
      .addOrderBy('tablero.id', 'ASC')
      .addOrderBy('columna.orden', 'ASC');

    if (tipo) {
      query.where('tablero.tipo = :tipo', { tipo });
    }

    const tableros = await query.getMany();
    tableros.forEach(ordenarTarjetas);
    return tableros as any;
  }

  async findById(id: string): Promise<Tablero> {
    const tablero = await this.tableroRepo
      .createQueryBuilder('tablero')
      .leftJoinAndSelect('tablero.columnas', 'columna')
      .leftJoinAndSelect(
        'columna.tarjetas',
        'tarjeta',
        'tarjeta.archivada = :archivada',
        { archivada: false },
      )
      .leftJoinAndSelect('tarjeta.comentarios', 'comentario')
      .where('tablero.id = :id', { id })
      .orderBy('columna.orden', 'ASC')
      .getOne();

    if (!tablero) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }

    ordenarTarjetas(tablero);
    return tablero as any;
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
    await this.columnaRepo.save(
      COLUMNAS_INICIALES.map((columna, orden) =>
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
    const res = await this.tableroRepo.delete(id);
    if (!res.affected) {
      throw new NotFoundException(`Tablero con ID ${id} no encontrado`);
    }
    return { success: true };
  }

  // --- COLUMNAS ---

  async addColumn(tableroId: string, columna: ColumnaDto): Promise<Tablero> {
    const tablero = await this.findById(tableroId);
    if (columna.id) await this.comprobarColumna(tableroId, columna.id);
    // Tras la última, no según cuántas hay: al borrar una intermedia quedan huecos
    const ultima = await this.columnaRepo.maximum('orden', {
      tablero: { id: tableroId },
    });

    const nueva = this.columnaRepo.create({
      id: columna.id || nuevoId('col-'),
      nombre: columna.nombre,
      color: columna.color || '#64748b',
      orden: (ultima ?? -1) + 1,
      tablero: tablero as any,
    });
    await this.columnaRepo.save(nueva);
    return this.findById(tableroId);
  }

  async updateColumn(
    tableroId: string,
    columnaId: string,
    datos: ActualizarColumnaDto,
  ): Promise<Tablero> {
    const col = await this.columnaRepo.findOne({
      where: { id: columnaId, tablero: { id: tableroId } },
    });
    if (!col) {
      throw new NotFoundException(`Columna ${columnaId} no encontrada`);
    }
    if (datos.nombre) col.nombre = datos.nombre;
    if (datos.color) col.color = datos.color;
    await this.columnaRepo.save(col);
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
    for (const [orden, id] of ids.entries()) {
      await this.columnaRepo.update(id, { orden });
    }
    return this.findById(tableroId);
  }

  async deleteColumn(tableroId: string, columnaId: string): Promise<Tablero> {
    await this.comprobarColumna(tableroId, columnaId);
    await this.columnaRepo.delete(columnaId);
    return this.findById(tableroId);
  }

  // --- TARJETAS ---

  async addCard(
    tableroId: string,
    columnaId: string,
    tarjeta: TarjetaDto,
    usuario: Autor,
  ): Promise<Tablero> {
    const columna = await this.columnaRepo.findOne({
      where: { id: columnaId, tablero: { id: tableroId } },
      loadEagerRelations: false,
    });
    if (!columna) {
      throw new NotFoundException(`Columna ${columnaId} no encontrada`);
    }

    // Repetir la petición no molesta, pero no se puede ocupar el id de otra tarjeta
    if (
      tarjeta.id &&
      (await this.tarjetaRepo.existsBy({ id: tarjeta.id })) &&
      !(await this.tarjetaRepo.existsBy({
        id: tarjeta.id,
        archivada: false,
        columna: { id: columnaId },
      }))
    ) {
      throw new ConflictException(`Ya existe una tarjeta con ID ${tarjeta.id}`);
    }

    const nueva = this.tarjetaRepo.create({
      id: tarjeta.id || nuevoId('t-'),
      titulo: tarjeta.titulo,
      descripcion: tarjeta.descripcion || '',
      descripcionDetalle: tarjeta.descripcionDetalle || '',
      etiquetas: tarjeta.etiquetas || [],
      prioridad: tarjeta.prioridad || 'media',
      incidencia: tarjeta.incidencia || 'Sin incidencia',
      fechaCreacion: tarjeta.fechaCreacion
        ? new Date(tarjeta.fechaCreacion)
        : new Date(),
      asignadoA: null,
      reglasAplicadas: true,
      factura: tarjeta.factura,
      metodoTramitacion: tarjeta.metodoTramitacion,
      fechaLimite:
        tarjeta.fechaLimite ??
        sumarDias(hoy(), DIAS_TARJETA[tarjeta.prioridad || 'media']),
      fechaActividad: new Date(),
      archivada: false,
      columna,
    });
    await this.tarjetaRepo.save(nueva);
    await this.estanciasService.actualizar();
    await this.incidenciasService.registrarCambio(
      nueva,
      undefined,
      tableroId,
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
    await this.comprobarTarjeta(tableroId, tarjeta.id);
    const existe = await this.tarjetaRepo.findOne({
      where: { id: tarjeta.id },
      // Sin cargar comentarios: al guardar podría desvincular uno recién añadido
      loadEagerRelations: false,
    });
    if (!existe) {
      throw new NotFoundException(`Tarjeta ${tarjeta.id} no encontrada`);
    }

    const incidenciaAnterior = existe.incidencia;
    existe.titulo = tarjeta.titulo || existe.titulo;
    existe.descripcion = tarjeta.descripcion !== undefined ? tarjeta.descripcion : existe.descripcion;
    existe.descripcionDetalle =
      tarjeta.descripcionDetalle !== undefined
        ? tarjeta.descripcionDetalle
        : existe.descripcionDetalle;
    existe.prioridad = tarjeta.prioridad || existe.prioridad;
    existe.incidencia = tarjeta.incidencia || existe.incidencia;
    if (tarjeta.factura !== undefined) existe.factura = tarjeta.factura;
    if (tarjeta.metodoTramitacion !== undefined) existe.metodoTramitacion = tarjeta.metodoTramitacion;
    if (tarjeta.etiquetas) existe.etiquetas = tarjeta.etiquetas;
    if (tarjeta.fechaLimite !== undefined) {
      existe.fechaLimite = tarjeta.fechaLimite;
    }
    existe.fechaActividad = new Date();

    await this.tarjetaRepo.save(existe);
    await this.incidenciasService.registrarCambio(
      existe,
      incidenciaAnterior,
      tableroId,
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

  /** Rechaza la operación si la tarjeta existe pero es de otro tablero. */
  async comprobarTarjeta(tableroId: string, tarjetaId: string): Promise<void> {
    const tarjeta = await this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .leftJoinAndSelect('tarjeta.columna', 'columna')
      .leftJoinAndSelect('columna.tablero', 'tablero')
      .where('tarjeta.id = :tarjetaId', { tarjetaId })
      .getOne();
    if (!tarjeta) return;

    const suTablero = tarjeta.columna?.tablero?.id ?? tarjeta.origenTableroId;
    if (suTablero !== tableroId) {
      throw new NotFoundException(
        `La tarjeta ${tarjetaId} no pertenece al tablero ${tableroId}`,
      );
    }
  }

  /** Rechaza la operación si la columna existe pero es de otro tablero. */
  private async comprobarColumna(
    tableroId: string,
    columnaId: string,
  ): Promise<void> {
    const columna = await this.columnaRepo.findOne({
      where: { id: columnaId },
      relations: { tablero: true },
      loadEagerRelations: false,
    });
    if (columna && columna.tablero?.id !== tableroId) {
      throw new NotFoundException(
        `La columna ${columnaId} no pertenece al tablero ${tableroId}`,
      );
    }
  }

  async deleteCard(tableroId: string, tarjetaId: string): Promise<Tablero> {
    await this.comprobarTarjeta(tableroId, tarjetaId);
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
    const tarjeta = await this.tarjetaRepo.findOne({
      where: {
        id: tarjetaId,
        archivada: false,
        columna: { tablero: { id: tableroId } },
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
        : await this.asignacionService.exigirAsignable(usuarioId, tablero.tipo);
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
    await this.comprobarTarjeta(tableroId, tarjetaId);
    return this.historialService.listar(tarjetaId);
  }

  async moveCard(
    tableroId: string,
    tarjetaId: string,
    destinoColumnaId: string,
    usuario: Autor,
  ): Promise<Tablero> {
    const tarjeta = await this.tarjetaRepo.findOne({
      where: {
        id: tarjetaId,
        archivada: false,
        columna: { tablero: { id: tableroId } },
      },
      relations: { columna: true },
      loadEagerRelations: false,
    });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }

    const destino = await this.columnaRepo.findOne({
      where: { id: destinoColumnaId, tablero: { id: tableroId } },
      loadEagerRelations: false,
    });
    if (!destino) {
      throw new NotFoundException(`Columna destino ${destinoColumnaId} no encontrada`);
    }

    const origen = tarjeta.columna!;
    const cambiaColumna = origen.id !== destino.id;
    await this.tarjetaRepo.update(tarjetaId, {
      columna: { id: destinoColumnaId },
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
    const tarjeta = await this.tarjetaRepo
      .createQueryBuilder('tarjeta')
      .innerJoinAndSelect('tarjeta.columna', 'columna')
      .innerJoinAndSelect('columna.tablero', 'tablero')
      .where('tarjeta.id = :tarjetaId', { tarjetaId })
      .andWhere('tablero.id = :tableroId', { tableroId })
      .getOne();
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }
    const tablero = tarjeta.columna!.tablero;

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
        '(LOWER(tarjeta.titulo) LIKE :q OR LOWER(tarjeta.descripcion) LIKE :q OR LOWER(tarjeta.descripcionDetalle) LIKE :q)',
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
