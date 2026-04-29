import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const config = await prisma.tiendaConfig.findUnique({
      where: { restaurantId },
    });

    // Return defaults if not configured yet
    return NextResponse.json(
      config ?? {
        enabled: false,
        colorPrimario: "#f97316",
        mensajeBienvenida: null,
        aceptaDelivery: true,
        aceptaTogo: true,
        lat: null,
        lng: null,
        radioDeliveryKm: 5,
        modoOscuro: false,
      }
    );
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { enabled, colorPrimario, mensajeBienvenida, aceptaDelivery, aceptaTogo, lat, lng, radioDeliveryKm, modoOscuro } = body;

    const config = await prisma.tiendaConfig.upsert({
      where: { restaurantId },
      create: {
        restaurantId,
        enabled: enabled ?? false,
        colorPrimario: colorPrimario ?? "#f97316",
        mensajeBienvenida: mensajeBienvenida ?? null,
        aceptaDelivery: aceptaDelivery ?? true,
        aceptaTogo: aceptaTogo ?? true,
        lat: lat ?? null,
        lng: lng ?? null,
        radioDeliveryKm: radioDeliveryKm ?? 5,
        modoOscuro: modoOscuro ?? false,
      },
      update: {
        ...(enabled !== undefined && { enabled }),
        ...(colorPrimario !== undefined && { colorPrimario }),
        ...(mensajeBienvenida !== undefined && { mensajeBienvenida }),
        ...(aceptaDelivery !== undefined && { aceptaDelivery }),
        ...(aceptaTogo !== undefined && { aceptaTogo }),
        ...(lat !== undefined && { lat }),
        ...(lng !== undefined && { lng }),
        ...(radioDeliveryKm !== undefined && { radioDeliveryKm }),
        ...(modoOscuro !== undefined && { modoOscuro }),
      },
    });

    return NextResponse.json(config);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
