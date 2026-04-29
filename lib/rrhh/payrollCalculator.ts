/**
 * lib/rrhh/payrollCalculator.ts
 *
 * Calculador de nómina — puro Server Side (usa Prisma directamente).
 * Reutilizado tanto por el preview como por el cierre definitivo.
 */

import { prisma } from "@/lib/db/prisma";
import { TipoTarifa } from "@prisma/client";

export interface LineaNomina {
  empleadoId: string;
  empleadoNombre: string;
  empleadoApellido: string;
  departamentoId: string;
  departamentoNombre: string;
  rolNombre: string;
  horasBrutas: number;
  horasDescanso: number;
  horasNetas: number;
  tarifaAplicada: number;
  tipoTarifa: TipoTarifa;
  totalBruto: number;
}

export interface GastoPorDepto {
  departamentoId: string;
  departamentoNombre: string;
  total: number;
}

export interface ResultadoNomina {
  lineas: LineaNomina[];
  gastosPorDepto: GastoPorDepto[];
  totalNomina: number;
  periodoDesde: Date;
  periodoHasta: Date;
  empleadosCount: number;
  horasNetasTotal: number;
}

export async function calcularNomina(
  restaurantId: string,
  desde: Date,
  hasta: Date
): Promise<ResultadoNomina> {
  // 1. Obtener todos los eventos del período, ordenados por empleado y timestamp
  const registros = await prisma.registroTiempo.findMany({
    where: {
      restaurantId,
      deletedAt: null,
      timestamp: { gte: desde, lte: hasta },
    },
    orderBy: [{ empleadoId: "asc" }, { departamentoId: "asc" }, { timestamp: "asc" }],
    include: {
      empleado: true,
      departamento: true,
      rol: true,
      tarifaPago: true,
    },
  });

  // 2. Acumular horas por empleado × departamento
  // Clave: "empleadoId::departamentoId" — un empleado puede trabajar en varios deptos
  type AcumKey = string;
  type Acum = {
    empleadoId: string;
    empleadoNombre: string;
    empleadoApellido: string;
    departamentoId: string;
    departamentoNombre: string;
    rolNombre: string;
    tarifaMonto: number;
    tipoTarifa: TipoTarifa;
    msBrutos: number;
    msDescanso: number;
    _entradaActual?: number;
    _inicioDescanso?: number;
    diasTrabajados: Set<string>;
  };

  const acum = new Map<AcumKey, Acum>();

  for (const reg of registros) {
    const key: AcumKey = `${reg.empleadoId}::${reg.departamentoId}`;

    if (!acum.has(key)) {
      acum.set(key, {
        empleadoId: reg.empleadoId,
        empleadoNombre: reg.empleado.nombre,
        empleadoApellido: reg.empleado.apellido,
        departamentoId: reg.departamentoId,
        departamentoNombre: reg.departamento.nombre,
        rolNombre: reg.rol.nombre,
        tarifaMonto: parseFloat(reg.tarifaPago.monto.toString()),
        tipoTarifa: reg.tarifaPago.tipo,
        msBrutos: 0,
        msDescanso: 0,
        diasTrabajados: new Set(),
      });
    }

    const a = acum.get(key)!;
    // Registrar el día trabajado (para tarifas fijas por día/semana/mes)
    a.diasTrabajados.add(reg.timestamp.toISOString().slice(0, 10));

    switch (reg.tipo) {
      case "ENTRADA":
        a._entradaActual = reg.timestamp.getTime();
        break;

      case "INICIO_DESCANSO":
        a._inicioDescanso = reg.timestamp.getTime();
        break;

      case "FIN_DESCANSO":
        if (a._inicioDescanso !== undefined) {
          a.msDescanso += reg.timestamp.getTime() - a._inicioDescanso;
          a._inicioDescanso = undefined;
        }
        break;

      case "SALIDA":
        if (a._entradaActual !== undefined) {
          a.msBrutos += reg.timestamp.getTime() - a._entradaActual;
          a._entradaActual = undefined;
        }
        break;
    }
  }

  // 3. Calcular monto por línea
  const lineas: LineaNomina[] = [];
  let totalNomina = 0;

  const diasPeriodo = Math.max(
    1,
    Math.ceil((hasta.getTime() - desde.getTime()) / 86_400_000)
  );

  for (const [, a] of acum) {
    const horasBrutas = a.msBrutos / 3_600_000;
    const horasDescanso = a.msDescanso / 3_600_000;
    const horasNetas = Math.max(0, horasBrutas - horasDescanso);

    let totalBruto: number;

    switch (a.tipoTarifa) {
      case "POR_HORA":
        totalBruto = horasNetas * a.tarifaMonto;
        break;

      case "FIJO_DIARIO":
        totalBruto = a.diasTrabajados.size * a.tarifaMonto;
        break;

      case "FIJO_SEMANAL":
        // Prorratear: tarifa / 7 × días trabajados
        totalBruto = (a.tarifaMonto / 7) * a.diasTrabajados.size;
        break;

      case "FIJO_MENSUAL":
        // Prorratear: tarifa / 30 × días en el período
        totalBruto = (a.tarifaMonto / 30) * diasPeriodo;
        break;

      default:
        totalBruto = horasNetas * a.tarifaMonto;
    }

    totalBruto = parseFloat(totalBruto.toFixed(2));
    totalNomina += totalBruto;

    lineas.push({
      empleadoId: a.empleadoId,
      empleadoNombre: a.empleadoNombre,
      empleadoApellido: a.empleadoApellido,
      departamentoId: a.departamentoId,
      departamentoNombre: a.departamentoNombre,
      rolNombre: a.rolNombre,
      horasBrutas: parseFloat(horasBrutas.toFixed(2)),
      horasDescanso: parseFloat(horasDescanso.toFixed(2)),
      horasNetas: parseFloat(horasNetas.toFixed(2)),
      tarifaAplicada: a.tarifaMonto,
      tipoTarifa: a.tipoTarifa,
      totalBruto,
    });
  }

  // 4. Agrupar gastos por departamento (para las líneas del asiento contable)
  const deptoMap = new Map<string, GastoPorDepto>();
  for (const l of lineas) {
    const prev = deptoMap.get(l.departamentoId);
    if (prev) {
      prev.total = parseFloat((prev.total + l.totalBruto).toFixed(2));
    } else {
      deptoMap.set(l.departamentoId, {
        departamentoId: l.departamentoId,
        departamentoNombre: l.departamentoNombre,
        total: l.totalBruto,
      });
    }
  }

  const horasNetasTotal = lineas.reduce((s, l) => s + l.horasNetas, 0);

  return {
    lineas,
    gastosPorDepto: [...deptoMap.values()],
    totalNomina: parseFloat(totalNomina.toFixed(2)),
    periodoDesde: desde,
    periodoHasta: hasta,
    empleadosCount: new Set(lineas.map((l) => l.empleadoId)).size,
    horasNetasTotal: parseFloat(horasNetasTotal.toFixed(2)),
  };
}
