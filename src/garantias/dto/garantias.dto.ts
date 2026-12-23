import { applyDecorators } from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Omitible } from '../../common/omitible';
import { Type } from 'class-transformer';
import { ESTADOS_ENVIO, EstadoEnvio } from '../../common/interfaces';

const MAX_FILAS = 5000;

const Texto = () => applyDecorators(IsString(), MaxLength(5000));

/** El envío no se cambia aquí, sino con `estado-envio`. */
class DatosExpedienteDto {
  @Omitible() @Texto() marcaModelo?: string;
  @Omitible() @Texto() cliente?: string;
  @Omitible() @Texto() tipoAveria?: string;
  @Omitible() @Texto() estado?: string;
  @Omitible() @Texto() fechaApertura?: string;
  @Omitible() @Texto() fechaEntrega?: string;
  @Omitible() @Texto() fechaReparacion?: string;
  @Omitible() @Texto() taller?: string;
  @Omitible() @Texto() refOE?: string;
  @Omitible() @Texto() numeroCaso?: string;
  @Omitible() @Texto() refGW?: string;
  @Omitible() @Texto() estadoProceso?: string;
  @Omitible() @Texto() faltasFotos?: string;
  @Omitible() @Texto() motivo?: string;
  @Omitible() @Texto() observaciones?: string;
  @Omitible() @IsNumber() costeEstimado?: number;
}

export class ActualizarExpedienteDto extends DatosExpedienteDto {
  @Omitible() @Texto() matricula?: string;
}

export class CrearExpedienteDto extends ActualizarExpedienteDto {
  @Omitible() @IsString() @IsNotEmpty() @MaxLength(50) expediente?: string;
}

export class GuardarExpedienteDto extends ActualizarExpedienteDto {
  @IsString() @IsNotEmpty() expediente: string;
}

export class ExpedienteImportadoDto extends DatosExpedienteDto {
  @Omitible() @IsString() @MaxLength(50) expediente?: string;
  @Texto() @IsNotEmpty({ message: 'La matrícula es obligatoria.' }) matricula: string;
}

export class ImportarExpedientesDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'El archivo no contiene expedientes.' })
  @ArrayMaxSize(MAX_FILAS)
  @ValidateNested({ each: true })
  @Type(() => ExpedienteImportadoDto)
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
