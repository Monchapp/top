import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; empleadoId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, empleadoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const empleado = await prisma.empleado.findFirst({
      where: { id: empleadoId, restaurantId, deletedAt: null },
      include: {
        tarifas: {
          include: { rol: true },
          orderBy: { vigenciaDesde: "desc" },
        },
      },
    });

    if (!empleado) {
      return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
    }

    return NextResponse.json(empleado);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, empleadoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { nombre, apellido, documento, email, telefono, activo, notas, pin, puesto } = body;

    const empleado = await prisma.empleado.updateMany({
      where: { id: empleadoId, restaurantId },
      data: {
        ...(nombre !== undefined && { nombre }),
        ...(apellido !== undefined && { apellido }),
        ...(documento !== undefined && { documento }),
        ...(email !== undefined && { email }),
        ...(telefono !== undefined && { telefono }),
        ...(activo !== undefined && { activo }),
        ...(notas !== undefined && { notas }),
        ...(pin !== undefined && { pin: pin || null }),
        ...(puesto !== undefined && { puesto: puesto || null }),
      },
    });

    if (empleado.count === 0) {
      return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
    }

    const updated = await prisma.empleado.findUnique({ where: { id: empleadoId } });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Error al actualizar empleado" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, empleadoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    await prisma.empleado.updateMany({
      where: { id: empleadoId, restaurantId },
      data: { deletedAt: new Date(), activo: false },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar empleado" }, { status: 500 });
  }
}
