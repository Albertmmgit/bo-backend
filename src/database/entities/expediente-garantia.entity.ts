import { Entity, Column, PrimaryColumn } from 'typeorm';
import { EstadoEnvio } from '../../common/interfaces';

@Entity('expedientes_garantia')
export class ExpedienteGarantiaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  expediente: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  matricula: string;

  @Column({ type: 'varchar', length: 150, default: '' })
  marcaModelo: string;

  @Column({ type: 'varchar', length: 150, default: '' })
  cliente: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  tipoAveria: string;

  @Column({ type: 'varchar', length: 50, default: 'En Revisión' })
  estado: string;

  @Column({ type: 'float', default: 0 })
  costeEstimado: number;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaApertura: string;

  @Column({ type: 'text', default: '' })
  observaciones: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaEntrega: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaReparacion: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  taller: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  refOE: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  numeroCaso: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  refGW: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  estadoProceso: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  faltasFotos: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  motivo: string;

  // PENDIENTE: en la pestaña Expedientes · ENVIADO: exportado a Excel · MANUAL: completado a mano en el CRM
  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estadoEnvio: EstadoEnvio;

  @Column({ type: 'datetime', nullable: true })
  fechaEnvio?: Date | null;
}
