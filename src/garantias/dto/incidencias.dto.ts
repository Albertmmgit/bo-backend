import { applyDecorators } from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Omitible } from '../../common/omitible';
import { Filas, Texto } from './garantias.dto';

/** AAAA-MM-DD o vacía: con ellas se calculan los días. */
const Fecha = () =>
  applyDecorators(
    Omitible(),
    Matches(/^(\d{4}-\d{2}-\d{2})?$/, { message: 'La fecha no es válida.' }),
  );

class DatosIncidenciaDto {
  @Texto(50) or?: string;
  @Fecha() fecha?: string;
  @Texto(30) taller?: string;
  @Omitible() @IsIn(['C', 'W']) tipo?: 'C' | 'W';
  @Texto(100) comunicacion?: string;
  @Omitible() @IsBoolean() listo?: boolean;
  @Fecha() fechaResolucion?: string;
  @Fecha() ultimoFichaje?: string;
  @Texto() observaciones?: string;
  @Omitible() @IsBoolean() incidenciaComunicada?: boolean;
}

export class ActualizarIncidenciaDto extends DatosIncidenciaDto {
  @Omitible() @IsString() @IsNotEmpty() @MaxLength(150) incidencia?: string;
}

export class IncidenciaImportadaDto extends DatosIncidenciaDto {
  @IsString() @IsNotEmpty() @MaxLength(150) incidencia: string;
}

/** En un expediente o, si todavía no está cargado, solo con la OR. */
export class CrearIncidenciaDto extends IncidenciaImportadaDto {
  @Texto(50) expediente?: string;
}

export class ImportarIncidenciasDto {
  @Filas(() => IncidenciaImportadaDto)
  items: IncidenciaImportadaDto[];
}
