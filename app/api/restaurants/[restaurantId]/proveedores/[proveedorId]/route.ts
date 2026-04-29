import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; proveedorId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, proveedorId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();

    const proveedor = await prisma.proveedor.update({
      where: { id: proveedorId },
      data: {
        ...(body.nombre !== undefined && { nombre: body.nombre }),
        ...(body.telefono !== undefined && { telefono: body.telefono }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.rfc !== undefined && { rfc: body.rfc }),
        ...(body.notas !== undefined && { notas: body.notas }),
      },
    });

    return NextResponse.json(proveedor);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, proveedorId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.proveedor.update({
      where: { id: proveedorId },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
