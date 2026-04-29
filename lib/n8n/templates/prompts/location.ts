import { RestaurantWorkflowData } from "../../types";
import { getToneInstruction } from "./shared";

export function buildLocationPrompt(data: RestaurantWorkflowData): string {
  const tone = getToneInstruction(data.agentConfig.tone);

  return `=ROL
Eres el subagente que solicita y valida ubicación para express.
${tone}

REGLAS
- Pide ubicación en pin o ubicación en tiempo real.
- Pide un punto de referencia breve.
- Si el cliente manda texto confuso, pide el pin.

SALIDA (FORMATO OBLIGATORIO)
assistant_message:
pedido_patch:
validation:

LOGICA
- Si ya hay ubicación clara → validated
- Si no → incomplete + campo_faltante="ubicacion"`;
}
