import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const ESTADOS_INCIDENCIA = ['PENDIENTE', 'RESUELTA', 'ANULADA - CERRADA'];

class DatosIncidenciaDto {
  @IsOptional() @IsIn(['C', 'W']) tipo?: 'C' | 'W';
  @IsOptional() @IsIn(ESTADOS_INCIDENCIA) estado?: string;
  @IsOptional() @IsBoolean() caducada?: boolean;
  @IsOptional() @IsString() @MaxLength(5000) observaciones?: string;
}

export class ActualizarIncidenciaDto extends DatosIncidenciaDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) incidencia?: string;
}

export class CrearIncidenciaDto extends DatosIncidenciaDto {
  @IsString() @IsNotEmpty() expediente: string;
  @IsString() @IsNotEmpty() @MaxLength(150) incidencia: string;
}
