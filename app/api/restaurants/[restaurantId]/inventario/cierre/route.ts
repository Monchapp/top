import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// ─── POST — cierre de inventario ──────────────────────────────────────────────
//
// Calcula la rebaja de materias primas correspondiente a todos los pedidos
// PAGADOS en la fecha indicada, usando las fichas técnicas de cada ítem del menú.
//
// Body: { fecha: "2026-03-13", departamentoId: "id-del-depto-donde-rebajar" }
//
// Flujo:
//  1. Obtener todos los pedidos PAGADOS en el día (pagadoEn entre 00:00 y 23:59)
//  2. Por cada PedidoItem → MenuItem → FichaTecnica → Ingredientes
//  3. Calcular cantidad consumida:
//       qty_receta × (pedidoItem.cantidad / ficha.rendimiento)
//       dividido factorConversion → da la cantidad en unidad de stock
//  4. Acumular por productoId
//  5. Restar del StockDepartamento del departamento indicado
//  6. Devolver resumen de la operación

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { fecha, departamentoId } = body as { fecha: string; departamentoId: string };

    if (!fecha || !departamentoId) {
      return NextResponse.json({ error: "fecha y departamentoId son requeridos" }, { status: 400 });
    }

    // ── Rango del día ──────────────────────────────────────────────────────
    const dia   = new Date(fecha);
    const inicio = new Date(dia); inicio.setUTCHours(0, 0, 0, 0);
    const fin    = new Date(dia); fin.setUTCHours(23, 59, 59, 999);

    // ── Pedidos PAGADOS en el día ──────────────────────────────────────────
    const pedidos = await prisma.pedido.findMany({
      where: {
        restaurantId,
        estado:   "PAGADO",
        pagadoEn: { gte: inicio, lte: fin },
      },
      include: {
        items: {
          include: {
            menuItem: {
              include: {
                fichaTecnica: {
                  include: {
                    ingredientes: {
                      include: {
                        producto: {
                          select: {
                            id: true, nombre: true, unidad: true,
                            factorConversion: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (pedidos.length === 0) {
      return NextResponse.json({
        ok: true,
        mensaje: "No hay pedidos pagados en la fecha indicada",
        pedidosProcesados: 0,
        rebajas: [],
      });
    }

    // ── Acumular rebajas por producto ──────────────────────────────────────
    //   rebajasMap: productoId → { nombre, unidad, cantidadStockUnit }
    type Rebaja = { productoId: string; nombre: string; unidad: string; cantidad: number };
    const rebajasMap = new Map<string, Rebaja>();

    for (const pedido of pedidos) {
      for (const item of pedido.items) {
        const ficha = item.menuItem?.fichaTecnica;
        if (!ficha || ficha.ingredientes.length === 0) continue;

        const rendimiento = ficha.rendimiento > 0 ? ficha.rendimiento : 1;

        for (const ing of ficha.ingredientes) {
          const prod     = ing.producto;
          const factor   = prod.factorConversion > 0 ? prod.factorConversion : 1;

          // Cantidad consumida en unidad de receta para este ítem
          const qtdReceta = (ing.cantidadReceta / rendimiento) * item.cantidad;

          // Convertir a unidad de stock (unidadCompra)
          const qtdStock = qtdReceta / factor;

          const prev = rebajasMap.get(prod.id);
          if (prev) {
            prev.cantidad += qtdStock;
          } else {
            rebajasMap.set(prod.id, {
              productoId: prod.id,
              nombre:     prod.nombre,
              unidad:     prod.unidad,
              cantidad:   qtdStock,
            });
          }
        }
      }
    }

    if (rebajasMap.size === 0) {
      return NextResponse.json({
        ok: true,
        mensaje: "Los pedidos no tienen fichas técnicas configuradas. No hubo rebajas.",
        pedidosProcesados: pedidos.length,
        rebajas: [],
      });
    }

    // ── Aplicar rebajas en transacción ────────────────────────────────────
    const rebajasList = [...rebajasMap.values()];

    await prisma.$transaction(async (tx) => {
      for (const r of rebajasList) {
        // Buscar registro de stock existente
        const stock = await tx.stockDepartamento.findFirst({
          where: { departamentoId, productoId: r.productoId },
        });

        if (stock) {
          await tx.stockDepartamento.update({
            where: { id: stock.id },
            data:  { cantidad: stock.cantidad - r.cantidad },
          });
        }
        // Si no existe registro de stock, no hay nada que rebajar
      }
    });

    // ── Leer stock actualizado para la respuesta ──────────────────────────
    const stockActualizado = await prisma.stockDepartamento.findMany({
      where: { departamentoId, productoId: { in: rebajasList.map((r) => r.productoId) } },
      include: { producto: { select: { nombre: true, unidad: true } } },
    });

    const stockMap = Object.fromEntries(stockActualizado.map((s) => [s.productoId, s.cantidad]));

    return NextResponse.json({
      ok:               true,
      pedidosProcesados: pedidos.length,
      rebajas: rebajasList.map((r) => ({
        productoId:      r.productoId,
        nombre:          r.nombre,
        unidad:          r.unidad,
        cantidadRebajada: Math.round(r.cantidad * 1000) / 1000,
        stockResultante: Math.round((stockMap[r.productoId] ?? 0) * 1000) / 1000,
      })),
    });
  } catch (error) {
    console.error("POST /inventario/cierre:", error);
    return NextResponse.json({ error: "Error al procesar el cierre" }, { status: 500 });
  }
}
