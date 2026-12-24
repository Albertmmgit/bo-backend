import { Injectable } from '@nestjs/common';
import { TablerosService } from '../tableros/tableros.service';
import {
  ArchivadasService,
  SeccionTablero,
} from '../archivadas/archivadas.service';
import { ConPermisos, seccionDeTablero } from '../auth/permisos';
import { FiltrosInformeDto } from './filtros-informe.dto';
import { Tarjeta } from '../common/interfaces';

export type ModuloFiltro = 'todos' | 'carroceria' | 'renting';

const seccionDe = (modulo: ModuloFiltro): SeccionTablero | undefined =>
  modulo === 'todos' ? undefined : modulo;

const MS_DIA = 86_400_000;
/** Tarjetas que acompañan a los totales, para la tabla del informe. */
const ULTIMAS = 200;

/** Tarjetas y días que sumaron desde que se crearon hasta que se completaron. */
interface Acumulado {
  n: number;
  dias: number;
}

/** Totales de las completadas de un período. Los meses van como año × 12 + mes. */
export interface ResumenCompletadas extends Acumulado {
  minimo: number | null;
  mediana: number | null;
  maximo: number | null;
  porTablero: ({ nombre: string } & Acumulado)[];
  porSeccion: ({ seccion: SeccionTablero } & Acumulado)[];
  porMesCreacion: ({ mes: number } & Acumulado)[];
  porMesCierre: ({ mes: number } & Acumulado)[];
  /** Todos los tableros con completadas, también fuera del período. */
  tableros: string[];
  ultimas: {
    id: string;
    titulo: string;
    descripcion: string;
    tablero: string;
    columna: string;
    creada: Date;
    completada: Date | null;
  }[];
}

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

  private async tarjetasActivas(modulo: ModuloFiltro): Promise<Tarjeta[]> {
    const tableros = await this.tablerosService.findAll(
      modulo === 'todos' ? undefined : modulo,
    );
    return tableros.flatMap((tab) =>
      tab.columnas.flatMap((col) =>
        col.tarjetas
          // El tablero general repite las de los talleres
          .filter((t) => !tab.general || t.tableroId === tab.id)
          .map((t) => ({
            ...t,
            origenTableroId: tab.id,
            origenTableroNombre: tab.nombre,
            origenColumnaNombre: col.nombre,
          })),
      ),
    );
  }

  /** Lo que necesitan los informes de las completadas, sin enviarlas todas. */
  async getCompletadas(
    usuario: ConPermisos,
    { seccion, tablero, desde, hasta }: FiltrosInformeDto,
  ): Promise<ResumenCompletadas> {
    const nombreDe = (nombre?: string | null) => nombre || 'Sin tablero';
    const mesDe = (f: Date) => f.getFullYear() * 12 + f.getMonth();
    const todas = await this.archivadasService.paraInformes(usuario, seccion);

    const porTablero = new Map<string, Acumulado>();
    const porSeccion = new Map<SeccionTablero, Acumulado>();
    const porMesCreacion = new Map<number, Acumulado>();
    const porMesCierre = new Map<number, Acumulado>();
    const sumar = <T>(mapa: Map<T, Acumulado>, clave: T, dias: number) => {
      const acumulado = mapa.get(clave) ?? { n: 0, dias: 0 };
      acumulado.n++;
      acumulado.dias += dias;
      mapa.set(clave, acumulado);
    };

    const duraciones: number[] = [];
    for (const t of todas) {
      const nombre = nombreDe(t.tableroNombre);
      if (tablero && nombre !== tablero) continue;
      if ((desde && t.creada < desde) || (hasta && t.creada >= hasta)) continue;
      const dias = t.completada
        ? Math.max(0, t.completada.getTime() - t.creada.getTime()) / MS_DIA
        : 0;
      duraciones.push(dias);
      sumar(porTablero, nombre, dias);
      sumar(porSeccion, seccionDeTablero(t.tableroId ?? ''), dias);
      sumar(porMesCreacion, mesDe(t.creada), dias);
      if (t.completada) sumar(porMesCierre, mesDe(t.completada), dias);
    }
    duraciones.sort((a, b) => a - b);
    const n = duraciones.length;
    const mitad = Math.floor(n / 2);

    const ultimas = await this.archivadasService.ultimas(
      usuario,
      { seccion, tablero, desde, hasta },
      ULTIMAS,
    );
    return {
      n,
      dias: duraciones.reduce((suma, d) => suma + d, 0),
      minimo: duraciones[0] ?? null,
      mediana: !n
        ? null
        : n % 2
          ? duraciones[mitad]
          : (duraciones[mitad - 1] + duraciones[mitad]) / 2,
      maximo: duraciones[n - 1] ?? null,
      porTablero: [...porTablero].map(([nombre, a]) => ({ nombre, ...a })),
      porSeccion: [...porSeccion].map(([s, a]) => ({ seccion: s, ...a })),
      porMesCreacion: [...porMesCreacion].map(([mes, a]) => ({ mes, ...a })),
      porMesCierre: [...porMesCierre].map(([mes, a]) => ({ mes, ...a })),
      tableros: [...new Set(todas.map((t) => nombreDe(t.tableroNombre)))],
      ultimas: ultimas.map((t) => ({
        id: t.id,
        titulo: t.titulo,
        descripcion: t.descripcion ?? '',
        tablero: nombreDe(t.origenTableroNombre),
        columna: t.origenColumnaNombre || '—',
        creada: t.fechaCreacion,
        completada: t.fechaArchivado ?? null,
      })),
    };
  }

  async getResumen(usuario: ConPermisos, modulo: ModuloFiltro = 'todos') {
    const tarjetasActivas = await this.tarjetasActivas(modulo);

    const archivadas = await this.archivadasService.paraInformes(
      usuario,
      seccionDe(modulo),
    );

    // Calcular tiempo medio
    let totalHoras = 0;
    let countConTiempo = 0;
    for (const arch of archivadas) {
      if (arch.completada) {
        const diffMs = Math.max(
          0,
          arch.completada.getTime() - arch.creada.getTime(),
        );
        totalHoras += diffMs / (1000 * 60 * 60);
        countConTiempo++;
      }
    }

    const promedioHoras = countConTiempo > 0 ? totalHoras / countConTiempo : 0;
    const promedioDias = (promedioHoras / 24).toFixed(1);

    // Calcular incidencias en activas + archivadas
    const todas = [...tarjetasActivas, ...archivadas];
    const conIncidencia = todas.filter(
      (t) => t.incidencia && t.incidencia !== 'Sin incidencia',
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

  async getTiempos(
    usuario: ConPermisos,
    modulo: ModuloFiltro = 'todos',
  ): Promise<TarjetaTiempoItem[]> {
    const archivadas = await this.archivadasService.sinComentarios(
      usuario,
      seccionDe(modulo),
    );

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

  async getIncidencias(usuario: ConPermisos, modulo: ModuloFiltro = 'todos') {
    const tarjetasActivas = await this.tarjetasActivas(modulo);

    const archivadas = await this.archivadasService.sinComentarios(
      usuario,
      seccionDe(modulo),
      { soloConIncidencia: true },
    );

    const itemsConIncidencia: TarjetaIncidenciaItem[] = [];

    // Recoger incidencias de activas
    for (const t of tarjetasActivas) {
      if (t.incidencia && t.incidencia !== 'Sin incidencia') {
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
      if (t.incidencia && t.incidencia !== 'Sin incidencia') {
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
