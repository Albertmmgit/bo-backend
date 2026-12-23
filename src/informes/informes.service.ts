import { Injectable } from '@nestjs/common';
import { TablerosService } from '../tableros/tableros.service';
import { ArchivadasService } from '../archivadas/archivadas.service';
import { Tarjeta, TipoIncidencia } from '../common/interfaces';

export type ModuloFiltro = 'todos' | 'carroceria' | 'renting';

export interface ReportMetric {
  title: string;
  value: string;
  trend: string;
  trendUp: boolean;
  icon: string;
  color: string;
}

export interface TarjetaTiempoItem {
  id: string;
  titulo: string;
  descripcion?: string;
  modulo: 'Carrocería' | 'Renting';
  origenTablero: string;
  origenColumna: string;
  fechaCreacion: Date | string;
  fechaArchivado: Date | string;
  dias: number;
  horas: number;
  tiempoFormateado: string;
}

export interface EstadisticaIncidencia {
  tipo: string;
  cantidad: number;
  porcentaje: number;
  color: string;
}

export interface TarjetaIncidenciaItem {
  id: string;
  titulo: string;
  descripcion?: string;
  modulo: 'Carrocería' | 'Renting';
  origen: string;
  incidencia: string;
  estado: 'Activa' | 'Archivada';
  prioridad: string;
}

@Injectable()
export class InformesService {
  constructor(
    private readonly tablerosService: TablerosService,
    private readonly archivadasService: ArchivadasService,
  ) {}

  private determinarModulo(t: Tarjeta): 'Carrocería' | 'Renting' {
    const id = t.origenTableroId || '';
    if (id.startsWith('r')) {
      return 'Renting';
    }
    return 'Carrocería';
  }

  async getResumen(modulo: ModuloFiltro = 'todos') {
    const tableros =
      modulo === 'todos'
        ? await this.tablerosService.findAll()
        : await this.tablerosService.findAll(modulo);

    let tarjetasActivas: Tarjeta[] = [];
    for (const tab of tableros) {
      if (tab.columnas) {
        for (const col of tab.columnas) {
          if (col.tarjetas) {
            for (const tar of col.tarjetas) {
              tarjetasActivas.push({
                ...tar,
                origenTableroId: tab.id,
                origenTableroNombre: tab.nombre,
                origenColumnaNombre: col.nombre,
              });
            }
          }
        }
      }
    }

    let archivadas = await this.archivadasService.findAll();
    if (modulo !== 'todos') {
      const target = modulo === 'carroceria' ? 'Carrocería' : 'Renting';
      archivadas = archivadas.filter(
        (a) => this.determinarModulo(a) === target,
      );
    }

    // Calcular tiempo medio
    let totalHoras = 0;
    let countConTiempo = 0;
    for (const arch of archivadas) {
      if (arch.fechaCreacion && arch.fechaArchivado) {
        const fc = new Date(arch.fechaCreacion).getTime();
        const fa = new Date(arch.fechaArchivado).getTime();
        const diffMs = Math.max(0, fa - fc);
        totalHoras += diffMs / (1000 * 60 * 60);
        countConTiempo++;
      }
    }

    const promedioHoras = countConTiempo > 0 ? totalHoras / countConTiempo : 0;
    const promedioDias = (promedioHoras / 24).toFixed(1);

    // Calcular incidencias en activas + archivadas
    const todas = [...tarjetasActivas, ...archivadas];
    const conIncidencia = todas.filter(
      (t) =>
        t.incidencia &&
        t.incidencia !== 'Sin incidencia',
    );
    const tasaIncidencias =
      todas.length > 0
        ? ((conIncidencia.length / todas.length) * 100).toFixed(1)
        : '0.0';

    return {
      modulo,
      metricas: [
        {
          title: 'Tarjetas Activas en Tableros',
          value: tarjetasActivas.length.toString(),
          trend: 'En los tableros',
          trendUp: true,
          icon: '🚗',
          color: '#3b82f6',
        },
        {
          title: 'Tarjetas Archivadas (Histórico)',
          value: archivadas.length.toString(),
          trend: 'Completadas',
          trendUp: true,
          icon: '📁',
          color: '#10b981',
        },
        {
          title: 'Tiempo Medio Creación → Archivo',
          value: `${promedioDias} días`,
          trend: `Sobre ${countConTiempo} completadas`,
          trendUp: true,
          icon: '⏱️',
          color: '#8b5cf6',
        },
        {
          title: 'Tasa Global de Incidencias',
          value: `${tasaIncidencias}%`,
          trend: `${conIncidencia.length} de ${todas.length} tarjetas`,
          trendUp: true,
          icon: '⚠️',
          color: '#f59e0b',
        },
      ],
      totalActivas: tarjetasActivas.length,
      totalArchivadas: archivadas.length,
      tiempoMedioHoras: Math.round(promedioHoras),
      tasaIncidenciasPorcentaje: parseFloat(tasaIncidencias),
    };
  }

  async getTiempos(modulo: ModuloFiltro = 'todos'): Promise<TarjetaTiempoItem[]> {
    let archivadas = await this.archivadasService.findAll();
    if (modulo !== 'todos') {
      const target = modulo === 'carroceria' ? 'Carrocería' : 'Renting';
      archivadas = archivadas.filter(
        (a) => this.determinarModulo(a) === target,
      );
    }

    return archivadas.map((t) => {
      const fc = t.fechaCreacion
        ? new Date(t.fechaCreacion).getTime()
        : Date.now();
      const fa = t.fechaArchivado
        ? new Date(t.fechaArchivado).getTime()
        : Date.now();
      const diffMs = Math.max(0, fa - fc);

      const totalHoras = Math.floor(diffMs / (1000 * 60 * 60));
      const dias = Math.floor(totalHoras / 24);
      const horas = totalHoras % 24;

      let tiempoFormateado = '';
      if (dias > 0 && horas > 0) {
        tiempoFormateado = `${dias} ${dias === 1 ? 'día' : 'días'}, ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
      } else if (dias > 0) {
        tiempoFormateado = `${dias} ${dias === 1 ? 'día' : 'días'}`;
      } else {
        tiempoFormateado = `${horas} ${horas === 1 ? 'hora' : 'horas'}`;
      }

      return {
        id: t.id,
        titulo: t.titulo,
        descripcion: t.descripcion,
        modulo: this.determinarModulo(t),
        origenTablero: t.origenTableroNombre || 'Tablero',
        origenColumna: t.origenColumnaNombre || 'Completado',
        fechaCreacion: t.fechaCreacion,
        fechaArchivado: t.fechaArchivado || new Date(),
        dias,
        horas,
        tiempoFormateado,
      };
    });
  }

  async getIncidencias(modulo: ModuloFiltro = 'todos') {
    const tableros =
      modulo === 'todos'
        ? await this.tablerosService.findAll()
        : await this.tablerosService.findAll(modulo);

    let tarjetasActivas: Tarjeta[] = [];
    for (const tab of tableros) {
      if (tab.columnas) {
        for (const col of tab.columnas) {
          if (col.tarjetas) {
            for (const tar of col.tarjetas) {
              tarjetasActivas.push({
                ...tar,
                origenTableroId: tab.id,
                origenTableroNombre: tab.nombre,
                origenColumnaNombre: col.nombre,
              });
            }
          }
        }
      }
    }

    let archivadas = await this.archivadasService.findAll();
    if (modulo !== 'todos') {
      const target = modulo === 'carroceria' ? 'Carrocería' : 'Renting';
      archivadas = archivadas.filter(
        (a) => this.determinarModulo(a) === target,
      );
    }

    const itemsConIncidencia: TarjetaIncidenciaItem[] = [];

    // Recoger incidencias de activas
    for (const t of tarjetasActivas) {
      if (
        t.incidencia &&
        t.incidencia !== 'Sin incidencia'
      ) {
        itemsConIncidencia.push({
          id: t.id,
          titulo: t.titulo,
          descripcion: t.descripcion,
          modulo: this.determinarModulo(t),
          origen: `${t.origenTableroNombre || 'Tablero'} / ${t.origenColumnaNombre || 'Columna'}`,
          incidencia: t.incidencia,
          estado: 'Activa',
          prioridad: t.prioridad,
        });
      }
    }

    // Recoger incidencias de archivadas
    for (const t of archivadas) {
      if (
        t.incidencia &&
        t.incidencia !== 'Sin incidencia'
      ) {
        itemsConIncidencia.push({
          id: t.id,
          titulo: t.titulo,
          descripcion: t.descripcion,
          modulo: this.determinarModulo(t),
          origen: `${t.origenTableroNombre || 'Tablero'} / ${t.origenColumnaNombre || 'Completado'}`,
          incidencia: t.incidencia,
          estado: 'Archivada',
          prioridad: t.prioridad,
        });
      }
    }

    // Estadísticas agrupadas
    const conteo: Record<string, number> = {};
    for (const item of itemsConIncidencia) {
      conteo[item.incidencia] = (conteo[item.incidencia] || 0) + 1;
    }

    const total = itemsConIncidencia.length;
    const colores = [
      '#ef4444',
      '#f59e0b',
      '#8b5cf6',
      '#3b82f6',
      '#ec4899',
      '#06b6d4',
      '#10b981',
    ];

    const estadisticas: EstadisticaIncidencia[] = Object.keys(conteo).map(
      (tipo, i) => ({
        tipo,
        cantidad: conteo[tipo],
        porcentaje: total > 0 ? Math.round((conteo[tipo] / total) * 100) : 0,
        color: colores[i % colores.length],
      }),
    );

    estadisticas.sort((a, b) => b.cantidad - a.cantidad);

    return {
      modulo,
      totalIncidencias: total,
      estadisticas,
      tarjetas: itemsConIncidencia,
    };
  }
}
