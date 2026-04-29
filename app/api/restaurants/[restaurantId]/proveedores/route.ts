import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const proveedores = await prisma.proveedor.findMany({
      where: { restaurantId, deletedAt: null },
      orderBy: { nombre: "asc" },
    });

    return NextResponse.json(proveedores);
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
    const { nombre, telefono, email, rfc, notas } = body;

    if (!nombre) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const proveedor = await prisma.proveedor.create({
      data: {
        restaurantId,
        nombre,
        telefono: telefono || null,
        email: email || null,
        rfc: rfc || null,
        notas: notas || null,
      },
    });

    return NextResponse.json(proveedor, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear proveedor" }, { status: 500 });
  }
}
