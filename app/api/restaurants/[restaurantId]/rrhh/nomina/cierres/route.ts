import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { calcularNomina } from "@/lib/rrhh/payrollCalculator";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const cierres = await prisma.cierreNomina.findMany({
      where: { restaurantId },
      orderBy: { desde: "desc" },
      include: {
        lineas: {
          include: {
            empleado:    { select: { id: true, nombre: true, apellido: true } },
            departamento: { select: { id: true, nombre: true } },
          },
        },
      },
    });

    return NextResponse.json(cierres);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

// POST — Ejecutar el Cierre de Nómina
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await req.json();
    const { desde, hasta, notas } = body;

    if (!desde || !hasta) {
      return NextResponse.json(
        { error: "Requeridos: desde, hasta" },
        { status: 400 }
      );
    }

    const fechaDesde = new Date(desde);
    const fechaHasta = new Date(hasta + "T23:59:59");

    // Verificar que no exista ya un cierre para ese período
    const existente = await prisma.cierreNomina.findFirst({
      where: {
        restaurantId,
        desde: { lte: fechaHasta },
        hasta: { gte: fechaDesde },
      },
    });

    if (existente) {
      return NextResponse.json(
        { error: `Ya existe un cierre de nómina que solapa este período (ID: ${existente.id})` },
        { status: 409 }
      );
    }

    // Calcular nómina
    const { lineas, totalNomina } = await calcularNomina(
      restaurantId,
      fechaDesde,
      fechaHasta
    );

    if (lineas.length === 0) {
      return NextResponse.json(
        { error: "No hay registros de tiempo en el período indicado" },
        { status: 400 }
      );
    }

    // Crear el registro de cierre con detalle por empleado×departamento
    const cierre = await prisma.cierreNomina.create({
      data: {
        restaurantId,
        desde:      fechaDesde,
        hasta:      fechaHasta,
        estado:     "BORRADOR",
        totalBruto: totalNomina,
        notas:      notas ?? null,
        lineas: {
          createMany: {
            data: lineas.map((l) => ({
              empleadoId:     l.empleadoId,
              departamentoId: l.departamentoId,
              horasBrutas:    l.horasBrutas,
              horasDescanso:  l.horasDescanso,
              horasNetas:     l.horasNetas,
              tarifaAplicada: l.tarifaAplicada,
              tipoTarifa:     l.tipoTarifa,
              totalBruto:     l.totalBruto,
            })),
          },
        },
      },
      include: {
        lineas: {
          include: {
            empleado:    { select: { id: true, nombre: true, apellido: true } },
            departamento: { select: { id: true, nombre: true } },
          },
        },
      },
    });

    return NextResponse.json({ cierre }, { status: 201 });
  } catch (e) {
    console.error("[NOMINA_CIERRE]", e);
    return NextResponse.json({ error: "Error al ejecutar cierre de nómina" }, { status: 500 });
  }
}
