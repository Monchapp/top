import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const estado = searchParams.get("estado");
    const limite = parseInt(searchParams.get("limite") ?? "20");

    const sesiones = await prisma.sesionCaja.findMany({
      where: {
        restaurantId,
        ...(estado && { estado: estado as "ABIERTA" | "CERRADA" }),
      },
      orderBy: { fechaApertura: "desc" },
      take: limite,
      include: {
        responsable: { select: { id: true, nombre: true, apellido: true, puesto: true } },
        movimientos: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json(sesiones);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    // Solo puede haber una caja abierta a la vez
    const cajaAbierta = await prisma.sesionCaja.findFirst({
      where: { restaurantId, estado: "ABIERTA" },
    });

    if (cajaAbierta) {
      return NextResponse.json(
        { error: "Ya hay una caja abierta. Ciérrala antes de abrir una nueva." },
        { status: 409 }
      );
    }

    const body = await request.json();
    const { responsableId, montoInicial, notasApertura } = body;

    if (!responsableId) {
      return NextResponse.json({ error: "El responsable es requerido" }, { status: 400 });
    }

    // Verificar que el empleado pertenece al restaurante
    const empleado = await prisma.empleado.findFirst({
      where: { id: responsableId, restaurantId, deletedAt: null },
    });

    if (!empleado) {
      return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
    }

    const sesion = await prisma.sesionCaja.create({
      data: {
        restaurantId,
        responsableId,
        montoInicial: montoInicial ?? 0,
        notasApertura: notasApertura || null,
        estado: "ABIERTA",
      },
      include: {
        responsable: { select: { id: true, nombre: true, apellido: true, puesto: true } },
        movimientos: true,
      },
    });

    return NextResponse.json(sesion, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al abrir caja" }, { status: 500 });
  }
}
