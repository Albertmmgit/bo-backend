import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IncidenciaGarantiaEntity } from '../database/entities';
import {
  AutorComentario,
  ComentariosService,
} from '../comentarios/comentarios.service';
import { avisoVigente } from '../common/etiquetados';
import { AvisoResuelta } from '../common/interfaces';
import { hoy, sumarDias } from '../common/fechas';
import {
  DIAS_CADUCIDAD_FICHAJE,
  DIAS_INCIDENCIA_GARANTIA,
} from '../common/plazos';
import { enSerie } from '../common/en-serie';
import { CatalogoIncidenciasService } from '../incidencias/incidencias.service';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';
import {
  ActualizarIncidenciaDto,
  CrearIncidenciaDto,
  IncidenciaImportadaDto,
} from './dto/incidencias.dto';
import { EnviadosPorOr, GarantiasService } from './garantias.service';
import { calcularIncidencia, tipoDe } from './reglas';

/** La incidencia con las columnas que se calculan al leerla. */
export type IncidenciaGarantia = IncidenciaGarantiaEntity &
  ReturnType<typeof calcularIncidencia> & {
    /** AAAA-MM-DD, según los plazos de common/plazos.ts. */
    fechaLimite: string;
  };

/** Cómo se nombra en los avisos y en Mi día. */
export const referenciaDe = (i: { or: string; expediente: string }): string =>
  i.or ? `OR ${i.or}` : i.expediente;

@Injectable()
export class IncidenciasService {
  constructor(
    @InjectRepository(IncidenciaGarantiaEntity)
    private readonly incidenciaRepo: Repository<IncidenciaGarantiaEntity>,
    private readonly garantiasService: GarantiasService,
    private readonly comentariosService: ComentariosService,
    private readonly catalogoIncidencias: CatalogoIncidenciasService,
  ) {}

  async findAll(): Promise<IncidenciaGarantia[]> {
    const [incidencias, enviados] = await Promise.all([
      this.incidenciaRepo.find({
        relations: { comentarios: true },
        order: { fecha: 'DESC' },
      }),
      this.garantiasService.enviadosPorOr(),
    ]);
    return incidencias.map((i) => this.calcular(i, enviados));
  }

  async findOne(id: string): Promise<IncidenciaGarantia> {
    return this.calcular(
      await this.buscar(id),
      await this.garantiasService.enviadosPorOr(),
    );
  }

  async crear(dto: CrearIncidenciaDto): Promise<IncidenciaGarantia> {
    const exp = dto.expediente
      ? await this.garantiasService.findByExpediente(dto.expediente)
      : null;
    if (!exp && !dto.or) {
      throw new BadRequestException('Indica la OR de la incidencia.');
    }
    await this.catalogoIncidencias.comprobar('garantias', dto.incidencia);
    if (exp) {
      const suyas = await this.incidenciaRepo.findBy({
        expediente: exp.expediente,
        listo: false,
      });
      const enviados = await this.garantiasService.enviadosPorOr();
      if (suyas.some((i) => this.calcular(i, enviados).pendiente)) {
        throw new ConflictException('Ya tiene una incidencia pendiente.');
      }
    }

    const id = `inc-${randomUUID()}`;
    await this.incidenciaRepo.save({
      ...dto,
      ...this.resolucion(dto),
      id,
      fecha: dto.fecha || hoy(),
      or: dto.or || exp?.or || '',
      taller: dto.taller || exp?.taller || '',
      tipo: dto.tipo ?? (exp ? tipoDe(exp) : 'W'),
      ultimoFichaje: dto.ultimoFichaje || exp?.ultimoFichaje || '',
    });
    return this.findOne(id);
  }

  async actualizar(
    id: string,
    datos: ActualizarIncidenciaDto,
  ): Promise<IncidenciaGarantia> {
    const incidencia = await this.buscar(id);
    if (datos.incidencia && datos.incidencia !== incidencia.incidencia) {
      await this.catalogoIncidencias.comprobar('garantias', datos.incidencia);
    }
    const listo = datos.listo ?? incidencia.listo;
    await this.incidenciaRepo.save({
      ...datos,
      ...this.resolucion({
        listo,
        fechaResolucion: datos.fechaResolucion ?? incidencia.fechaResolucion,
      }),
      ...(incidencia.listo && !listo && { avisoResuelta: null }),
      id,
    });
    return this.findOne(id);
  }

  /** La misma OR con la misma incidencia y fecha no se repite. */
  importar(
    items: IncidenciaImportadaDto[],
  ): Promise<{ creados: number; duplicados: number }> {
    return enSerie('importar incidencias', async () => {
      const clave = (i: IncidenciaImportadaDto) =>
        [i.or, i.incidencia, i.fecha].map((v) => v ?? '').join('|');
      const vistas = new Set((await this.incidenciaRepo.find()).map(clave));
      const nuevas = items.filter((i) => {
        if (vistas.has(clave(i))) return false;
        vistas.add(clave(i));
        return true;
      });
      await this.incidenciaRepo.save(
        nuevas.map((i) => ({
          ...i,
          id: `inc-${randomUUID()}`,
          fecha: i.fecha || hoy(),
        })),
        { chunk: 100 },
      );
      return {
        creados: nuevas.length,
        duplicados: items.length - nuevas.length,
      };
    });
  }

  /** LISTO pone la fecha de resolución; al quitarlo, se borra. */
  private resolucion({
    listo = false,
    fechaResolucion,
  }: Pick<ActualizarIncidenciaDto, 'listo' | 'fechaResolucion'>) {
    return { listo, fechaResolucion: listo ? fechaResolucion || hoy() : '' };
  }

  async comentar(
    id: string,
    dto: CrearComentarioDto,
    autor: AutorComentario,
  ): Promise<IncidenciaGarantia> {
    const inc = await this.buscar(id);
    const { avisados, porEmail } = await this.comentariosService.crear(
      dto,
      autor,
      {
        relacion: { incidencia: { id } },
        aviso: {
          tableroId: 'garantias',
          tableroTipo: 'garantias',
          tableroNombre: 'Garantías',
          tarjetaId: id,
          tarjetaTitulo: `${referenciaDe(inc)} · ${inc.incidencia}`,
        },
      },
    );
    if (avisados) {
      await this.incidenciaRepo.update(id, {
        incidenciaComunicada: true,
        // Un aviso solo en la aplicación no debe borrar que ya se envió un correo
        comunicacion: porEmail
          ? 'SE ENVIO MAIL'
          : inc.comunicacion || 'AVISO EN LA APP',
      });
    }
    return this.findOne(id);
  }

  async guardarAvisoResuelta(id: string, aviso: AvisoResuelta): Promise<void> {
    await this.incidenciaRepo.update(id, { avisoResuelta: aviso });
  }

  private async buscar(id: string): Promise<IncidenciaGarantiaEntity> {
    const incidencia = await this.incidenciaRepo.findOne({
      where: { id },
      relations: { comentarios: true },
    });
    if (!incidencia) {
      throw new NotFoundException(`Incidencia ${id} no encontrada`);
    }
    return incidencia;
  }

  private calcular(
    inc: IncidenciaGarantiaEntity,
    { campanas, mecanica, tipos }: EnviadosPorOr,
  ): IncidenciaGarantia {
    const or = inc.or.trim();
    // Por su expediente también, por si se anotó antes de tener la OR
    const suTipo = tipos.get(inc.expediente);
    const calculadas = calcularIncidencia(
      inc,
      {
        enCampanas: suTipo === 'C' || (!!or && campanas.has(or)),
        enMecanica: suTipo === 'W' || (!!or && mecanica.has(or)),
      },
      hoy(),
    );
    return {
      ...inc,
      ...calculadas,
      avisoResuelta: avisoVigente(inc.avisoResuelta, inc.comentarios),
      fechaLimite: /^\d{4}-\d{2}-\d{2}/.test(inc.ultimoFichaje)
        ? sumarDias(inc.ultimoFichaje, DIAS_CADUCIDAD_FICHAJE)
        : sumarDias(inc.fecha, DIAS_INCIDENCIA_GARANTIA),
    };
  }
}
