import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { puedeVer } from '../auth/permisos';
import { hoy, sumarDias } from '../common/fechas';
import {
  InformeDiarioEntity,
  InformeDiarioEnvioEntity,
  UsuarioEntity,
} from '../database/entities';
import { EmailService } from '../notificaciones/email.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ContenidoInformeService } from './contenido-informe.service';
import { InformeDiarioDto } from './informe-diario.dto';

@Injectable()
export class InformesDiariosService {
  constructor(
    @InjectRepository(InformeDiarioEntity)
    private readonly informeRepo: Repository<InformeDiarioEntity>,
    @InjectRepository(InformeDiarioEnvioEntity)
    private readonly envioRepo: Repository<InformeDiarioEnvioEntity>,
    private readonly contenidoService: ContenidoInformeService,
    private readonly usuariosService: UsuariosService,
    private readonly emailService: EmailService,
  ) {}

  async listar() {
    const [informes, envios] = await Promise.all([
      this.informeRepo.find({ order: { nombre: 'ASC' } }),
      this.envioRepo.find(),
    ]);
    return {
      emailDisponible: this.emailService.disponible,
      informes: informes.map((i) => ({
        ...i,
        envios: envios
          .filter((e) => e.informeId === i.id)
          .map(({ usuarioId, fecha, resultado }) => ({
            usuarioId,
            fecha,
            resultado,
          })),
      })),
    };
  }

  async crear(dto: InformeDiarioDto): Promise<InformeDiarioEntity> {
    return this.informeRepo.save({
      id: `inf-${randomUUID()}`,
      ...(await this.datosDe(dto)),
    });
  }

  async actualizar(
    id: string,
    dto: InformeDiarioDto,
  ): Promise<InformeDiarioEntity> {
    const informe = await this.informeRepo.findOneBy({ id });
    if (!informe) throw new NotFoundException('Informe no encontrado.');
    return this.informeRepo.save(
      Object.assign(informe, await this.datosDe(dto)),
    );
  }

  async eliminar(id: string): Promise<void> {
    const { affected } = await this.informeRepo.delete(id);
    if (!affected) throw new NotFoundException('Informe no encontrado.');
    await this.envioRepo.delete({ informeId: id });
  }

  /** El email que recibiría ahora esa persona, sin enviarlo ni guardar nada. */
  async vistaPrevia(
    dto: InformeDiarioDto,
    destinatarioId: string,
    solicitante: UsuarioEntity,
  ) {
    const datos = await this.datosDe(dto);
    const [destinatario] = await this.usuariosService.findActivosByIds([
      destinatarioId,
    ]);
    if (!destinatario || !datos.destinatarios.includes(destinatario.id)) {
      throw new BadRequestException('Elige una persona que reciba el informe.');
    }
    const resumen = await this.contenidoService.preparar(
      { id: '', ...datos },
      destinatario,
      destinatario.id === solicitante.id,
    );
    return { asunto: resumen?.asunto ?? '', html: resumen?.html ?? '' };
  }

  private async datosDe(
    dto: InformeDiarioDto,
  ): Promise<Omit<InformeDiarioEntity, 'id'>> {
    const usuarios = dto.alcance === 'usuarios' ? dto.usuarios! : [];
    const seccion = dto.alcance === 'seccion' ? dto.seccion! : null;
    const todos = new Map(
      (await this.usuariosService.findAll()).map((u) => [u.id, u]),
    );
    if ([...dto.destinatarios, ...usuarios].some((id) => !todos.has(id))) {
      throw new BadRequestException('Alguna de las personas ya no existe.');
    }
    const sinAcceso = dto.destinatarios
      .map((id) => todos.get(id)!)
      .filter((u) => seccion && !puedeVer(u, seccion));
    if (sinAcceso.length) {
      throw new BadRequestException(
        `No tienen acceso a esa sección: ${sinAcceso.map((u) => u.nombre).join(', ')}.`,
      );
    }
    const ahora = new Date().toTimeString().slice(0, 5);
    return {
      nombre: dto.nombre,
      activo: dto.activo,
      hora: dto.hora,
      destinatarios: dto.destinatarios,
      contenido: dto.contenido,
      alcance: dto.alcance,
      usuarios,
      seccion,
      desde: dto.hora > ahora ? hoy() : sumarDias(hoy(), 1),
    };
  }
}
