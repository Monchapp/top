import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const payments = await prisma.paymentMethod.findMany({
      where: { restaurantId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(payments);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { methods } = body as { methods: { type: string; isActive: boolean; label?: string; instructions?: string }[] };

    // Upsert each payment method
    const results = await Promise.all(
      methods.map((m) =>
        prisma.paymentMethod.upsert({
          where: { restaurantId_type: { restaurantId, type: m.type as "SINPE" | "CASH" | "CARD" | "TRANSFER" } },
          create: {
            restaurantId,
            type: m.type as "SINPE" | "CASH" | "CARD" | "TRANSFER",
            isActive: m.isActive,
            label: m.label || null,
            instructions: m.instructions || null,
          },
          update: {
            isActive: m.isActive,
            label: m.label || null,
            instructions: m.instructions || null,
          },
        })
      )
    );

    return NextResponse.json(results);
  } catch {
    return NextResponse.json({ error: "Error al guardar" }, { status: 500 });
  }
}
