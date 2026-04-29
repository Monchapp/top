import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const empleados = await prisma.empleado.findMany({
      where: { restaurantId, deletedAt: null },
      orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
      include: {
        tarifas: {
          where: { vigenciaHasta: null },
          include: { rol: { select: { id: true, nombre: true } } },
          take: 1,
          orderBy: { vigenciaDesde: "desc" },
        },
      },
    });

    return NextResponse.json(empleados);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { nombre, apellido, documento, email, telefono, fechaIngreso, notas, pin, puesto } = body;

    if (!nombre || !apellido || !documento) {
      return NextResponse.json(
        { error: "Campos requeridos: nombre, apellido, documento" },
        { status: 400 }
      );
    }

    const empleado = await prisma.empleado.create({
      data: {
        restaurantId,
        nombre,
        apellido,
        documento,
        email: email ?? null,
        telefono: telefono ?? null,
        fechaIngreso: fechaIngreso ? new Date(fechaIngreso) : new Date(),
        notas: notas ?? null,
        pin: pin ?? null,
        puesto: puesto ?? null,
      },
    });

    return NextResponse.json(empleado, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear empleado" }, { status: 500 });
  }
}
