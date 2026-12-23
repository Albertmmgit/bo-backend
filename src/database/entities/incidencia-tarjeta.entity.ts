import { Entity, Column, PrimaryColumn, Index } from 'typeorm';
import { AvisoResuelta } from '../../common/interfaces';

/**
 * Historial de incidencias anotadas en las tarjetas. Guarda una copia de los datos
 * básicos para que el seguimiento no se pierda si la tarjeta se elimina.
 */
@Entity('incidencias_tarjeta')
export class IncidenciaTarjetaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 50 })
  tarjetaId: string;

  @Column({ type: 'varchar', length: 255 })
  tarjetaTitulo: string;

  @Column({ type: 'text', default: '' })
  tarjetaDescripcion: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  tableroId: string;

  @Column({ type: 'varchar', length: 150, default: '' })
  tableroNombre: string;

  @Column({ type: 'varchar', length: 20 })
  tableroTipo: 'carroceria' | 'renting';

  @Column({ type: 'varchar', length: 100 })
  incidencia: string;

  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estado: 'PENDIENTE' | 'RESUELTA';

  @Column({ type: 'datetime' })
  fechaDeteccion: Date;

  @Column({ type: 'varchar', length: 150, default: '' })
  detectadaPor: string;

  // Backoffice lo confirma cambiando el estado
  @Column({ type: 'simple-json', nullable: true })
  avisoResuelta?: AvisoResuelta | null;

  @Column({ type: 'datetime', nullable: true })
  fechaResolucion: Date | null;

  @Column({ type: 'varchar', length: 150, default: '' })
  resueltaPor: string;
}
