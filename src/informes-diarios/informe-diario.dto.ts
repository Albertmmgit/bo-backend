import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { SECCIONES, Seccion } from '../common/interfaces';
import { recortar } from '../common/recortar';
import {
  ALCANCES_INFORME,
  AlcanceInforme,
  CONTENIDOS_INFORME,
  ContenidoInforme,
} from '../database/entities';

export class InformeDiarioDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El informe necesita un nombre.' })
  @MaxLength(100, { message: 'El nombre es demasiado largo.' })
  nombre: string;

  @IsBoolean()
  activo: boolean;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'La hora no es válida.' })
  hora: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'Elige quién recibe el informe.' })
  @ArrayUnique()
  @IsString({ each: true })
  destinatarios: string[];

  @IsArray()
  @ArrayNotEmpty({ message: 'Elige qué información incluye.' })
  @ArrayUnique()
  @IsIn(CONTENIDOS_INFORME, { each: true })
  contenido: ContenidoInforme[];

  @IsIn(ALCANCES_INFORME)
  alcance: AlcanceInforme;

  @ValidateIf((dto: InformeDiarioDto) => dto.alcance === 'usuarios')
  @IsArray()
  @ArrayNotEmpty({ message: 'Elige de quién es la información.' })
  @ArrayUnique()
  @IsString({ each: true })
  usuarios?: string[];

  @ValidateIf((dto: InformeDiarioDto) => dto.alcance === 'seccion')
  @IsIn(SECCIONES, { message: 'Elige la sección.' })
  seccion?: Seccion | null;
}
