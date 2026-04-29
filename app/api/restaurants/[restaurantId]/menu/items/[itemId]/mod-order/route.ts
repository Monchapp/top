import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; itemId: string }> };

// PATCH: actualiza el sortOrder de los grupos de modificadores para un ítem específico
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, itemId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const grupoOrders: { grupoId: string; sortOrder: number }[] = body.grupoOrders;

    if (!Array.isArray(grupoOrders)) {
      return NextResponse.json({ error: "grupoOrders debe ser un array" }, { status: 400 });
    }

    await prisma.$transaction(
      grupoOrders.map(({ grupoId, sortOrder }) =>
        prisma.menuItemModificadorGrupo.updateMany({
          where: { menuItemId: itemId, grupoId },
          data: { sortOrder },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al actualizar orden" }, { status: 500 });
  }
}
