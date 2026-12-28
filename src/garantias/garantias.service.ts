import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Like, Not, Repository } from 'typeorm';
import { ExpedienteGarantiaEntity } from '../database/entities';
import { EstadoEnvio, TipoGarantia } from '../common/interfaces';
import { hoy } from '../common/fechas';
import { enSerie } from '../common/en-serie';
import {
  ActualizarExpedienteDto,
  CrearExpedienteDto,
  ExpedienteImportadoDto,
  GuardarExpedienteDto,
} from './dto/garantias.dto';
import { tipoDe } from './reglas';

/** Los expedientes se numeran de uno en uno, para no repetir el número. */
const NUMERAR = 'numerar expedientes';

const POR_ENVIAR = 'PENDIENTE DE ENVIAR';

export interface EnviadosPorOr {
  campanas: Set<string>;
  mecanica: Set<string>;
  /** Estado de reclamación de cada OR de mecánica, enviada o no. */
  reclamaciones: Map<string, string>;
  /** De cada nº de expediente enviado. */
  tipos: Map<string, TipoGarantia>;
}

@Injectable()
export class GarantiasService {
  constructor(
    @InjectRepository(ExpedienteGarantiaEntity)
    private readonly garantiaRepo: Repository<ExpedienteGarantiaEntity>,
  ) {}

  async findAll(): Promise<ExpedienteGarantiaEntity[]> {
    await this.darPorEnviadosLosCargados();
    return this.garantiaRepo.find({
      order: { fechaApertura: 'DESC', expediente: 'DESC' },
    });
  }

  /** Lo que buscan las fórmulas de Incidencias y PWA en Campañas y Mecánica. */
  async enviadosPorOr(): Promise<EnviadosPorOr> {
    await this.darPorEnviadosLosCargados();
    const todos = await this.garantiaRepo.find({
      select: {
        expediente: true,
        or: true,
        tipo: true,
        descripcion: true,
        estadoReclamacion: true,
        estadoEnvio: true,
      },
      order: { fechaEnvio: 'ASC', expediente: 'ASC' },
    });
    const campanas = new Set<string>();
    const mecanica = new Set<string>();
    const reclamaciones = new Map<string, string>();
    const tipos = new Map<string, TipoGarantia>();
    for (const e of todos) {
      const tipo = tipoDe(e);
      const or = e.or.trim();
      const enviado = e.estadoEnvio !== 'PENDIENTE';
      if (enviado) tipos.set(e.expediente, tipo);
      if (!or) continue;
      if (enviado) (tipo === 'C' ? campanas : mecanica).add(or);
      if (tipo === 'W' && !reclamaciones.has(or)) {
        reclamaciones.set(or, e.estadoReclamacion);
      }
    }
    return { campanas, mecanica, reclamaciones, tipos };
  }

  /** Las filas que se cargan directamente en la base de datos con su fecha de envío. */
  private async darPorEnviadosLosCargados(): Promise<void> {
    await this.garantiaRepo.update(
      { estadoEnvio: 'PENDIENTE', fechaEnvio: Not(IsNull()) },
      { estadoEnvio: 'ENVIADO' },
    );
  }

  async findByExpediente(expediente: string): Promise<ExpedienteGarantiaEntity> {
    const encontrado = await this.garantiaRepo.findOne({
      where: { expediente },
    });
    if (!encontrado) {
      throw new NotFoundException(
        `Expediente de garantía ${expediente} no encontrado`,
      );
    }
    return encontrado;
  }

  /**
   * Guarda los campos recibidos de los expedientes sin enviar y devuelve solo esos: si otro
   * usuario ya ha enviado alguno, no se modifica ni se vuelve a enviar.
   */
  async saveAll(items: GuardarExpedienteDto[]): Promise<ExpedienteGarantiaEntity[]> {
    const pendientes = new Set(
      (
        await this.garantiaRepo.find({
          select: { expediente: true },
          where: { estadoEnvio: 'PENDIENTE' },
        })
      ).map((e) => e.expediente),
    );
    const cambios = items.filter((i) => pendientes.has(i.expediente));
    await this.garantiaRepo.save(cambios, { chunk: 100 });
    return this.garantiaRepo.find({
      where: { expediente: In(cambios.map((c) => c.expediente)) },
      order: { fechaApertura: 'DESC' },
    });
  }

  /**
   * Añade los expedientes nuevos: como enviados si traen fecha de envío y, si no, como
   * pendientes. Los que ya existen no se tocan.
   */
  importar(
    items: ExpedienteImportadoDto[],
  ): Promise<{ creados: ExpedienteGarantiaEntity[]; duplicados: number }> {
    return enSerie(NUMERAR, () => this.importarNuevos(items));
  }

  private async importarNuevos(items: ExpedienteImportadoDto[]) {
    const existentes = await this.garantiaRepo.find();
    const claves = new Set(existentes.map((e) => this.claveDuplicado(e)));
    let numero = await this.ultimoNumero();

    const nuevos: ExpedienteGarantiaEntity[] = [];
    let duplicados = 0;
    for (const { fechaEnvio, ...item } of items) {
      const clave = this.claveDuplicado(item);
      if (claves.has(clave)) {
        duplicados++;
        continue;
      }
      claves.add(clave);
      const enviado = fechaEnvio && new Date(`${fechaEnvio}T12:00:00`);
      const conEnvio = enviado && !Number.isNaN(enviado.getTime());
      nuevos.push(
        this.garantiaRepo.create({
          ...item,
          expediente: this.formatearNumero(++numero),
          estadoReclamacion:
            item.estadoReclamacion || (conEnvio ? 'ENVIADO' : POR_ENVIAR),
          estadoEnvio: conEnvio ? 'ENVIADO' : 'PENDIENTE',
          fechaEnvio: conEnvio ? enviado : null,
        }),
      );
    }

    await this.garantiaRepo.save(nuevos, { chunk: 100 });
    // Releer para devolver también los valores por defecto
    const creados = await this.garantiaRepo.find({
      where: { expediente: In(nuevos.map((n) => n.expediente)) },
      order: { fechaApertura: 'DESC' },
    });
    return { creados, duplicados };
  }

  async cambiarEstadoEnvio(
    expedientes: string[],
    estadoEnvio: EstadoEnvio,
  ): Promise<{ estadoEnvio: EstadoEnvio; fechaEnvio: Date | null }> {
    const fechaEnvio = estadoEnvio === 'PENDIENTE' ? null : new Date();
    const res = await this.garantiaRepo.update(
      { expediente: In(expedientes) },
      { estadoEnvio, fechaEnvio },
    );
    if (!res.affected) {
      throw new NotFoundException('No se ha encontrado ningún expediente');
    }
    // La reclamación acompaña al envío mientras la marca no haya respondido
    const [antes, ahora] =
      estadoEnvio === 'PENDIENTE'
        ? [['ENVIADO'], POR_ENVIAR]
        : [[POR_ENVIAR, 'PENDIENTE ENVIAR', ''], 'ENVIADO'];
    await this.garantiaRepo.update(
      { expediente: In(expedientes), estadoReclamacion: In(antes) },
      { estadoReclamacion: ahora },
    );
    return { estadoEnvio, fechaEnvio };
  }

  /** La misma OR para la misma campaña o, si no hay OR, el mismo vehículo, fecha y descripción. */
  private claveDuplicado(e: ActualizarExpedienteDto): string {
    const limpio = (v?: string) =>
      (v ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
    return e.or
      ? ['OR', e.or.trim(), limpio(e.matricula), limpio(e.campana)].join('|')
      : [
          limpio(e.matricula),
          e.fechaApertura ?? '',
          (e.descripcion ?? '').trim().toLowerCase(),
        ].join('|');
  }

  private formatearNumero(numero: number): string {
    return `GAR-${new Date().getFullYear()}-${String(numero).padStart(4, '0')}`;
  }

  /** Número más alto usado este año, para no reutilizar uno existente. */
  private async ultimoNumero(): Promise<number> {
    const prefijo = `GAR-${new Date().getFullYear()}-`;
    const existentes = await this.garantiaRepo.find({
      select: { expediente: true },
      where: { expediente: Like(`${prefijo}%`) },
    });
    return existentes.reduce(
      (max, e) =>
        Math.max(max, parseInt(e.expediente.slice(prefijo.length), 10) || 0),
      0,
    );
  }

  create(item: CrearExpedienteDto): Promise<ExpedienteGarantiaEntity> {
    return enSerie(NUMERAR, () => this.crearNuevo(item));
  }

  private async crearNuevo(
    item: CrearExpedienteDto,
  ): Promise<ExpedienteGarantiaEntity> {
    if (
      item.expediente &&
      (await this.garantiaRepo.existsBy({ expediente: item.expediente }))
    ) {
      throw new ConflictException(
        `Ya existe el expediente ${item.expediente}.`,
      );
    }
    const nuevo = this.garantiaRepo.create({
      ...item,
      expediente:
        item.expediente ||
        this.formatearNumero((await this.ultimoNumero()) + 1),
      fechaApertura: item.fechaApertura || hoy(),
    });
    await this.garantiaRepo.insert(nuevo);
    return this.findByExpediente(nuevo.expediente);
  }

  async update(
    expediente: string,
    datos: ActualizarExpedienteDto,
  ): Promise<ExpedienteGarantiaEntity> {
    await this.findByExpediente(expediente);
    await this.garantiaRepo.save({ ...datos, expediente });
    return this.findByExpediente(expediente);
  }
}
