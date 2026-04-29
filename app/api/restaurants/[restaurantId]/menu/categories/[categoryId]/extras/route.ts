import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; categoryId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, categoryId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { name, price } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const maxSort = await prisma.menuExtra.findFirst({
      where: { categoryId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const extra = await prisma.menuExtra.create({
      data: {
        categoryId,
        name: name.trim(),
        price: price ?? 0,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      },
    });

    return NextResponse.json(extra, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear extra" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { id, ...data } = body;

    const extra = await prisma.menuExtra.update({
      where: { id },
      data,
    });

    return NextResponse.json(extra);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const extraId = searchParams.get("id");
    if (!extraId) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    await prisma.menuExtra.delete({ where: { id: extraId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
