"use client";

import { useMemo } from "react";
import { stockPorUbicacion, stockDisponible, validarStockOrigen } from "./service";
import type { StockUbicacion, DetalleTraslado } from "./types";

/**
 * Hook para consultar stock en tiempo real filtrado por ubicación.
 * Calcula también el valor total del inventario por ubicación.
 */
export function useStockUbicacion(
  todosLosStock: StockUbicacion[],
  ubicacionId: string | null
) {
  const stockFiltrado = useMemo(
    () => (ubicacionId ? stockPorUbicacion(todosLosStock, ubicacionId) : []),
    [todosLosStock, ubicacionId]
  );

  const valorTotal = useMemo(
    () => stockFiltrado.reduce((sum, s) => sum + s.valorTotal, 0),
    [stockFiltrado]
  );

  const getDisponible = useMemo(
    () => (productoId: string) =>
      ubicacionId
        ? stockDisponible(todosLosStock, productoId, ubicacionId)
        : 0,
    [todosLosStock, ubicacionId]
  );

  return { stockFiltrado, valorTotal, getDisponible };
}

/**
 * Hook para validar ítems del traslado contra el stock disponible en origen.
 * Devuelve errores de validación en tiempo real conforme el usuario llena el form.
 */
export function useValidacionTraslado(
  items: Pick<DetalleTraslado, "productoId" | "cantidad">[],
  stockOrigen: StockUbicacion[],
  nombreProductos: Record<string, string>
) {
  return useMemo(
    () => validarStockOrigen(items, stockOrigen, nombreProductos),
    [items, stockOrigen, nombreProductos]
  );
}
