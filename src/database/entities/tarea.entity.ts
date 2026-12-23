import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

/** Recordatorio de la agenda, que cada uno se pone a sí mismo o le asigna un administrador. */
@Entity('tareas')
export class TareaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'text', default: '' })
  notas: string;

  // AAAA-MM-DD
  @Column({ type: 'varchar', length: 10 })
  fecha: string;

  // HH:MM; sin hora es para todo el día
  @Column({ type: 'varchar', length: 5, nullable: true })
  hora?: string | null;

  // Los nombres se guardan por si se elimina el usuario
  @Index()
  @Column({ type: 'varchar', length: 50 })
  asignadaAId: string;

  @Column({ type: 'varchar', length: 150 })
  asignadaANombre: string;

  @Column({ type: 'varchar', length: 50 })
  creadaPorId: string;

  @Column({ type: 'varchar', length: 150 })
  creadaPorNombre: string;

  // Tarjeta de la que trata, en las que crea una automatización
  @Column({ type: 'varchar', length: 50, nullable: true })
  tableroId?: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  tarjetaId?: string | null;

  @Column({ type: 'datetime' })
  fechaCreacion: Date;

  // Vacía mientras está pendiente
  @Column({ type: 'datetime', nullable: true })
  fechaHecha?: Date | null;
}
