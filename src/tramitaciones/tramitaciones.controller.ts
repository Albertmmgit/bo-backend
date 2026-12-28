import { Controller } from '@nestjs/common';
import { CatalogoController } from '../catalogos/catalogo.controller';
import { CatalogoTramitacionesService } from './tramitaciones.service';

@Controller('formas-tramitacion')
export class CatalogoTramitacionesController extends CatalogoController {
  constructor(protected readonly catalogo: CatalogoTramitacionesService) {
    super();
  }
}
