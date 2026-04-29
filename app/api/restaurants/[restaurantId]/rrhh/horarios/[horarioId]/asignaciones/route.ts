import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; horarioId: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, horarioId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { empleadoId, desde, hasta } = await req.json();
    if (!empleadoId || !desde) return NextResponse.json({ error: "empleadoId y desde requeridos" }, { status: 400 });

    const asignacion = await prisma.horarioEmpleado.upsert({
      where: { horarioId_empleadoId: { horarioId, empleadoId } },
      update: { desde: new Date(desde), hasta: hasta ? new Date(hasta) : null },
      create: { horarioId, empleadoId, desde: new Date(desde), hasta: hasta ? new Date(hasta) : null },
    });

    return NextResponse.json(asignacion, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, horarioId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { empleadoId } = await req.json();

    await prisma.horarioEmpleado.deleteMany({ where: { horarioId, empleadoId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
