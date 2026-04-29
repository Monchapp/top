import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; categoryId: string; itemId: string }> };

// PUT — reemplaza TODAS las etiquetas del item de una vez
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, itemId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { tagIds }: { tagIds: string[] } = await request.json();

    // Transacción: borrar asignaciones actuales y crear nuevas
    await prisma.$transaction([
      prisma.menuItemTagAssignment.deleteMany({ where: { menuItemId: itemId } }),
      ...(tagIds.length > 0
        ? [prisma.menuItemTagAssignment.createMany({
            data: tagIds.map((tagId) => ({ menuItemId: itemId, tagId })),
            skipDuplicates: true,
          })]
        : []),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al actualizar etiquetas" }, { status: 500 });
  }
}
