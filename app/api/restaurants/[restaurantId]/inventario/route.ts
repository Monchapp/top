import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const productos = await prisma.producto.findMany({
      where: { restaurantId, deletedAt: null },
      orderBy: { nombre: "asc" },
      include: {
        stock: {
          include: { departamento: true },
          where: { departamento: { deletedAt: null } },
        },
      },
    });

    return NextResponse.json(productos);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      nombre, unidad, tipo, categoria, stockMinimo, costoUltimo,
      unidadCompra, unidadReceta, factorConversion,
    } = body;

    if (!nombre || !unidad) {
      return NextResponse.json({ error: "Nombre y unidad son requeridos" }, { status: 400 });
    }

    const producto = await prisma.producto.create({
      data: {
        restaurantId,
        nombre,
        unidad,
        tipo: tipo || "INSUMO",
        categoria: categoria || null,
        stockMinimo: stockMinimo ?? 0,
        costoUltimo: costoUltimo ?? null,
        ...(unidadCompra      && { unidadCompra }),
        ...(unidadReceta      && { unidadReceta }),
        ...(factorConversion  && { factorConversion: Number(factorConversion) }),
      },
    });

    return NextResponse.json(producto, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear producto" }, { status: 500 });
  }
}
