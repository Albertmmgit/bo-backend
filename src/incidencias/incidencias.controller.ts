import { Controller } from '@nestjs/common';
import { CatalogoController } from '../catalogos/catalogo.controller';
import { CatalogoIncidenciasService } from './incidencias.service';

@Controller('incidencias')
export class CatalogoIncidenciasController extends CatalogoController {
  constructor(protected readonly catalogo: CatalogoIncidenciasService) {
    super();
  }
}
