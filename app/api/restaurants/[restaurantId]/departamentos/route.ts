import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const departamentos = await prisma.departamento.findMany({
      where: { restaurantId, deletedAt: null },
      orderBy: { nombre: "asc" },
    });

    return NextResponse.json(departamentos);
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
    const { nombre, tipo } = body;

    if (!nombre) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const departamento = await prisma.departamento.create({
      data: { restaurantId, nombre, tipo: tipo || "CUSTOM" },
    });

    return NextResponse.json(departamento, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear departamento" }, { status: 500 });
  }
}
