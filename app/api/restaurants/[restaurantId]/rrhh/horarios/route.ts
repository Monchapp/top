import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const horarios = await prisma.horario.findMany({
      where: { restaurantId, activo: true },
      include: {
        asignaciones: {
          where: { hasta: null },
          include: { empleado: { select: { id: true, nombre: true, apellido: true } } },
        },
      },
      orderBy: { nombre: "asc" },
    });

    return NextResponse.json(horarios);
  } catch {
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { nombre, descripcion, color, dias, horaEntrada, horaSalida, toleranciaMin, horasOrdinarias } = body;

    if (!nombre) return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });

    const horario = await prisma.horario.create({
      data: {
        restaurantId,
        nombre,
        descripcion: descripcion ?? null,
        color: color ?? "#6366f1",
        dias: dias ?? [],
        horaEntrada: horaEntrada ?? "08:00",
        horaSalida: horaSalida ?? "17:00",
        toleranciaMin: toleranciaMin ?? 5,
        horasOrdinarias: horasOrdinarias ?? 8,
      },
      include: { asignaciones: true },
    });

    return NextResponse.json(horario, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error al crear horario" }, { status: 500 });
  }
}
