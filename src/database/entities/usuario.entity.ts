import { Entity, Column, PrimaryColumn } from 'typeorm';
import { RolUsuario, Seccion } from '../../common/interfaces';

@Entity('usuarios')
export class UsuarioEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 150 })
  nombre: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'varchar', length: 50, default: 'Usuario de sección' })
  rol: RolUsuario;

  // Vacía en los administradores generales, que acceden a todas
  @Column({ type: 'varchar', length: 20, nullable: true })
  seccion?: Seccion | null;

  // Taller de los usuarios de renting, que solo trabajan con su tablero
  @Column({ type: 'varchar', length: 50, nullable: true })
  tableroId?: string | null;

  @Column({ type: 'varchar', length: 20, default: 'Activo' })
  estado: 'Activo' | 'Inactivo';

  @Column({ type: 'varchar', length: 20, default: '#1a73e8' })
  avatarColor: string;

  @Column({ type: 'varchar', length: 50, default: 'Nunca' })
  ultimoAcceso: string;

  @Column({ type: 'boolean', default: true })
  debeCambiarPassword: boolean;

  // Aumenta al cambiar la contraseña, para cerrar las sesiones abiertas
  @Column({ type: 'int', default: 0 })
  versionSesion: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  tokenRecuperacion?: string;

  @Column({ type: 'datetime', nullable: true })
  expiracionRecuperacion?: Date;
}
