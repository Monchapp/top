import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = {
  params: Promise<{ restaurantId: string; categoryId: string; itemId: string }>;
};

// PUT — sync extras for a specific item (replace all)
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, itemId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { extraIds } = body as { extraIds: string[] };

    if (!Array.isArray(extraIds)) {
      return NextResponse.json({ error: "extraIds debe ser un array" }, { status: 400 });
    }

    // Delete all existing associations for this item
    await prisma.menuItemExtra.deleteMany({
      where: { menuItemId: itemId },
    });

    // Create new associations
    if (extraIds.length > 0) {
      await prisma.menuItemExtra.createMany({
        data: extraIds.map((extraId) => ({
          menuItemId: itemId,
          menuExtraId: extraId,
        })),
      });
    }

    // Return updated associations
    const updated = await prisma.menuItemExtra.findMany({
      where: { menuItemId: itemId },
      select: { menuExtraId: true },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Error al sincronizar extras" }, { status: 500 });
  }
}
