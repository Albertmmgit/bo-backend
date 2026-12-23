import { BadRequestException, Injectable } from '@nestjs/common';
import { puedeVer, puedeVerEn } from '../auth/permisos';
import { obtenerIniciales } from '../common/iniciales';
import { Seccion, UsuarioAsignado } from '../common/interfaces';
import {
  TableroEntity,
  TarjetaEntity,
  UsuarioEntity,
} from '../database/entities';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { UsuariosService } from '../usuarios/usuarios.service';

export type Autor = Pick<UsuarioEntity, 'id' | 'nombre' | 'avatarColor'>;

export const AUTOR_AUTOMATICO: Autor = {
  id: '',
  nombre: 'Automatización',
  avatarColor: '#5856d6',
};

@Injectable()
export class AsignacionService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly notificacionesService: NotificacionesService,
  ) {}

  /**
   * Persona activa y con acceso al tablero, o null si no puede llevar sus tarjetas. Sin
   * tablero basta con que tenga acceso a la sección.
   */
  async buscarAsignable(
    usuarioId: string,
    seccion: Seccion,
    tableroId?: string,
  ): Promise<UsuarioEntity | null> {
    const [usuario] = await this.usuariosService.findActivosByIds([usuarioId]);
    const tieneAcceso =
      usuario &&
      (tableroId === undefined
        ? puedeVer(usuario, seccion)
        : puedeVerEn(usuario, seccion, tableroId));
    return tieneAcceso ? usuario : null;
  }

  async exigirAsignable(
    usuarioId: string,
    seccion: Seccion,
    tableroId?: string,
  ): Promise<UsuarioEntity> {
    const usuario = await this.buscarAsignable(usuarioId, seccion, tableroId);
    if (!usuario) {
      throw new BadRequestException(
        'Esa persona no está activa o no tiene acceso a este tablero.',
      );
    }
    return usuario;
  }

  /** Copia de sus datos que se guarda en la tarjeta. */
  datosDe({ id, nombre, avatarColor }: UsuarioEntity): UsuarioAsignado {
    return {
      id,
      nombre,
      iniciales: obtenerIniciales(nombre),
      colorAvatar: avatarColor,
    };
  }

  /** Avisa en la campana de algo sobre una tarjeta. No avisa a quien lo ha hecho. */
  async avisar(
    usuarioId: string,
    texto: string,
    tarjeta: Pick<TarjetaEntity, 'id' | 'titulo'>,
    tablero: Pick<TableroEntity, 'id' | 'nombre' | 'tipo'>,
    autor: Autor,
  ): Promise<void> {
    if (usuarioId === autor.id) return;
    await this.notificacionesService.avisarUnaVez(
      usuarioId,
      '', // Sin clave: puede repetirse
      {
        texto,
        autorNombre: autor.nombre,
        autorIniciales: obtenerIniciales(autor.nombre),
        autorColor: autor.avatarColor,
        tableroId: tablero.id,
        tableroTipo: tablero.tipo,
        tableroNombre: tablero.nombre,
        tarjetaId: tarjeta.id,
        tarjetaTitulo: tarjeta.titulo,
      },
      'tarjeta',
    );
  }
}
