import { Type } from 'class-transformer';
import { IsDate, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class FiltrosInformeDto {
  @IsOptional()
  @IsIn(['renting', 'carroceria'])
  seccion?: 'renting' | 'carroceria';

  /** Nombre del tablero. */
  @IsOptional()
  @IsString()
  @MaxLength(150)
  tablero?: string;

  /** Inicio del período, incluido. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  desde?: Date;

  /** Fin del período, sin incluir. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  hasta?: Date;
}
