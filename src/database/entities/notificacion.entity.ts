import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('notificaciones')
export class NotificacionEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  // Destinatario de la notificación
  @Index()
  @Column({ type: 'varchar', length: 50 })
  usuarioId: string;

  @Column({ type: 'varchar', length: 30, default: 'mencion' })
  tipo: 'mencion' | 'plazo' | 'tarea' | 'tarjeta';

  // Identifica el aviso de plazo o de tarea para no repetirlo; vacía en las menciones
  @Column({ type: 'varchar', length: 60, default: '' })
  clave: string;

  @Column({ type: 'varchar', length: 150 })
  autorNombre: string;

  @Column({ type: 'varchar', length: 10 })
  autorIniciales: string;

  @Column({ type: 'varchar', length: 30 })
  autorColor: string;

  @Column({ type: 'text' })
  texto: string;

  @Column({ type: 'varchar', length: 50 })
  tableroId: string;

  @Column({ type: 'varchar', length: 20 })
  tableroTipo: 'carroceria' | 'renting' | 'garantias' | 'tareas';

  @Column({ type: 'varchar', length: 150 })
  tableroNombre: string;

  // Id de la tarjeta, de la incidencia de garantías o de la tarea
  @Column({ type: 'varchar', length: 50 })
  tarjetaId: string;

  @Column({ type: 'varchar', length: 255 })
  tarjetaTitulo: string;

  @Column({ type: 'boolean', default: false })
  leida: boolean;

  @Column({ type: 'datetime' })
  fecha: Date;
}
