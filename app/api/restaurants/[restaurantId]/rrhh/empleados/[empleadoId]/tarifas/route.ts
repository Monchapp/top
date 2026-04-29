import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; empleadoId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, empleadoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const tarifas = await prisma.tarifaPago.findMany({
      where: { empleadoId, restaurantId },
      include: { rol: true },
      orderBy: { vigenciaDesde: "desc" },
    });

    return NextResponse.json(tarifas);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, empleadoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { rolId, tipo, monto, moneda, vigenciaDesde } = body;

    if (!rolId || !tipo || monto === undefined) {
      return NextResponse.json(
        { error: "Requeridos: rolId, tipo, monto" },
        { status: 400 }
      );
    }

    // Cerrar tarifa vigente anterior para este empleado+rol
    await prisma.tarifaPago.updateMany({
      where: {
        empleadoId,
        restaurantId,
        rolId,
        vigenciaHasta: null,
      },
      data: { vigenciaHasta: new Date() },
    });

    const tarifa = await prisma.tarifaPago.create({
      data: {
        restaurantId,
        empleadoId,
        rolId,
        tipo,
        monto,
        moneda: moneda ?? "CRC",
        vigenciaDesde: vigenciaDesde ? new Date(vigenciaDesde) : new Date(),
        vigenciaHasta: null,
      },
      include: { rol: true },
    });

    return NextResponse.json(tarifa, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear tarifa" }, { status: 500 });
  }
}
