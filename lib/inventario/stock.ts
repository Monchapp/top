/**
 * Helpers de movimiento de stock (entradas y salidas).
 *
 * Entradas:  al registrar una factura de compra, se incrementa el stock
 *            del departamento receptor (Bodega por defecto).
 *
 * Salidas:   al marcar un pedido como PAGADO, se descuenta el stock del
 *            departamento donde se usa cada ficha técnica (Cocina por defecto).
 */

import { prisma } from "@/lib/db/prisma";

// ─── Helpers de departamento ──────────────────────────────────────────────────

/**
 * Devuelve el id del primer departamento BODEGA del restaurante, o null.
 */
export async function findBodega(restaurantId: string): Promise<string | null> {
  const dept = await prisma.departamento.findFirst({
    where: { restaurantId, tipo: "BODEGA", deletedAt: null },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return dept?.id ?? null;
}

/**
 * Devuelve el id del primer departamento COCINA del restaurante.
 * Si no hay COCINA, cae en BODEGA.
 * Se usa como destino por defecto en los descuentos de pedidos.
 */
export async function findCocinaOBodega(restaurantId: string): Promise<string | null> {
  // Primero intentar COCINA
  const cocina = await prisma.departamento.findFirst({
    where: { restaurantId, tipo: "COCINA", deletedAt: null },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (cocina) return cocina.id;

  // Fallback: BODEGA
  const bodega = await prisma.departamento.findFirst({
    where: { restaurantId, tipo: "BODEGA", deletedAt: null },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return bodega?.id ?? null;
}

// ─── Entrada de stock por factura de compra ───────────────────────────────────

interface ItemCompra {
  productoId: string;
  cantidad: number;
}

/**
 * Incrementa el stock de cada ítem de una factura de compra.
 * - Si se proporciona `departamentoId`, se usa ese departamento.
 * - Si no, se busca la primera Bodega del restaurante.
 * - Si no hay ningún departamento, no se modifica el stock
 *   (la factura se registra igual).
 *
 * Las cantidades están en `unidadCompra` del producto (kg, litro, unidad, etc.)
 */
export async function registrarEntradaStock(
  restaurantId: string,
  items: ItemCompra[],
  departamentoId?: string | null
): Promise<{ departamentoId: string; movimientos: number } | null> {
  const deptId = departamentoId || (await findBodega(restaurantId));
  if (!deptId) return null;

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.stockDepartamento.upsert({
        where: {
          departamentoId_productoId: {
            departamentoId: deptId,
            productoId: item.productoId,
          },
        },
        update: { cantidad: { increment: item.cantidad } },
        create: {
          departamentoId: deptId,
          productoId: item.productoId,
          cantidad: item.cantidad,
        },
      });
    }
  });

  return { departamentoId: deptId, movimientos: items.length };
}

// ─── Salida de stock por pedido pagado ────────────────────────────────────────

/**
 * Descuenta del inventario los ingredientes consumidos al pagar un pedido.
 *
 * Por cada PedidoItem:
 *   - Busca el MenuItem → FichaTecnica → Ingredientes
 *   - Calcula cantidad consumida: (cantidadReceta / rendimiento) × itemQty
 *   - Convierte a unidades de stock: cantidadReceta / factorConversion
 *   - Rebaja de StockDepartamento[ficha.departamentoId ?? cocinaDefault]
 *
 * Solo rebaja si ya existe el registro de stock (no crea negativo).
 */
export async function descontarStockPorPedido(
  restaurantId: string,
  pedidoId: string
): Promise<{ procesados: number; rebajas: Array<{ producto: string; cantidad: number }> }> {
  const pedidoItems = await prisma.pedidoItem.findMany({
    where: { pedidoId },
    include: {
      menuItem: {
        include: {
          fichaTecnica: {
            select: {
              departamentoId: true,
              rendimiento: true,
              ingredientes: {
                include: {
                  producto: {
                    select: { id: true, nombre: true, factorConversion: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  // departamento por defecto (Cocina o Bodega) — se resuelve una sola vez
  let defaultDeptId: string | null | undefined = undefined;

  type Key = string; // `${departamentoId}::${productoId}`
  const rebajasMap = new Map<Key, { departamentoId: string; productoId: string; nombre: string; cantidad: number }>();

  for (const item of pedidoItems) {
    const ficha = item.menuItem?.fichaTecnica;
    if (!ficha || ficha.ingredientes.length === 0) continue;

    const rendimiento = ficha.rendimiento > 0 ? ficha.rendimiento : 1;

    // Resolver departamento: ficha propia → default Cocina/Bodega
    let deptId = ficha.departamentoId;
    if (!deptId) {
      if (defaultDeptId === undefined) {
        defaultDeptId = await findCocinaOBodega(restaurantId);
      }
      deptId = defaultDeptId;
    }
    if (!deptId) continue; // sin departamento configurado, omitir

    for (const ing of ficha.ingredientes) {
      const factor = ing.producto.factorConversion > 0 ? ing.producto.factorConversion : 1;
      // Cantidad en unidad de receta para los ítems del pedido
      const qtdReceta = (ing.cantidadReceta / rendimiento) * item.cantidad;
      // Convertir a unidad de stock (unidadCompra)
      const qtdStock = qtdReceta / factor;

      const key: Key = `${deptId}::${ing.productoId}`;
      const prev = rebajasMap.get(key);
      if (prev) {
        prev.cantidad += qtdStock;
      } else {
        rebajasMap.set(key, {
          departamentoId: deptId,
          productoId: ing.productoId,
          nombre: ing.producto.nombre,
          cantidad: qtdStock,
        });
      }
    }
  }

  if (rebajasMap.size === 0) {
    return { procesados: 0, rebajas: [] };
  }

  const rebajasList = [...rebajasMap.values()];

  await prisma.$transaction(async (tx) => {
    for (const r of rebajasList) {
      const stock = await tx.stockDepartamento.findFirst({
        where: { departamentoId: r.departamentoId, productoId: r.productoId },
      });
      if (stock) {
        await tx.stockDepartamento.update({
          where: { id: stock.id },
          data: { cantidad: Math.max(0, stock.cantidad - r.cantidad) },
        });
      }
      // Si no existe registro de stock, no se hace nada (evita negativos)
    }
  });

  return {
    procesados: rebajasList.length,
    rebajas: rebajasList.map((r) => ({
      producto: r.nombre,
      cantidad: Math.round(r.cantidad * 10000) / 10000,
    })),
  };
}
