import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Like, Repository } from 'typeorm';
import { ExpedienteGarantiaEntity } from '../database/entities';
import { EstadoEnvio, ExpedienteGarantia } from '../common/interfaces';
import { enSerie } from '../common/en-serie';
import {
  ActualizarExpedienteDto,
  CrearExpedienteDto,
  ExpedienteImportadoDto,
  GuardarExpedienteDto,
} from './dto/garantias.dto';

/** Los expedientes se numeran de uno en uno, para no repetir el número. */
const NUMERAR = 'numerar expedientes';

@Injectable()
export class GarantiasService {
  constructor(
    @InjectRepository(ExpedienteGarantiaEntity)
    private readonly garantiaRepo: Repository<ExpedienteGarantiaEntity>,
  ) {}

  async findAll(estado?: string): Promise<ExpedienteGarantia[]> {
    if (estado) {
      return this.garantiaRepo.find({
        where: { estado },
        order: { fechaApertura: 'DESC' },
      });
    }
    return this.garantiaRepo.find({
      order: { fechaApertura: 'DESC' },
    });
  }

  async findByExpediente(expediente: string): Promise<ExpedienteGarantia> {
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
  async saveAll(items: GuardarExpedienteDto[]): Promise<ExpedienteGarantia[]> {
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

  /** Añade los expedientes nuevos como pendientes; los que ya existen no se tocan. */
  importar(
    items: ExpedienteImportadoDto[],
  ): Promise<{ creados: ExpedienteGarantia[]; duplicados: number }> {
    return enSerie(NUMERAR, () => this.importarNuevos(items));
  }

  private async importarNuevos(items: ExpedienteImportadoDto[]) {
    const existentes = await this.garantiaRepo.find();
    const numeros = new Set(existentes.map((e) => e.expediente));
    const claves = new Set(existentes.map((e) => this.claveDuplicado(e)));
    let numero = await this.ultimoNumero();

    const nuevos: ExpedienteGarantiaEntity[] = [];
    let duplicados = 0;
    for (const item of items) {
      const clave = this.claveDuplicado(item);
      if (
        claves.has(clave) ||
        (item.expediente && numeros.has(item.expediente))
      ) {
        duplicados++;
        continue;
      }
      let expediente = item.expediente;
      if (!expediente) {
        do {
          expediente = this.formatearNumero(++numero);
        } while (numeros.has(expediente));
      }
      claves.add(clave);
      numeros.add(expediente);
      nuevos.push(
        this.garantiaRepo.create({
          ...item,
          expediente,
          estado: item.estado || 'En Revisión',
          estadoEnvio: 'PENDIENTE',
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
    return { estadoEnvio, fechaEnvio };
  }

  /** Mismo vehículo y misma Ref. O/E (o, si no hay, misma fecha y descripción). */
  private claveDuplicado(
    e: Pick<
      ExpedienteImportadoDto,
      'matricula' | 'refOE' | 'fechaApertura' | 'tipoAveria'
    >,
  ): string {
    const matricula = e.matricula.replace(/[^a-z0-9]/gi, '').toUpperCase();
    const refOE = e.refOE?.trim();
    return refOE
      ? `${matricula}|OE|${refOE}`
      : `${matricula}|${e.fechaApertura ?? ''}|${(e.tipoAveria ?? '').trim().toLowerCase()}`;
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

  create(item: CrearExpedienteDto): Promise<ExpedienteGarantia> {
    return enSerie(NUMERAR, () => this.crearNuevo(item));
  }

  private async crearNuevo(
    item: CrearExpedienteDto,
  ): Promise<ExpedienteGarantia> {
    if (
      item.expediente &&
      (await this.garantiaRepo.existsBy({ expediente: item.expediente }))
    ) {
      throw new ConflictException(
        `Ya existe el expediente ${item.expediente}.`,
      );
    }
    const nuevo = this.garantiaRepo.create({
      expediente: item.expediente ||
        this.formatearNumero((await this.ultimoNumero()) + 1),
      matricula: item.matricula || '',
      marcaModelo: item.marcaModelo || '',
      cliente: item.cliente || '',
      tipoAveria: item.tipoAveria || '',
      estado: item.estado || 'En Revisión',
      costeEstimado: item.costeEstimado || 0,
      fechaApertura:
        item.fechaApertura || new Date().toISOString().split('T')[0],
      observaciones: item.observaciones || '',
    });
    await this.garantiaRepo.insert(nuevo);
    return this.findByExpediente(nuevo.expediente);
  }

  async update(
    expediente: string,
    datos: ActualizarExpedienteDto,
  ): Promise<ExpedienteGarantia> {
    await this.findByExpediente(expediente);
    await this.garantiaRepo.save({ ...datos, expediente });
    return this.findByExpediente(expediente);
  }
}
