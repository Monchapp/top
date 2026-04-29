import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const departamentoId = searchParams.get("departamento");

    const stock = await prisma.stockDepartamento.findMany({
      where: {
        departamento: { restaurantId, deletedAt: null },
        ...(departamentoId && { departamentoId }),
      },
      include: {
        departamento: { select: { nombre: true, tipo: true } },
        producto: {
          select: {
            nombre: true,
            unidad: true,
            stockMinimo: true,
            costoUltimo: true,
            tipo: true,
          },
        },
      },
      orderBy: [{ departamento: { nombre: "asc" } }, { producto: { nombre: "asc" } }],
    });

    // Identificar productos bajo stock mínimo
    const bajoMinimo = stock.filter(
      (s) => s.cantidad < s.producto.stockMinimo
    );

    return NextResponse.json({ stock, bajoMinimo });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
