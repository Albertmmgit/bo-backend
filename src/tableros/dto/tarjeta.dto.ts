import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsHexColor,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  PRIORIDADES,
  Prioridad,
} from '../../common/interfaces';
import { Omitible } from '../../common/omitible';
import { recortar } from '../../common/recortar';

class EtiquetaTarjetaDto {
  @IsString()
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  texto: string;

  @IsHexColor()
  color: string;
}

class DatosTarjetaDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'La descripción corta es demasiado larga.' })
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000, { message: 'La descripción es demasiado larga.' })
  descripcionDetalle?: string;

  @IsOptional()
  @IsIn(PRIORIDADES, { message: 'La prioridad no es válida.' })
  prioridad?: Prioridad;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  incidencia?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => EtiquetaTarjetaDto)
  etiquetas?: EtiquetaTarjetaDto[];

  @IsOptional()
  @IsString()
  @MaxLength(120, { message: 'La factura es demasiado larga.' })
  factura?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150, { message: 'El método de tramitación es demasiado largo.' })
  metodoTramitacion?: string;

  @Omitible()
  @Transform(recortar)
  @IsString()
  @MaxLength(150, { message: 'El nombre de la empresa es demasiado largo.' })
  empresa?: string;

  @IsOptional()
  @IsISO8601()
  fechaCreacion?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha límite no es válida.' })
  @IsISO8601({ strict: true }, { message: 'La fecha límite no es válida.' })
  fechaLimite?: string | null;
}

export class TarjetaDto extends DatosTarjetaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La tarjeta necesita un título.' })
  @MaxLength(255, { message: 'El título es demasiado largo.' })
  titulo: string;

  /** Taller donde se crea, si se hace desde el tablero general. */
  @IsOptional()
  @IsString()
  tableroId?: string;
}

export class ActualizarTarjetaDto extends DatosTarjetaDto {
  @IsOptional()
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La tarjeta necesita un título.' })
  @MaxLength(255, { message: 'El título es demasiado largo.' })
  titulo?: string;
}

export class MoverTarjetaDto {
  @IsString()
  @IsNotEmpty()
  tarjetaId: string;

  @IsOptional()
  @IsString()
  origenColumnaId?: string;

  @IsString()
  @IsNotEmpty()
  destinoColumnaId: string;
}

export class AsignarTarjetaDto {
  /** Null para dejarla sin responsable. */
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @IsNotEmpty()
  usuarioId: string | null;
}
