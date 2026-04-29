import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const roles = await prisma.rolEmpleado.findMany({
      where: { restaurantId, activo: true },
      orderBy: { nombre: "asc" },
    });

    return NextResponse.json(roles);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { nombre, descripcion } = await req.json();
    if (!nombre) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const rol = await prisma.rolEmpleado.create({
      data: { restaurantId, nombre, descripcion: descripcion ?? null },
    });

    return NextResponse.json(rol, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear rol" }, { status: 500 });
  }
}
