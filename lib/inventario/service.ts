import type {
  DetalleTraslado,
  MovimientoKardex,
  StockUbicacion,
  TipoMovKardex,
  OrigenMovKardex,
} from "./types";

// ─── Costo Promedio Ponderado (CPP) ──────────────────────────────────────────

/**
 * Recalcula el costo promedio ponderado al recibir una nueva entrada.
 *
 * CPP nuevo = (cantidad_actual × cpp_actual + cantidad_nueva × costo_nuevo)
 *             ─────────────────────────────────────────────────────────────
 *                       cantidad_actual + cantidad_nueva
 */
export function calcularCPP(
  cantidadActual: number,
  cppActual: number,
  cantidadNueva: number,
  costoNuevo: number
): number {
  const totalCantidad = cantidadActual + cantidadNueva;
  if (totalCantidad === 0) return 0;
  return (cantidadActual * cppActual + cantidadNueva * costoNuevo) / totalCantidad;
}

// ─── Validación de stock ──────────────────────────────────────────────────────

export interface ValidacionStock {
  valido: boolean;
  errores: { productoId: string; nombre: string; disponible: number; solicitado: number }[];
}

/**
 * Verifica que haya suficiente stock en la ubicación origen para todos
 * los ítems de un traslado. Rechaza el traslado si cualquier ítem no tiene
 * suficiente cantidad disponible.
 */
export function validarStockOrigen(
  items: Pick<DetalleTraslado, "productoId" | "cantidad">[],
  stockOrigen: StockUbicacion[],
  nombreProductos: Record<string, string> = {}
): ValidacionStock {
  const errores: ValidacionStock["errores"] = [];

  for (const item of items) {
    const stockItem = stockOrigen.find((s) => s.productoId === item.productoId);
    const disponible = stockItem?.cantidad ?? 0;

    if (disponible < item.cantidad) {
      errores.push({
        productoId: item.productoId,
        nombre: nombreProductos[item.productoId] ?? item.productoId,
        disponible,
        solicitado: item.cantidad,
      });
    }
  }

  return { valido: errores.length === 0, errores };
}

// ─── Generación de movimientos Kardex ────────────────────────────────────────

/**
 * Genera el par de movimientos Kardex al completar un traslado:
 *   - SALIDA  de la ubicación origen
 *   - ENTRADA a la ubicación destino
 *
 * Los costos se toman del CPP vigente en la ubicación origen (snapshot).
 */
export function generarMovimientosTraslado(params: {
  restaurantId:  string;
  trasladoId:    string;
  fecha:         string;
  origenId:      string;
  destinoId:     string;
  items:         DetalleTraslado[];
  stockOrigen:   StockUbicacion[];
  saldosOrigen:  Record<string, { cantidad: number; valor: number }>;
  saldosDestino: Record<string, { cantidad: number; valor: number }>;
}): Omit<MovimientoKardex, "id">[] {
  const movimientos: Omit<MovimientoKardex, "id">[] = [];

  for (const item of params.items) {
    const stockActual = params.stockOrigen.find((s) => s.productoId === item.productoId);
    const cpp         = stockActual?.costoPromedio ?? item.costoUnitario;
    const costoTotal  = item.cantidad * cpp;

    const saldoOrig = params.saldosOrigen[item.productoId] ?? { cantidad: stockActual?.cantidad ?? 0, valor: stockActual?.valorTotal ?? 0 };
    const saldoDest = params.saldosDestino[item.productoId] ?? { cantidad: 0, valor: 0 };

    // 1. SALIDA de origen
    movimientos.push({
      restaurantId:  params.restaurantId,
      fecha:         params.fecha,
      tipo:          "SALIDA" as TipoMovKardex,
      origen:        "TRASLADO" as OrigenMovKardex,
      productoId:    item.productoId,
      ubicacionId:   params.origenId,
      cantidad:      item.cantidad,
      costoUnitario: cpp,
      costoTotal,
      saldoCantidad: saldoOrig.cantidad - item.cantidad,
      saldoValor:    saldoOrig.valor - costoTotal,
      trasladoId:    params.trasladoId,
    });

    // 2. ENTRADA a destino (mismo CPP — el costo no cambia al trasladar)
    movimientos.push({
      restaurantId:  params.restaurantId,
      fecha:         params.fecha,
      tipo:          "ENTRADA" as TipoMovKardex,
      origen:        "TRASLADO" as OrigenMovKardex,
      productoId:    item.productoId,
      ubicacionId:   params.destinoId,
      cantidad:      item.cantidad,
      costoUnitario: cpp,
      costoTotal,
      saldoCantidad: saldoDest.cantidad + item.cantidad,
      saldoValor:    saldoDest.valor + costoTotal,
      trasladoId:    params.trasladoId,
    });
  }

  return movimientos;
}

// ─── Stock en tiempo real ─────────────────────────────────────────────────────

/**
 * Filtra el stock por ubicación y devuelve solo los productos con cantidad > 0.
 * Útil para la vista "¿Cuántos kg de salmón hay en cocina vs bodega?"
 */
export function stockPorUbicacion(
  todosLosStock: StockUbicacion[],
  ubicacionId: string
): StockUbicacion[] {
  return todosLosStock.filter(
    (s) => s.ubicacionId === ubicacionId && s.cantidad > 0
  );
}

/**
 * Devuelve el stock disponible de un producto en una ubicación específica.
 * Retorna 0 si no existe registro.
 */
export function stockDisponible(
  stock: StockUbicacion[],
  productoId: string,
  ubicacionId: string
): number {
  return (
    stock.find(
      (s) => s.productoId === productoId && s.ubicacionId === ubicacionId
    )?.cantidad ?? 0
  );
}
