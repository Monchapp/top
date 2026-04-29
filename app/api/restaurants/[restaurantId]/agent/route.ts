import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const config = await prisma.agentConfig.findUnique({
      where: { restaurantId },
    });

    return NextResponse.json(config);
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

    const config = await prisma.agentConfig.upsert({
      where: { restaurantId },
      create: {
        restaurantId,
        agentName: body.agentName || "Asistente",
        tone: body.tone || "FRIENDLY",
        deliveryMode: body.deliveryMode || "BOTH",
        coverageZone: body.coverageZone || null,
        pickupAddress: body.pickupAddress || null,
        businessHours: body.businessHours || null,
        sinpePhone: body.sinpePhone || null,
        sinpeOwnerName: body.sinpeOwnerName || null,
        aiModel: body.aiModel || "gpt-4.1-mini",
        customRules: body.customRules || null,
        welcomeMessage: body.welcomeMessage || null,
      },
      update: {
        agentName: body.agentName,
        tone: body.tone,
        deliveryMode: body.deliveryMode,
        coverageZone: body.coverageZone,
        pickupAddress: body.pickupAddress,
        businessHours: body.businessHours,
        sinpePhone: body.sinpePhone,
        sinpeOwnerName: body.sinpeOwnerName,
        aiModel: body.aiModel,
        customRules: body.customRules,
        welcomeMessage: body.welcomeMessage,
      },
    });

    return NextResponse.json(config);
  } catch {
    return NextResponse.json({ error: "Error al guardar" }, { status: 500 });
  }
}
