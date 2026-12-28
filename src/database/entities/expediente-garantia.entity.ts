import { Entity, Column, Index, PrimaryColumn } from 'typeorm';
import { EstadoEnvio, TipoGarantia } from '../../common/interfaces';

/** Las filas de las hojas «campañas» y «mecanica» del Excel de garantías. */
@Entity('expedientes_garantia')
export class ExpedienteGarantiaEntity {
  // Número interno: el Excel identifica las filas por la OR, que puede repetirse
  @PrimaryColumn({ type: 'varchar', length: 50 })
  expediente: string;

  @Index()
  @Column({ type: 'varchar', length: 50, default: '' })
  or: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaApertura: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  taller: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  matricula: string;

  // C: campaña · W: mecánica · vacío: lo decide la descripción (garantias/reglas.ts)
  @Column({ type: 'varchar', length: 1, default: '' })
  tipo: TipoGarantia | '';

  @Column({ type: 'text', default: '' })
  descripcion: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  fichero: string;

  @Column({ type: 'varchar', length: 50, default: 'PENDIENTE DE ENVIAR' })
  estadoReclamacion: string;

  @Column({ type: 'text', default: '' })
  motivo: string;

  @Column({ type: 'text', default: '' })
  observaciones: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  ultimoFichaje: string;

  // ── Solo en campañas ──
  @Column({ type: 'varchar', length: 50, default: '' })
  campana: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  estadoCampana: string;

  // ── Solo en mecánica ──
  @Column({ type: 'varchar', length: 100, default: '' })
  estadoQuiter: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  estadoWris: string;

  @Column({ type: 'text', default: '' })
  observacionesAdicionales: string;

  // PENDIENTE: en la pestaña Expedientes · ENVIADO: exportado a Excel · MANUAL: completado a mano en el CRM
  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estadoEnvio: EstadoEnvio;

  // Quien cargue filas ya enviadas solo tiene que rellenarla
  @Column({ type: 'datetime', nullable: true })
  fechaEnvio?: Date | null;
}
