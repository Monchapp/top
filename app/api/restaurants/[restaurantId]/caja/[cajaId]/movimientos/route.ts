import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; cajaId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, cajaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const sesion = await prisma.sesionCaja.findFirst({
      where: { id: cajaId, restaurantId, estado: "ABIERTA" },
    });

    if (!sesion) {
      return NextResponse.json({ error: "Caja no encontrada o ya cerrada" }, { status: 404 });
    }

    const body = await request.json();
    const { tipo, monto, descripcion } = body;

    if (!tipo || !monto || monto <= 0) {
      return NextResponse.json({ error: "Tipo y monto son requeridos" }, { status: 400 });
    }

    if (tipo !== "ENTRADA" && tipo !== "SALIDA") {
      return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
    }

    const movimiento = await prisma.movimientoCaja.create({
      data: {
        sesionCajaId: cajaId,
        tipo,
        monto,
        descripcion: descripcion || null,
      },
    });

    return NextResponse.json(movimiento, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al registrar movimiento" }, { status: 500 });
  }
}
