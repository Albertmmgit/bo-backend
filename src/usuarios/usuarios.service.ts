import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { esDeTaller, puedeVerEn } from '../auth/permisos';
import { TableroEntity, UsuarioEntity } from '../database/entities';
import { claveProvisional } from '../common/clave-provisional';
import { nuevoId } from '../common/nuevo-id';
import { RolUsuario, Seccion, Usuario } from '../common/interfaces';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(UsuarioEntity)
    private readonly usuarioRepo: Repository<UsuarioEntity>,
  ) {}

  async findAll(): Promise<Omit<Usuario, 'password' | 'tokenRecuperacion' | 'expiracionRecuperacion'>[]> {
    const usuarios = await this.usuarioRepo.find();
    return usuarios.map((u) => this.sanitize(u));
  }

  /**
   * Quienes pueden ver la sección o, si se indica, ese tablero: sus usuarios y los
   * administradores generales.
   */
  async findMencionables(
    seccion: Seccion,
    tableroId?: string,
  ): Promise<Pick<UsuarioEntity, 'id' | 'nombre' | 'rol' | 'avatarColor'>[]> {
    const usuarios = await this.usuarioRepo.find({
      where: [
        { estado: 'Activo', seccion },
        { estado: 'Activo', rol: 'Administrador general' },
      ],
      order: { nombre: 'ASC' },
    });
    return usuarios
      .filter(
        (u) => tableroId === undefined || puedeVerEn(u, seccion, tableroId),
      )
      .map(({ id, nombre, rol, avatarColor }) => ({
        id,
        nombre,
        rol,
        avatarColor,
      }));
  }

  async findActivosByIds(ids: string[]): Promise<UsuarioEntity[]> {
    if (!ids.length) return [];
    return this.usuarioRepo.find({
      where: { id: In(ids), estado: 'Activo' },
    });
  }

  async findById(id: string): Promise<UsuarioEntity | null> {
    return this.usuarioRepo.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<UsuarioEntity | null> {
    if (!email) return null;
    return this.usuarioRepo.findOne({
      where: { email: email.toLowerCase().trim() },
    });
  }

  /** Sin contraseña recibe una provisional al azar, que solo se devuelve esta vez. */
  async create(usuario: Partial<Usuario>): Promise<
    Omit<
      Usuario,
      'password' | 'tokenRecuperacion' | 'expiracionRecuperacion'
    > & { passwordProvisional?: string }
  > {
    if (usuario.email) {
      const existe = await this.findByEmail(usuario.email);
      if (existe) {
        throw new ConflictException(
          `Ya existe un usuario con el email ${usuario.email}`,
        );
      }
    }

    const colores = [
      '#1a73e8',
      '#8e44ad',
      '#27ae60',
      '#e67e22',
      '#e91e63',
      '#16a085',
    ];

    const passwordProvisional = usuario.password
      ? undefined
      : claveProvisional();
    const hashedPassword = await bcrypt.hash(
      usuario.password || passwordProvisional!,
      10,
    );

    const rol = usuario.rol || 'Usuario de sección';
    const seccion = this.seccionPara(rol, usuario.seccion);
    const nuevo = this.usuarioRepo.create({
      id: usuario.id || nuevoId('usr-'),
      nombre: usuario.nombre || '',
      email: (usuario.email || '').toLowerCase().trim(),
      password: hashedPassword,
      rol,
      seccion,
      tableroId: await this.tableroPara(rol, seccion, usuario.tableroId),
      estado: usuario.estado || 'Activo',
      avatarColor:
        usuario.avatarColor ||
        colores[Math.floor(Math.random() * colores.length)],
      ultimoAcceso: 'Nunca',
      debeCambiarPassword:
        usuario.debeCambiarPassword !== undefined
          ? usuario.debeCambiarPassword
          : true,
    });

    const guardado = await this.usuarioRepo.save(nuevo);
    return { ...this.sanitize(guardado), passwordProvisional };
  }

  async update(
    id: string,
    usuario: Partial<Usuario>,
  ): Promise<Omit<Usuario, 'password' | 'tokenRecuperacion' | 'expiracionRecuperacion'>> {
    const usuarioExistente = await this.findById(id);
    if (!usuarioExistente) {
      throw new NotFoundException(`Usuario ${id} no encontrado`);
    }

    const datosActualizar: Partial<UsuarioEntity> = { ...usuario };
    if (datosActualizar.email) {
      datosActualizar.email = datosActualizar.email.toLowerCase().trim();
      const otro = await this.findByEmail(datosActualizar.email);
      if (otro && otro.id !== id) {
        throw new ConflictException(
          `Ya existe un usuario con el email ${datosActualizar.email}`,
        );
      }
    }
    const rol = usuario.rol ?? usuarioExistente.rol;
    datosActualizar.seccion = this.seccionPara(
      rol,
      usuario.seccion === undefined ? usuarioExistente.seccion : usuario.seccion,
    );
    // Cambiar solo otros datos no obliga a elegir taller a quien se quedó sin él
    if (
      usuario.rol !== undefined ||
      usuario.seccion !== undefined ||
      usuario.tableroId !== undefined
    ) {
      datosActualizar.tableroId = await this.tableroPara(
        rol,
        datosActualizar.seccion,
        usuario.tableroId === undefined
          ? usuarioExistente.tableroId
          : usuario.tableroId,
      );
    }
    const estado = usuario.estado ?? usuarioExistente.estado;
    if (rol !== 'Administrador general' || estado !== 'Activo') {
      await this.comprobarQuedaAdministrador(id);
    }
    if (datosActualizar.password) {
      datosActualizar.password = await bcrypt.hash(datosActualizar.password, 10);
      datosActualizar.versionSesion = usuarioExistente.versionSesion + 1;
    }

    await this.usuarioRepo.update(id, datosActualizar);
    const actualizado = await this.findById(id);
    return this.sanitize(actualizado!);
  }

  /** Para quien ha perdido la suya: cierra sus sesiones y tendrá que cambiarla al entrar. */
  async renovarPassword(id: string): Promise<{ passwordProvisional: string }> {
    if (!(await this.findById(id))) {
      throw new NotFoundException(`Usuario ${id} no encontrado`);
    }
    const passwordProvisional = claveProvisional();
    await this.setPassword(
      id,
      await bcrypt.hash(passwordProvisional, 10),
      true,
    );
    return { passwordProvisional };
  }

  async setPassword(
    id: string,
    hashedPassword: string,
    debeCambiarPassword = false,
  ): Promise<void> {
    await this.usuarioRepo.update(id, {
      password: hashedPassword,
      debeCambiarPassword,
      versionSesion: () => 'versionSesion + 1',
    });
  }

  async setRecoveryToken(
    id: string,
    token: string,
    expiracion: Date,
  ): Promise<void> {
    await this.usuarioRepo.update(id, {
      tokenRecuperacion: token,
      expiracionRecuperacion: expiracion,
    });
  }

  async clearRecoveryToken(id: string): Promise<void> {
    await this.usuarioRepo.update(id, {
      tokenRecuperacion: null as any,
      expiracionRecuperacion: null as any,
    });
  }

  async actualizarUltimoAcceso(id: string): Promise<void> {
    const ahora = new Date();
    const texto = `Hoy, ${ahora.getHours().toString().padStart(2, '0')}:${ahora.getMinutes().toString().padStart(2, '0')}`;
    await this.usuarioRepo.update(id, { ultimoAcceso: texto });
  }

  async delete(id: string): Promise<{ success: boolean }> {
    await this.comprobarQuedaAdministrador(id);
    const res = await this.usuarioRepo.delete(id);
    if (!res.affected) {
      throw new NotFoundException(`Usuario ${id} no encontrado`);
    }
    return { success: true };
  }

  /** Todos los roles menos el de administrador general necesitan una sección. */
  private seccionPara(
    rol: RolUsuario,
    seccion?: Seccion | null,
  ): Seccion | null {
    if (rol === 'Administrador general') return null;
    if (!seccion) {
      throw new BadRequestException(`El rol «${rol}» necesita una sección.`);
    }
    return seccion;
  }

  /** Los usuarios de renting son de un taller. */
  private async tableroPara(
    rol: RolUsuario,
    seccion: Seccion | null,
    tableroId?: string | null,
  ): Promise<string | null> {
    if (!esDeTaller({ rol, seccion })) return null;
    const existe =
      !!tableroId &&
      (await this.usuarioRepo.manager.existsBy(TableroEntity, {
        id: tableroId,
        tipo: 'renting',
        general: false,
      }));
    if (!existe) {
      throw new BadRequestException('Elige el taller de este usuario.');
    }
    return tableroId;
  }

  /** Sin ningún administrador general activo nadie podría volver a dar permisos. */
  private async comprobarQuedaAdministrador(sinId: string): Promise<void> {
    const administradores = await this.usuarioRepo.findBy({
      rol: 'Administrador general',
      estado: 'Activo',
    });
    if (administradores.length === 1 && administradores[0].id === sinId) {
      throw new ConflictException(
        'Debe quedar al menos un administrador general activo.',
      );
    }
  }

  public sanitize(
    usuario: UsuarioEntity,
  ): Omit<Usuario, 'password' | 'tokenRecuperacion' | 'expiracionRecuperacion'> {
    const {
      password,
      tokenRecuperacion,
      expiracionRecuperacion,
      versionSesion,
      ...resto
    } = usuario;
    return resto;
  }
}
