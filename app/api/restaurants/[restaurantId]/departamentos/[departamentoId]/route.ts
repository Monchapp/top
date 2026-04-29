import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; departamentoId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, departamentoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { nombre, tipo } = body;

    const departamento = await prisma.departamento.update({
      where: { id: departamentoId },
      data: { ...(nombre && { nombre }), ...(tipo && { tipo }) },
    });

    return NextResponse.json(departamento);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, departamentoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.departamento.update({
      where: { id: departamentoId },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
