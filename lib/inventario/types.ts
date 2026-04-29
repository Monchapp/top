// ─── Enums ───────────────────────────────────────────────────────────────────

export type TipoUbicacion    = "BODEGA" | "COCINA" | "BAR" | "CONTABILIDAD" | "LIMPIEZA" | "CUSTOM";
export type EstadoTraslado   = "BORRADOR" | "EN_TRANSITO" | "RECIBIDO" | "CANCELADO";
export type TipoMovKardex    = "ENTRADA" | "SALIDA";
export type OrigenMovKardex  = "COMPRA" | "TRASLADO" | "VENTA" | "AJUSTE" | "INVENTARIO_INICIAL";

// ─── Ubicación (mapea a Departamento en DB) ───────────────────────────────────

export interface Ubicacion {
  id:          string;
  restaurantId: string;
  nombre:      string;
  tipo:        TipoUbicacion;
}

// ─── Stock en tiempo real por ubicación ──────────────────────────────────────

export interface StockUbicacion {
  ubicacionId:  string;
  ubicacion:    Pick<Ubicacion, "nombre" | "tipo">;
  productoId:   string;
  producto:     { nombre: string; unidad: string; costoUltimo?: number | null };
  cantidad:     number;
  costoPromedio: number;  // costo promedio ponderado (CPP)
  valorTotal:   number;   // cantidad × costoPromedio
}

// ─── Producto para traslados ──────────────────────────────────────────────────

export interface ProductoInventario {
  id:          string;
  nombre:      string;
  unidad:      string;
  tipo:        "INSUMO" | "PRODUCTO" | "AMBOS";
  categoria:   string | null;
  stockMinimo: number;
  costoUltimo: number | null;
  stock:       StockUbicacion[];
}

// ─── Detalle de un traslado (línea) ──────────────────────────────────────────

export interface DetalleTraslado {
  id?:        string;
  productoId: string;
  producto?:  Pick<ProductoInventario, "nombre" | "unidad">;
  cantidad:   number;
  unidad:     string;
  costoUnitario: number;  // CPP al momento del traslado (snapshot)
  costoTotal:    number;  // cantidad × costoUnitario
}

// ─── Documento de Traslado ────────────────────────────────────────────────────

export interface Traslado {
  id:                 string;
  restaurantId:       string;
  origenId:           string;
  origen:             Pick<Ubicacion, "nombre" | "tipo">;
  destinoId:          string;
  destino:            Pick<Ubicacion, "nombre" | "tipo">;
  fecha:              string;
  estado:             EstadoTraslado;
  notas?:             string | null;
  usuarioSolicitante?: string | null;
  items:              DetalleTraslado[];
  costoTotal:         number;  // suma de todos los ítems
  createdAt:          string;
  updatedAt:          string;
}

// ─── MovimientoKardex (núcleo contable del inventario) ───────────────────────
// Cada traslado completado genera DOS movimientos:
//   1. SALIDA  de ubicaciónOrigen  (resta stock)
//   2. ENTRADA a ubicaciónDestino  (suma stock)
// El costoUnitario se toma del CPP vigente al momento del movimiento.

export interface MovimientoKardex {
  id:            string;
  restaurantId:  string;
  fecha:         string;
  tipo:          TipoMovKardex;
  origen:        OrigenMovKardex;
  productoId:    string;
  producto?:     Pick<ProductoInventario, "nombre" | "unidad">;
  ubicacionId:   string;
  ubicacion?:    Pick<Ubicacion, "nombre">;
  cantidad:      number;
  costoUnitario: number;     // CPP en el momento del movimiento
  costoTotal:    number;     // cantidad × costoUnitario
  // Saldo acumulado en la ubicación después del movimiento
  saldoCantidad: number;
  saldoValor:    number;
  // Referencia al documento que originó el movimiento
  trasladoId?:   string | null;
  facturaId?:    string | null;
  ventaId?:      string | null;
  notas?:        string | null;
}
