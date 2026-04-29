import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// ─── POST — conteo físico / ajuste manual de stock ────────────────────────────
//
// Body: { ajustes: [{ departamentoId, productoId, cantidad }] }
// Hace upsert en StockDepartamento con la cantidad real reportada.
// Devuelve el listado de productos actualizados con su nuevo stock.

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const ajustes: { departamentoId: string; productoId: string; cantidad: number }[] =
      body.ajustes ?? [];

    if (!Array.isArray(ajustes) || ajustes.length === 0) {
      return NextResponse.json({ error: "Se requiere al menos un ajuste" }, { status: 400 });
    }

    // Verificar que todos los departamentos y productos pertenecen al restaurante
    const deptIds    = [...new Set(ajustes.map((a) => a.departamentoId))];
    const productoIds = [...new Set(ajustes.map((a) => a.productoId))];

    const [depts, prods] = await Promise.all([
      prisma.departamento.findMany({ where: { id: { in: deptIds }, restaurantId } }),
      prisma.producto.findMany({ where: { id: { in: productoIds }, restaurantId } }),
    ]);

    if (depts.length !== deptIds.length || prods.length !== productoIds.length) {
      return NextResponse.json({ error: "Departamento o producto no encontrado" }, { status: 404 });
    }

    // Upsert de cada ajuste en una transacción
    const resultados = await prisma.$transaction(
      ajustes.map(({ departamentoId, productoId, cantidad }) =>
        prisma.stockDepartamento.upsert({
          where:  { departamentoId_productoId: { departamentoId, productoId } },
          create: { departamentoId, productoId, cantidad: Math.max(0, cantidad) },
          update: { cantidad: Math.max(0, cantidad) },
        })
      )
    );

    return NextResponse.json({
      ok:          true,
      procesados:  resultados.length,
      resultados,
    });
  } catch (error) {
    console.error("POST /inventario/ajuste:", error);
    return NextResponse.json({ error: "Error al aplicar ajuste" }, { status: 500 });
  }
}
