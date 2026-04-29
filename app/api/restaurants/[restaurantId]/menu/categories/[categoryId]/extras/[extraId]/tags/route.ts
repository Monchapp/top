import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; categoryId: string; extraId: string }> };

// PUT — reemplaza TODAS las etiquetas del extra
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, extraId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { tagIds }: { tagIds: string[] } = await request.json();

    await prisma.$transaction([
      prisma.menuExtraTagAssignment.deleteMany({ where: { menuExtraId: extraId } }),
      ...(tagIds.length > 0
        ? [prisma.menuExtraTagAssignment.createMany({
            data: tagIds.map((tagId) => ({ menuExtraId: extraId, tagId })),
            skipDuplicates: true,
          })]
        : []),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al actualizar etiquetas del extra" }, { status: 500 });
  }
}
