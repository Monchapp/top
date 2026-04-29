import Dexie, { type Table } from "dexie";

// ─── TIPOS BASE ──────────────────────────────────────────────────────────────

export interface LocalBase {
  id: string;
  restaurantId: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number; // undefined = pendiente de sync
}

// ─── ENTIDADES ───────────────────────────────────────────────────────────────

export interface LocalDepartamento extends LocalBase {
  nombre: string;
  tipo: "BODEGA" | "COCINA" | "BAR" | "CUSTOM";
}

export interface LocalProducto extends LocalBase {
  nombre: string;
  unidad: string;
  tipo: "INSUMO" | "PRODUCTO" | "AMBOS";
  categoria?: string;
  stockMinimo: number;
  costoUltimo?: number;
}

export interface LocalProveedor extends LocalBase {
  nombre: string;
  telefono?: string;
  email?: string;
  rfc?: string;
  notas?: string;
}

export interface LocalStockDepartamento {
  id: string;
  restaurantId: string;
  departamentoId: string;
  productoId: string;
  cantidad: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface LocalFacturaCompraItem {
  id: string;
  facturaId: string;
  productoId: string;
  productoNombre?: string;
  cantidad: number;
  precioUnit: number;
  total: number;
}

export interface LocalFacturaCompra extends LocalBase {
  proveedorId: string;
  proveedorNombre?: string;
  folio?: string;
  fecha: number; // timestamp ms
  subtotal: number;
  iva: number;
  total: number;
  estado: "PENDIENTE" | "PAGADA" | "CANCELADA";
  notas?: string;
  items: LocalFacturaCompraItem[];
}

export interface LocalVentaItem {
  id: string;
  ventaId: string;
  productoId?: string;
  menuItemId?: string;
  nombre: string;
  cantidad: number;
  precio: number;
  total: number;
}

export interface LocalVenta extends LocalBase {
  departamentoId?: string;
  fecha: number; // timestamp ms
  turno?: string;
  totalEfectivo: number;
  totalTarjeta: number;
  totalSinpe: number;
  totalOtros: number;
  total: number;
  notas?: string;
  items: LocalVentaItem[];
}

export interface LocalTrasladoItem {
  id: string;
  trasladoId: string;
  productoId: string;
  productoNombre?: string;
  cantidad: number;
}

export interface LocalTraslado extends LocalBase {
  origenId: string;
  destinoId: string;
  fecha: number; // timestamp ms
  estado: "PENDIENTE" | "COMPLETADO" | "CANCELADO";
  notas?: string;
  items: LocalTrasladoItem[];
}

// ─── RRHH: RECURSOS HUMANOS & TIME ATTENDANCE ────────────────────────────────

export interface LocalEmpleado extends LocalBase {
  nombre: string;
  apellido: string;
  documento: string;
  email?: string;
  telefono?: string;
  activo: boolean;
  fechaIngreso: number; // timestamp ms
  notas?: string;
}

export interface LocalRolEmpleado {
  id: string;
  restaurantId: string;
  nombre: string;
  descripcion?: string;
  activo: boolean;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface LocalTarifaPago {
  id: string;
  restaurantId: string;
  empleadoId: string;
  rolId: string;
  tipo: "POR_HORA" | "FIJO_DIARIO" | "FIJO_SEMANAL" | "FIJO_MENSUAL";
  monto: number;
  moneda: string;
  vigenciaDesde: number; // timestamp ms
  vigenciaHasta?: number; // undefined = vigente actualmente
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface LocalRegistroTiempo extends LocalBase {
  empleadoId: string;
  departamentoId: string; // Centro de Costo
  rolId: string;
  tarifaPagoId: string;
  tipo: "ENTRADA" | "SALIDA" | "INICIO_DESCANSO" | "FIN_DESCANSO";
  timestamp: number;     // ← Capturado localmente — honesto aunque haya sido offline
  timestampISO: string;  // ISO string original del dispositivo (auditoría)
  deviceId?: string;
  observaciones?: string;
}

// ─── BASE DE DATOS DEXIE ─────────────────────────────────────────────────────

export class RestaurantLocalDB extends Dexie {
  departamentos!: Table<LocalDepartamento>;
  productos!: Table<LocalProducto>;
  proveedores!: Table<LocalProveedor>;
  stockDepartamento!: Table<LocalStockDepartamento>;
  facturasCompra!: Table<LocalFacturaCompra>;
  ventas!: Table<LocalVenta>;
  traslados!: Table<LocalTraslado>;

  // RRHH
  empleados!: Table<LocalEmpleado>;
  rolesEmpleado!: Table<LocalRolEmpleado>;
  tarifasPago!: Table<LocalTarifaPago>;
  registrosTiempo!: Table<LocalRegistroTiempo>;

  constructor() {
    super("RestaurantLocalDB");

    this.version(1).stores({
      departamentos: "id, restaurantId, syncedAt, deletedAt",
      productos: "id, restaurantId, tipo, syncedAt, deletedAt",
      proveedores: "id, restaurantId, syncedAt, deletedAt",
      stockDepartamento: "id, restaurantId, departamentoId, productoId, syncedAt",
      facturasCompra: "id, restaurantId, fecha, proveedorId, estado, syncedAt, deletedAt",
      ventas: "id, restaurantId, fecha, departamentoId, syncedAt, deletedAt",
      traslados: "id, restaurantId, fecha, origenId, destinoId, estado, syncedAt, deletedAt",
    });

    // v2: agrega tablas RRHH sin tocar las existentes
    this.version(2).stores({
      departamentos: "id, restaurantId, syncedAt, deletedAt",
      productos: "id, restaurantId, tipo, syncedAt, deletedAt",
      proveedores: "id, restaurantId, syncedAt, deletedAt",
      stockDepartamento: "id, restaurantId, departamentoId, productoId, syncedAt",
      facturasCompra: "id, restaurantId, fecha, proveedorId, estado, syncedAt, deletedAt",
      ventas: "id, restaurantId, fecha, departamentoId, syncedAt, deletedAt",
      traslados: "id, restaurantId, fecha, origenId, destinoId, estado, syncedAt, deletedAt",
      // Nuevas tablas RRHH
      empleados: "id, restaurantId, [restaurantId+activo], syncedAt, deletedAt",
      rolesEmpleado: "id, restaurantId, syncedAt",
      tarifasPago: "id, restaurantId, empleadoId, [empleadoId+vigenciaDesde], syncedAt",
      registrosTiempo: "id, restaurantId, empleadoId, [restaurantId+empleadoId], [restaurantId+timestamp], timestamp, syncedAt, deletedAt",
    });
  }
}

// Singleton — reutilizar entre renders (solo client-side)
let _db: RestaurantLocalDB | null = null;

export function getLocalDB(): RestaurantLocalDB {
  if (typeof window === "undefined") {
    throw new Error("getLocalDB() solo puede usarse en el cliente");
  }
  if (!_db) {
    _db = new RestaurantLocalDB();
  }
  return _db;
}

export const db = typeof window !== "undefined" ? new RestaurantLocalDB() : null;
