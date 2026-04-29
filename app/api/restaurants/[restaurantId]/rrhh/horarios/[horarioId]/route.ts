import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; horarioId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, horarioId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const horario = await prisma.horario.findFirst({
      where: { id: horarioId, restaurantId },
      include: {
        asignaciones: {
          include: { empleado: { select: { id: true, nombre: true, apellido: true, activo: true } } },
          orderBy: { desde: "desc" },
        },
      },
    });

    if (!horario) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json(horario);
  } catch {
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, horarioId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { nombre, descripcion, color, dias, horaEntrada, horaSalida, toleranciaMin, horasOrdinarias, activo } = body;

    const horario = await prisma.horario.update({
      where: { id: horarioId },
      data: {
        ...(nombre            !== undefined && { nombre }),
        ...(descripcion       !== undefined && { descripcion }),
        ...(color             !== undefined && { color }),
        ...(dias              !== undefined && { dias }),
        ...(horaEntrada       !== undefined && { horaEntrada }),
        ...(horaSalida        !== undefined && { horaSalida }),
        ...(toleranciaMin     !== undefined && { toleranciaMin: Number(toleranciaMin) }),
        ...(horasOrdinarias   !== undefined && { horasOrdinarias: Number(horasOrdinarias) }),
        ...(activo            !== undefined && { activo: Boolean(activo) }),
      },
      include: { asignaciones: { include: { empleado: { select: { id: true, nombre: true, apellido: true } } } } },
    });

    return NextResponse.json(horario);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, horarioId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.horario.update({ where: { id: horarioId }, data: { activo: false } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
