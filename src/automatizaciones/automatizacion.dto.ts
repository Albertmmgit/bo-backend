import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  DISPARADORES,
  Disparador,
  PRIORIDADES,
  Prioridad,
  TIPOS_ACCION,
  TIPOS_INCIDENCIA,
  TipoAccion,
  TipoIncidencia,
} from '../common/interfaces';
import { recortar } from '../common/recortar';

/** Cada tipo de acción usa solo algunos campos: los comprueba el servicio. */
export class AccionDto {
  @IsIn(TIPOS_ACCION, { message: 'La acción no es válida.' })
  tipo: TipoAccion;

  @IsOptional()
  @IsString()
  etiquetaId?: string;

  @IsOptional()
  @IsString()
  usuarioId?: string;

  @IsOptional()
  @IsIn(PRIORIDADES, { message: 'La prioridad no es válida.' })
  prioridad?: Prioridad;

  @IsOptional()
  @IsInt({ message: 'Los días deben ser un número entero.' })
  @Min(0, { message: 'Los días no pueden ser negativos.' })
  @Max(365, { message: 'Como máximo, 365 días.' })
  dias?: number;

  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(150)
  texto?: string;
}

export class AutomatizacionDto {
  @IsIn(DISPARADORES, { message: 'Elige cuándo se aplica.' })
  disparador: Disparador;

  @IsOptional()
  @IsString()
  columnaId?: string | null;

  @IsOptional()
  @IsIn(TIPOS_INCIDENCIA.slice(1), {
    message: 'El tipo de incidencia no es válido.',
  })
  incidencia?: TipoIncidencia | null;

  @IsOptional()
  @IsInt({ message: 'Los días deben ser un número entero.' })
  @Min(1, { message: 'Como mínimo, 1 día.' })
  @Max(365, { message: 'Como máximo, 365 días.' })
  dias?: number | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Añade al menos una acción.' })
  @ArrayMaxSize(10, { message: 'Como máximo, 10 acciones por regla.' })
  @ValidateNested({ each: true })
  @Type(() => AccionDto)
  acciones: AccionDto[];
}

export class ActivarDto {
  @IsBoolean()
  activa: boolean;
}
