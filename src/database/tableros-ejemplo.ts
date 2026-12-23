import { Etiqueta, Prioridad, Seccion } from '../common/interfaces';

interface TableroEjemplo {
  id: string;
  nombre: string;
  descripcion: string;
  color: string;
  colorDark: string;
  icono: string;
  tipo: Exclude<Seccion, 'garantias'>;
  columnas: {
    id: string;
    nombre: string;
    color: string;
    tarjetas: {
      id: string;
      titulo: string;
      descripcion: string;
      descripcionDetalle: string;
      etiquetas: Etiqueta[];
      prioridad: Prioridad;
      fechaCreacion: string;
    }[];
  }[];
}

/** Tableros de ejemplo que antes solo existían en el front. */
export const TABLEROS_EJEMPLO: TableroEjemplo[] = [
  {
    id: "2",
    nombre: "Control de Calidad",
    descripcion: "Revisión y aprobación de trabajos terminados antes de entrega",
    color: "#2980b9",
    colorDark: "#1a6fa0",
    icono: "✅",
    columnas: [
      {
        id: "c2-1",
        nombre: "Por revisar",
        color: "#e74c3c",
        tarjetas: [
          {
            id: "t6",
            titulo: "Inspección pintura completa",
            descripcion: "Mercedes GLC · 2345-PQR",
            descripcionDetalle: "Revisión completa de pintura tras reparación de carrocería lateral.",
            etiquetas: [
              {
                id: "e8",
                texto: "Pintura",
                color: "#3498db"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-23T06:00:00.000Z"
          }
        ]
      },
      {
        id: "c2-2",
        nombre: "En inspección",
        color: "#f39c12",
        tarjetas: [
          {
            id: "t7",
            titulo: "Verificación alineación",
            descripcion: "Volkswagen Golf · 6789-STU",
            descripcionDetalle: "Comprobación de geometría tras reparación de tren delantero.",
            etiquetas: [
              {
                id: "e9",
                texto: "Mecánica",
                color: "#8e44ad"
              }
            ],
            prioridad: "media",
            fechaCreacion: "2026-10-22T08:00:00.000Z"
          }
        ]
      },
      {
        id: "c2-3",
        nombre: "Aprobado",
        color: "#27ae60",
        tarjetas: []
      },
      {
        id: "c2-4",
        nombre: "Entregado",
        color: "#95a5a6",
        tarjetas: [
          {
            id: "t8",
            titulo: "Entrega Renault Clio",
            descripcion: "Renault Clio · 1111-VWX",
            descripcionDetalle: "Vehículo entregado al cliente con toda la documentación.",
            etiquetas: [
              {
                id: "e10",
                texto: "Entregado",
                color: "#27ae60"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-15T07:00:00.000Z"
          }
        ]
      }
    ],
    tipo: "carroceria"
  },
  {
    id: "3",
    nombre: "Recambios y Piezas",
    descripcion: "Gestión de pedidos y stock de piezas de carrocería",
    color: "#27ae60",
    colorDark: "#1e8449",
    icono: "📦",
    columnas: [
      {
        id: "c3-1",
        nombre: "Solicitud",
        color: "#e74c3c",
        tarjetas: [
          {
            id: "t9",
            titulo: "Paragolpes delantero BMW",
            descripcion: "Ref: BMW-PD-2024",
            descripcionDetalle: "Paragolpes delantero original para BMW X5 F15. Incluye soporte y rejilla.",
            etiquetas: [
              {
                id: "e11",
                texto: "Urgente",
                color: "#e74c3c"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-23T05:00:00.000Z"
          }
        ]
      },
      {
        id: "c3-2",
        nombre: "Pedido",
        color: "#f39c12",
        tarjetas: [
          {
            id: "t10",
            titulo: "Aleta trasera Audi",
            descripcion: "Ref: AU-AT-887",
            descripcionDetalle: "Aleta trasera izquierda para Audi A4 B9. Pieza nueva original.",
            etiquetas: [
              {
                id: "e12",
                texto: "Audi",
                color: "#1a5276"
              }
            ],
            prioridad: "media",
            fechaCreacion: "2026-10-21T09:00:00.000Z"
          }
        ]
      },
      {
        id: "c3-3",
        nombre: "Recibido",
        color: "#27ae60",
        tarjetas: []
      }
    ],
    tipo: "carroceria"
  },
  {
    id: "4",
    nombre: "Historial de Vehículos",
    descripcion: "Registro histórico de intervenciones por vehículo",
    color: "#8e44ad",
    colorDark: "#7d3c98",
    icono: "📋",
    columnas: [
      {
        id: "c4-1",
        nombre: "Registro",
        color: "#8e44ad",
        tarjetas: [
          {
            id: "t11",
            titulo: "Documentar reparación Ford",
            descripcion: "Ford Mustang · 4444-YZA",
            descripcionDetalle: "Pendiente de fotografiar y archivar el expediente completo de reparación.",
            etiquetas: [
              {
                id: "e13",
                texto: "Ford",
                color: "#c0392b"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-22T14:00:00.000Z"
          }
        ]
      },
      {
        id: "c4-2",
        nombre: "Fotografiado",
        color: "#3498db",
        tarjetas: []
      },
      {
        id: "c4-3",
        nombre: "Archivado",
        color: "#95a5a6",
        tarjetas: [
          {
            id: "t12",
            titulo: "Expediente Citroën C3",
            descripcion: "Citroën C3 · 5555-BCD",
            descripcionDetalle: "Expediente completo archivado con fotos antes/después y facturas.",
            etiquetas: [
              {
                id: "e14",
                texto: "Archivado",
                color: "#7f8c8d"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-10T07:00:00.000Z"
          }
        ]
      }
    ],
    tipo: "carroceria"
  },
  {
    id: "r2",
    nombre: "Taller 2",
    descripcion: "Seguimiento del transporte, matriculación y entrega de los vehículos contratados",
    color: "#059669",
    colorDark: "#047857",
    icono: "🚚",
    columnas: [
      {
        id: "r2-col-1",
        nombre: "Pendiente solicitar autorización",
        color: "#64748b",
        tarjetas: [
          {
            id: "rt6",
            titulo: "Volkswagen Tiguan e-Hybrid",
            descripcion: "Transporte ferroviario · Llegada estimada 28/10",
            descripcionDetalle: "Unidad asignada VIN: WVWZZZ5NZMW123456. En transporte desde planta de Wolfsburg hacia campa central.",
            etiquetas: [
              {
                id: "re9",
                texto: "Híbrido",
                color: "#0d9488"
              }
            ],
            prioridad: "media",
            fechaCreacion: "2026-10-20T06:00:00.000Z"
          }
        ]
      },
      {
        id: "r2-col-2",
        nombre: "Autorización solicitada",
        color: "#f59e0b",
        tarjetas: [
          {
            id: "rt7",
            titulo: "BMW Serie 3 Touring",
            descripcion: "Matrícula en trámite DGT · Limpieza inicial",
            descripcionDetalle: "Vehículo recibido en campa. Documentación enviada a gestoría para expedición de placas de matrícula provisionales/definitivas.",
            etiquetas: [
              {
                id: "re10",
                texto: "Matriculación",
                color: "#e11d48"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-22T08:00:00.000Z"
          }
        ]
      },
      {
        id: "r2-col-3",
        nombre: "Autorizado",
        color: "#10b981",
        tarjetas: [
          {
            id: "rt8",
            titulo: "Hyundai Tucson 1.6 TGDI",
            descripcion: "Cita acordada: Viernes 24/10 11:00h",
            descripcionDetalle: "Revisión pre-entrega (PDI) completada, tarjeta de combustible cargada, bienvenida y manuales listos.",
            etiquetas: [
              {
                id: "re11",
                texto: "Cita fijada",
                color: "#2563eb"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-21T14:00:00.000Z"
          }
        ]
      },
      {
        id: "r2-col-4",
        nombre: "Para facturar",
        color: "#6366f1",
        tarjetas: [
          {
            id: "rt9",
            titulo: "Toyota Yaris Cross",
            descripcion: "Entregado con acta firmada · 8923-MZX",
            descripcionDetalle: "Acta de entrega firmada sin incidencias estéticas ni mecánicas. Activada la póliza de seguro y telemetría.",
            etiquetas: [
              {
                id: "re12",
                texto: "Acta OK",
                color: "#15803d"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-15T10:00:00.000Z"
          }
        ]
      }
    ],
    tipo: "renting"
  },
  {
    id: "r3",
    nombre: "Taller 3",
    descripcion: "Mantenimientos preventivos, siniestros y cambios de neumáticos",
    color: "#7c3aed",
    colorDark: "#6d28d9",
    icono: "🔄",
    columnas: [
      {
        id: "r3-col-1",
        nombre: "Pendiente solicitar autorización",
        color: "#64748b",
        tarjetas: [
          {
            id: "rt10",
            titulo: "Revisión Oficial 60.000 km",
            descripcion: "Skoda Octavia · 4412-KLP",
            descripcionDetalle: "Cambio de aceite, filtros y bujías según plan de mantenimiento estipulado por fabricante.",
            etiquetas: [
              {
                id: "re13",
                texto: "Service",
                color: "#3b82f6"
              }
            ],
            prioridad: "media",
            fechaCreacion: "2026-10-23T06:30:00.000Z"
          }
        ]
      },
      {
        id: "r3-col-2",
        nombre: "Autorización solicitada",
        color: "#f59e0b",
        tarjetas: [
          {
            id: "rt11",
            titulo: "Sustitución 4 neumáticos 225/45 R17",
            descripcion: "Seat León · 1198-LMN (Desgaste 1.8mm)",
            descripcionDetalle: "Autorizado juego Michelin Primacy 4 en red de talleres concertada.",
            etiquetas: [
              {
                id: "re14",
                texto: "Ruedas",
                color: "#ea580c"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-22T11:40:00.000Z"
          }
        ]
      },
      {
        id: "r3-col-3",
        nombre: "Autorizado",
        color: "#10b981",
        tarjetas: [
          {
            id: "rt12",
            titulo: "Inspección ITV 4º Año",
            descripcion: "Renault Megane · 0092-KTY",
            descripcionDetalle: "Cita previa reservada para ITV de vencimiento reglamentario.",
            etiquetas: [
              {
                id: "re15",
                texto: "ITV",
                color: "#7c3aed"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-18T08:00:00.000Z"
          }
        ]
      },
      {
        id: "r3-col-4",
        nombre: "Para facturar",
        color: "#6366f1",
        tarjetas: []
      }
    ],
    tipo: "renting"
  },
  {
    id: "r4",
    nombre: "Backoffice",
    descripcion: "Contratos próximos a expirar, renovaciones o peritaje de devolución",
    color: "#be185d",
    colorDark: "#9d174d",
    icono: "🏁",
    columnas: [
      {
        id: "r4-col-1",
        nombre: "Pendiente solicitar autorización",
        color: "#64748b",
        tarjetas: [
          {
            id: "rt13",
            titulo: "Propuesta de Renovación Renting",
            descripcion: "Kia Sportage · Vence 15/12/2026",
            descripcionDetalle: "Oferta enviada al cliente para sustitución por nuevo Kia Sportage HEV o extensión contractual de 12 meses.",
            etiquetas: [
              {
                id: "re16",
                texto: "Renovación",
                color: "#be185d"
              }
            ],
            prioridad: "media",
            fechaCreacion: "2026-10-20T09:00:00.000Z"
          }
        ]
      },
      {
        id: "r4-col-2",
        nombre: "Autorización solicitada",
        color: "#f59e0b",
        tarjetas: [
          {
            id: "rt14",
            titulo: "Inspección Fin de Contrato",
            descripcion: "Nissan Qashqai · DEKRA cita 27/10",
            descripcionDetalle: "Peritación técnica de estado de carrocería, desgaste interior y kilómetros reales para liquidación de excesos/daños.",
            etiquetas: [
              {
                id: "re17",
                texto: "Peritaje",
                color: "#4f46e5"
              }
            ],
            prioridad: "alta",
            fechaCreacion: "2026-10-21T07:00:00.000Z"
          }
        ]
      },
      {
        id: "r4-col-3",
        nombre: "Autorizado",
        color: "#10b981",
        tarjetas: [
          {
            id: "rt15",
            titulo: "Cierre Expediente Renting",
            descripcion: "Citroën C4 · Facturación final aprobada",
            descripcionDetalle: "Liquidación de fianza y cierre formal de póliza y renting.",
            etiquetas: [
              {
                id: "re18",
                texto: "Cerrado",
                color: "#16a34a"
              }
            ],
            prioridad: "baja",
            fechaCreacion: "2026-10-10T14:00:00.000Z"
          }
        ]
      },
      {
        id: "r4-col-4",
        nombre: "Para facturar",
        color: "#6366f1",
        tarjetas: []
      }
    ],
    tipo: "renting"
  }
];
