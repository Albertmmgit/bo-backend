import { IsIn } from 'class-validator';

export class CambiarEstadoIncidenciaDto {
  @IsIn(['PENDIENTE', 'RESUELTA'])
  estado: 'PENDIENTE' | 'RESUELTA';
}
