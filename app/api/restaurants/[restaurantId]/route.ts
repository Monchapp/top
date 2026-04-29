import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    const restaurant = await requireRestaurantAccess(user.id, restaurantId);
    return NextResponse.json(restaurant);
  } catch {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { name, phone, address, currency, welcomeMessage, menuLink, codigoDescuento } = body;

    const restaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        ...(name              !== undefined && { name }),
        ...(phone             !== undefined && { phone }),
        ...(address           !== undefined && { address }),
        ...(currency          !== undefined && { currency }),
        ...(welcomeMessage    !== undefined && { welcomeMessage }),
        ...(menuLink          !== undefined && { menuLink }),
        ...(codigoDescuento   !== undefined && { codigoDescuento }),
      },
    });

    return NextResponse.json(restaurant);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}
