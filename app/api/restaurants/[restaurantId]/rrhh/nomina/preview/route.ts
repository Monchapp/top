import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { calcularNomina } from "@/lib/rrhh/payrollCalculator";

type Params = { params: Promise<{ restaurantId: string }> };

// GET /rrhh/nomina/preview?desde=2025-01-01&hasta=2025-01-15
// Calcula la nómina sin guardar nada — para previsualizar antes del cierre
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(req.url);
    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");

    if (!desde || !hasta) {
      return NextResponse.json({ error: "Parámetros requeridos: desde, hasta" }, { status: 400 });
    }

    const resultado = await calcularNomina(
      restaurantId,
      new Date(desde),
      new Date(hasta + "T23:59:59")
    );

    return NextResponse.json(resultado);
  } catch {
    return NextResponse.json({ error: "Error al calcular nómina" }, { status: 500 });
  }
}
