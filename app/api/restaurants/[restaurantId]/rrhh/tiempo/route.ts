import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// GET — Consultar registros de tiempo (con filtros)
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(req.url);
    const empleadoId = searchParams.get("empleadoId");
    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");
    const page = parseInt(searchParams.get("page") ?? "1");
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "100"), 500);
    const skip = (page - 1) * limit;

    const registros = await prisma.registroTiempo.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        ...(empleadoId && { empleadoId }),
        ...(desde && { timestamp: { gte: new Date(desde) } }),
        ...(hasta && {
          timestamp: {
            ...(desde ? { gte: new Date(desde) } : {}),
            lte: new Date(hasta + "T23:59:59"),
          },
        }),
      },
      orderBy: { timestamp: "asc" },
      skip,
      take: limit,
      include: {
        empleado: { select: { id: true, nombre: true, apellido: true } },
        departamento: { select: { id: true, nombre: true } },
        rol: { select: { id: true, nombre: true } },
      },
    });

    return NextResponse.json(registros);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

// POST — Registrar un evento de tiempo (ENTRADA, SALIDA, INICIO_DESCANSO, FIN_DESCANSO)
// Este endpoint también recibe los eventos pusheados desde el sync local-first
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const {
      id,
      empleadoId,
      departamentoId,
      rolId,
      tarifaPagoId,
      tipo,
      timestamp,
      timestampLocal,
      deviceId,
      observaciones,
    } = body;

    if (!empleadoId || !departamentoId || !rolId || !tarifaPagoId || !tipo || !timestamp) {
      return NextResponse.json(
        { error: "Campos requeridos: empleadoId, departamentoId, rolId, tarifaPagoId, tipo, timestamp" },
        { status: 400 }
      );
    }

    const tiposValidos = ["ENTRADA", "SALIDA", "INICIO_DESCANSO", "FIN_DESCANSO"];
    if (!tiposValidos.includes(tipo)) {
      return NextResponse.json({ error: "Tipo de registro inválido" }, { status: 400 });
    }

    const registro = await prisma.registroTiempo.upsert({
      where: { id: id ?? "00000000-0000-0000-0000-000000000000" },
      update: {},
      create: {
        id: id,
        restaurantId,
        empleadoId,
        departamentoId,
        rolId,
        tarifaPagoId,
        tipo,
        timestamp: new Date(typeof timestamp === "number" ? timestamp : parseInt(timestamp)),
        timestampLocal: timestampLocal ?? new Date(timestamp).toISOString(),
        deviceId: deviceId ?? null,
        observaciones: observaciones ?? null,
      },
    });

    return NextResponse.json(registro, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al registrar tiempo" }, { status: 500 });
  }
}
