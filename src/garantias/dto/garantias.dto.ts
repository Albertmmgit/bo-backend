import { applyDecorators } from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { Omitible } from '../../common/omitible';
import { recortar } from '../../common/recortar';
import {
  ESTADOS_ENVIO,
  EstadoEnvio,
  TipoGarantia,
} from '../../common/interfaces';

const MAX_FILAS = 5000;

/** Se puede omitir; sin espacios sobrantes, para que la OR se encuentre entre pestañas. */
export const Texto = (max = 5000) =>
  applyDecorators(
    Omitible(),
    Transform(recortar),
    IsString(),
    MaxLength(max),
  );

/** Las filas de un Excel. */
export const Filas = (tipo: () => new () => object) =>
  applyDecorators(
    IsArray(),
    ArrayNotEmpty({ message: 'El archivo no contiene filas.' }),
    ArrayMaxSize(MAX_FILAS),
    ValidateNested({ each: true }),
    Type(tipo),
  );

/** El envío no se cambia aquí, sino con `estado-envio`. */
export class ActualizarExpedienteDto {
  @Texto(50) or?: string;
  @Texto(30) fechaApertura?: string;
  @Texto(30) taller?: string;
  @Texto(30) matricula?: string;
  /** Vacío para que lo decida la descripción. */
  @Omitible() @IsIn(['C', 'W', '']) tipo?: TipoGarantia | '';
  @Texto() descripcion?: string;
  @Texto(50) fichero?: string;
  @Texto(50) estadoReclamacion?: string;
  @Texto() motivo?: string;
  @Texto() observaciones?: string;
  @Texto(30) ultimoFichaje?: string;
  @Texto(50) campana?: string;
  @Texto(100) estadoCampana?: string;
  @Texto(100) estadoQuiter?: string;
  @Texto(100) estadoWris?: string;
  @Texto() observacionesAdicionales?: string;
}

export class CrearExpedienteDto extends ActualizarExpedienteDto {
  @Omitible() @IsString() @IsNotEmpty() @MaxLength(50) expediente?: string;
}

export class GuardarExpedienteDto extends ActualizarExpedienteDto {
  @IsString() @IsNotEmpty() expediente: string;
}

export class ExpedienteImportadoDto extends ActualizarExpedienteDto {
  /** AAAA-MM-DD. Con ella, el expediente entra como ya enviado. */
  @Texto(30) fechaEnvio?: string;
}

export class ImportarExpedientesDto {
  @Filas(() => ExpedienteImportadoDto)
  items: ExpedienteImportadoDto[];
}

export class CambiarEstadoEnvioDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_FILAS)
  @IsString({ each: true })
  expedientes: string[];

  @IsIn(ESTADOS_ENVIO)
  estadoEnvio: EstadoEnvio;
}
