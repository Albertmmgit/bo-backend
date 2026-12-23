import { randomUUID } from 'crypto';
import {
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
import { DIAS_INCIDENCIA_GARANTIA } from '../common/plazos';
import { CatalogoIncidenciasService } from '../incidencias/incidencias.service';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';
import { ActualizarIncidenciaDto, CrearIncidenciaDto } from './dto/incidencias.dto';
import { GarantiasService } from './garantias.service';

/** La incidencia con su plazo, que se calcula al leerla. */
export type IncidenciaGarantia = IncidenciaGarantiaEntity & {
  /** AAAA-MM-DD, según el plazo de common/plazos.ts. */
  fechaLimite: string;
};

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
    const incidencias = await this.incidenciaRepo.find({
      relations: { comentarios: true },
      order: { fecha: 'DESC' },
    });
    return incidencias.map((i) => this.conPlazos(i));
  }

  async findOne(id: string): Promise<IncidenciaGarantia> {
    return this.conPlazos(await this.buscar(id));
  }

  async crear(dto: CrearIncidenciaDto): Promise<IncidenciaGarantia> {
    const exp = await this.garantiasService.findByExpediente(dto.expediente);
    await this.catalogoIncidencias.comprobar('garantias', dto.incidencia);
    const abierta = await this.incidenciaRepo.existsBy({
      expediente: dto.expediente,
      estado: 'PENDIENTE',
    });
    if (abierta) {
      throw new ConflictException(
        `${dto.expediente} ya tiene una incidencia pendiente`,
      );
    }

    const nueva = this.incidenciaRepo.create({
      id: `inc-${randomUUID()}`,
      expediente: dto.expediente,
      fecha: hoy(),
      taller: exp.taller,
      or: exp.refOE,
      tipo: dto.tipo ?? 'W',
      incidencia: dto.incidencia,
      caducada: dto.caducada ?? false,
      observaciones: dto.observaciones ?? '',
    });
    this.aplicarEstado(nueva, dto.estado ?? 'PENDIENTE');
    await this.incidenciaRepo.save(nueva);
    return this.findOne(nueva.id);
  }

  async actualizar(
    id: string,
    { estado, ...datos }: ActualizarIncidenciaDto,
  ): Promise<IncidenciaGarantia> {
    const incidencia = await this.buscar(id);
    if (datos.incidencia && datos.incidencia !== incidencia.incidencia) {
      await this.catalogoIncidencias.comprobar('garantias', datos.incidencia);
    }
    Object.assign(incidencia, datos);
    if (estado && estado !== incidencia.estado) {
      this.aplicarEstado(incidencia, estado);
    }
    const { comentarios, ...columnas } = incidencia;
    await this.incidenciaRepo.save(columnas);
    return this.findOne(id);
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
          tarjetaTitulo: `${inc.expediente || `O/R ${inc.or}`} · ${inc.incidencia}`,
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

  private aplicarEstado(inc: IncidenciaGarantiaEntity, estado: string): void {
    inc.estado = estado;
    if (inc.tipo === 'C' || inc.estadoCampana) inc.estadoCampana = estado;
    inc.fechaResolucion = estado === 'PENDIENTE' ? '' : hoy();
    if (estado === 'PENDIENTE') inc.avisoResuelta = null;
    inc.tiempoDesdeNotificacion = null; // Se vuelve a calcular con las fechas
  }

  private conPlazos(inc: IncidenciaGarantiaEntity): IncidenciaGarantia {
    // Una pendiente sigue sumando días aunque llegara con un valor guardado
    if (inc.tiempoDesdeNotificacion === null || inc.estado === 'PENDIENTE') {
      const dias =
        (Date.parse(inc.fechaResolucion || hoy()) - Date.parse(inc.fecha)) /
        86_400_000;
      inc.tiempoDesdeNotificacion = Math.max(0, Math.round(dias) || 0);
    }
    return {
      ...inc,
      avisoResuelta: avisoVigente(inc.avisoResuelta, inc.comentarios),
      fechaLimite: sumarDias(inc.fecha, DIAS_INCIDENCIA_GARANTIA),
    };
  }
}
