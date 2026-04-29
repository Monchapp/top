import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; grupoId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, grupoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { nombre, precio } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const maxSort = await prisma.modificadorOpcion.findFirst({
      where: { grupoId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const opcion = await prisma.modificadorOpcion.create({
      data: {
        grupoId,
        nombre: nombre.trim(),
        precio: precio ?? 0,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      },
    });

    return NextResponse.json(opcion, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear opción" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { id, nombre, precio, isActive } = body;

    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    const opcion = await prisma.modificadorOpcion.update({
      where: { id },
      data: {
        ...(nombre !== undefined && { nombre: nombre.trim() }),
        ...(precio !== undefined && { precio }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    return NextResponse.json(opcion);
  } catch {
    return NextResponse.json({ error: "Error al actualizar opción" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const opcionId = searchParams.get("id");
    if (!opcionId) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    await prisma.modificadorOpcion.delete({ where: { id: opcionId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar opción" }, { status: 500 });
  }
}
