import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// GET /rrhh/tiempo/estado?empleadoId=xxx
// Retorna el estado actual del turno del empleado (hoy)
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(req.url);
    const empleadoId = searchParams.get("empleadoId");

    if (!empleadoId) {
      return NextResponse.json({ error: "empleadoId requerido" }, { status: 400 });
    }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const registros = await prisma.registroTiempo.findMany({
      where: {
        restaurantId,
        empleadoId,
        deletedAt: null,
        timestamp: { gte: hoy },
      },
      orderBy: { timestamp: "asc" },
      include: {
        departamento: { select: { id: true, nombre: true } },
        rol: { select: { id: true, nombre: true } },
      },
    });

    if (registros.length === 0) {
      return NextResponse.json({
        estado: "SIN_TURNO",
        ultimoRegistro: null,
        horasHoy: 0,
      });
    }

    const ultimo = registros[registros.length - 1];
    const estadoMap: Record<string, string> = {
      ENTRADA: "TRABAJANDO",
      SALIDA: "FUERA",
      INICIO_DESCANSO: "EN_DESCANSO",
      FIN_DESCANSO: "TRABAJANDO",
    };

    // Calcular horas acumuladas hoy
    let msTrabajados = 0;
    let entradaActual: Date | null = null;

    for (const reg of registros) {
      if (reg.tipo === "ENTRADA") {
        entradaActual = reg.timestamp;
      } else if (reg.tipo === "SALIDA" && entradaActual) {
        msTrabajados += reg.timestamp.getTime() - entradaActual.getTime();
        entradaActual = null;
      }
    }

    // Si está actualmente trabajando, sumar desde la entrada hasta ahora
    if (entradaActual && estadoMap[ultimo.tipo] === "TRABAJANDO") {
      msTrabajados += Date.now() - entradaActual.getTime();
    }

    return NextResponse.json({
      estado: estadoMap[ultimo.tipo] ?? "DESCONOCIDO",
      ultimoRegistro: ultimo,
      horasHoy: parseFloat((msTrabajados / 3_600_000).toFixed(2)),
      registros,
    });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
