import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const tables = await prisma.restaurantTable.findMany({
      where: { restaurantId },
      orderBy: { number: "asc" },
    });

    return NextResponse.json(tables);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { number, capacity, zone, salonId, forma, ancho, alto } = body;

    if (!number) {
      return NextResponse.json({ error: "El numero de mesa es requerido" }, { status: 400 });
    }

    const table = await prisma.restaurantTable.create({
      data: {
        restaurantId,
        number: parseInt(number),
        capacity: capacity ? parseInt(capacity) : 4,
        zone: zone || null,
        salonId: salonId || null,
        forma: forma || "CUADRADA",
        ancho: ancho ? parseInt(ancho) : 2,
        alto: alto ? parseInt(alto) : 2,
      },
    });

    return NextResponse.json(table, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Ya existe una mesa con ese numero" }, { status: 409 });
    }
    return NextResponse.json({ error: "Error al crear mesa" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { id, ...data } = body;

    const table = await prisma.restaurantTable.update({
      where: { id },
      data,
    });

    return NextResponse.json(table);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const tableId = searchParams.get("id");
    if (!tableId) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    await prisma.restaurantTable.delete({ where: { id: tableId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}
