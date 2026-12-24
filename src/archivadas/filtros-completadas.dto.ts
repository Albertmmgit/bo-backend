import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Valor de `empresa` para buscar las que no la tienen indicada. */
export const SIN_EMPRESA = '-';

export class FiltrosCompletadasDto {
  @IsOptional()
  @IsIn(['pendientes', 'pagadas'])
  pago?: 'pendientes' | 'pagadas';

  @IsOptional()
  @IsIn(['renting', 'carroceria'])
  seccion?: 'renting' | 'carroceria';

  /** Con el tablero general, las de todos los talleres. */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tableroId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  empresa?: string;

  /** Completadas a partir de este momento. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  desde?: Date;

  /** Completadas antes de este momento. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  hasta?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  texto?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  antiguasPrimero?: boolean;

  /** Cuántas se tienen ya. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  saltar?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite?: number;
}
