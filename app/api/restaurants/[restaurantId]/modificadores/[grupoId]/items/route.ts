import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; grupoId: string }> };

// PUT: sincroniza los ítems asignados a un grupo (reemplaza todo)
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, grupoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    // Acepta {itemIds: string[]} (legacy) o {items: {itemId, sortOrder}[]}
    const itemsWithOrder: { itemId: string; sortOrder: number }[] = body.items
      ? body.items
      : (body.itemIds as string[]).map((itemId: string, idx: number) => ({ itemId, sortOrder: idx }));

    if (!Array.isArray(itemsWithOrder)) {
      return NextResponse.json({ error: "items debe ser un array" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.menuItemModificadorGrupo.deleteMany({ where: { grupoId } }),
      ...itemsWithOrder.map(({ itemId, sortOrder }) =>
        prisma.menuItemModificadorGrupo.create({
          data: { menuItemId: itemId, grupoId, sortOrder },
        })
      ),
    ]);

    const updated = await prisma.menuItemModificadorGrupo.findMany({
      where: { grupoId },
      include: { menuItem: { select: { id: true, name: true } } },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Error al sincronizar ítems" }, { status: 500 });
  }
}
