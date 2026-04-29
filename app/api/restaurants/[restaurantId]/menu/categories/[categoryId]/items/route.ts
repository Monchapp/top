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
    const { name, description, price } = body;

    if (!name?.trim() || price === undefined) {
      return NextResponse.json({ error: "Nombre y precio son requeridos" }, { status: 400 });
    }

    const maxSort = await prisma.menuItem.findFirst({
      where: { categoryId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const item = await prisma.menuItem.create({
      data: {
        categoryId,
        name: name.trim(),
        description: description || null,
        price,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear item" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { id, ...data } = body;

    const item = await prisma.menuItem.update({
      where: { id },
      data,
      include: { fichaTecnica: { select: { id: true } } },
    });

    // Si cambió la categoría, sincronizar FichaTecnica.categoria con el nombre de la nueva categoría
    if (data.categoryId && item.fichaTecnica) {
      const newCategory = await prisma.menuCategory.findUnique({
        where: { id: data.categoryId },
        select: { name: true },
      });
      if (newCategory) {
        await prisma.fichaTecnica.update({
          where: { id: item.fichaTecnica.id },
          data: { categoria: newCategory.name },
        });
      }
    }

    return NextResponse.json(item);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

// PUT — reordena los ítems de la categoría
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, categoryId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { orderedIds }: { orderedIds: string[] } = await request.json();

    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.menuItem.update({
          where: { id, categoryId },
          data: { sortOrder: index },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al reordenar" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("id");
    if (!itemId) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    await prisma.menuItem.delete({ where: { id: itemId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
