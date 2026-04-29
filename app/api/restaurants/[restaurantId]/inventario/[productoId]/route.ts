import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; productoId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, productoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { nombre, unidad, tipo, categoria, stockMinimo, costoUltimo } = body;

    const producto = await prisma.producto.update({
      where: { id: productoId },
      data: {
        ...(nombre !== undefined && { nombre }),
        ...(unidad !== undefined && { unidad }),
        ...(tipo !== undefined && { tipo }),
        ...(categoria !== undefined && { categoria }),
        ...(stockMinimo !== undefined && { stockMinimo }),
        ...(costoUltimo !== undefined && { costoUltimo }),
      },
    });

    return NextResponse.json(producto);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, productoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.producto.update({
      where: { id: productoId },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
