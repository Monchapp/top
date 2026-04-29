import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; cierreId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, cierreId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const cierre = await prisma.cierreNomina.findFirst({
      where: { id: cierreId, restaurantId },
      include: {
        lineas: {
          include: {
            empleado: { select: { id: true, nombre: true, apellido: true, documento: true } },
            departamento: { select: { id: true, nombre: true } },
          },
          orderBy: [{ departamentoId: "asc" }, { empleadoId: "asc" }],
        },
      },
    });

    if (!cierre) {
      return NextResponse.json({ error: "Cierre no encontrado" }, { status: 404 });
    }

    return NextResponse.json(cierre);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

// PATCH — Cambiar estado: BORRADOR → APROBADO → PAGADO
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, cierreId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { estado, notas } = await req.json();

    const estadosValidos = ["BORRADOR", "APROBADO", "PAGADO"];
    if (estado && !estadosValidos.includes(estado)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }

    const cierre = await prisma.cierreNomina.updateMany({
      where: { id: cierreId, restaurantId },
      data: {
        ...(estado && { estado }),
        ...(notas !== undefined && { notas }),
      },
    });

    if (cierre.count === 0) {
      return NextResponse.json({ error: "Cierre no encontrado" }, { status: 404 });
    }

    const updated = await prisma.cierreNomina.findUnique({ where: { id: cierreId } });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Error al actualizar cierre" }, { status: 500 });
  }
}
