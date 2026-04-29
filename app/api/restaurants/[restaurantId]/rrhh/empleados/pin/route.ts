import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// No requireUser — this is called from the kiosk clock page by employees themselves
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { restaurantId } = await params;
    const { pin } = await req.json();

    if (!pin || pin.length < 4) {
      return NextResponse.json({ error: "PIN inválido" }, { status: 400 });
    }

    const empleado = await prisma.empleado.findFirst({
      where: { restaurantId, pin, activo: true, deletedAt: null },
      include: {
        tarifas: {
          where: { vigenciaHasta: null },
          include: { rol: true },
          take: 1,
          orderBy: { vigenciaDesde: "desc" },
        },
      },
    });

    if (!empleado) {
      return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
    }

    const tarifa = empleado.tarifas[0] ?? null;

    return NextResponse.json({
      id: empleado.id,
      nombre: empleado.nombre,
      apellido: empleado.apellido,
      puesto: empleado.puesto,
      tarifaId: tarifa?.id ?? null,
      rolId: tarifa?.rolId ?? null,
      rolNombre: tarifa?.rol?.nombre ?? null,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
