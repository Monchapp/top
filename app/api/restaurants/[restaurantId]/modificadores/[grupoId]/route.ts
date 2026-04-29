import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; grupoId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, grupoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { nombre, descripcion, minSelects, maxSelects, sortOrder, isActive } = body;

    const grupo = await prisma.modificadorGrupo.update({
      where: { id: grupoId },
      data: {
        ...(nombre !== undefined && { nombre: nombre.trim() }),
        ...(descripcion !== undefined && { descripcion: descripcion?.trim() || null }),
        ...(minSelects !== undefined && { minSelects }),
        ...(maxSelects !== undefined && { maxSelects }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        opciones: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        itemGrupos: { include: { menuItem: { select: { id: true, name: true } } } },
      },
    });

    return NextResponse.json(grupo);
  } catch {
    return NextResponse.json({ error: "Error al actualizar grupo" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, grupoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.modificadorGrupo.delete({ where: { id: grupoId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar grupo" }, { status: 500 });
  }
}
