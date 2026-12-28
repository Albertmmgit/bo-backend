import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsHexColor,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Omitible } from '../../common/omitible';
import { TITULO_OR, comoTituloOr } from '../../common/orden-reparacion';
import { recortar } from '../../common/recortar';

const MENSAJE_OR =
  'Escribe el número de la OR, sin espacios. Por ejemplo: OR: 12345.';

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
  @MaxLength(20000, { message: 'La descripción es demasiado larga.' })
  descripcionDetalle?: string;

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
  @MaxLength(150, { message: 'La forma de tramitación es demasiado larga.' })
  metodoTramitacion?: string;

  @Omitible()
  @Transform(recortar)
  @IsString()
  @MaxLength(150, { message: 'El nombre de la empresa es demasiado largo.' })
  empresa?: string;

  @Omitible()
  @Transform(recortar)
  @IsString()
  @MaxLength(20, { message: 'El número de taller es demasiado largo.' })
  taller?: string;

  @IsOptional()
  @IsISO8601()
  fechaCreacion?: string;
}

export class TarjetaDto extends DatosTarjetaDto {
  @Transform(comoTituloOr)
  @Matches(TITULO_OR, { message: MENSAJE_OR })
  titulo: string;

  /** Taller donde se crea, si se hace desde el tablero general. */
  @IsOptional()
  @IsString()
  tableroId?: string;
}

export class ActualizarTarjetaDto extends DatosTarjetaDto {
  @IsOptional()
  @Transform(comoTituloOr)
  @Matches(TITULO_OR, { message: MENSAJE_OR })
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
