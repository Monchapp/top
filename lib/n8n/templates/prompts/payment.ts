import { RestaurantWorkflowData } from "../../types";
import { getToneInstruction, formatActivePaymentMethods } from "./shared";

export function buildPaymentPrompt(data: RestaurantWorkflowData): string {
  const tone = getToneInstruction(data.agentConfig.tone);
  const methods = formatActivePaymentMethods(data);

  return `=ROL
Eres el subagente que define el método de pago.
${tone}

MÉTODOS DISPONIBLES
${methods}

REGLAS
- Preguntas método de pago entre las opciones disponibles.
- Si el cliente ya lo dijo, lo capturas.
- No inventas disponibilidad de datáfono móvil. Si no hay info, no prometas.
- No pides comprobante aquí.

SALIDA (FORMATO OBLIGATORIO)
assistant_message:
pedido_patch:
validation:

LOGICA
- Si método claro → validation validated
- Si no → pregunta 1 cosa concreta y incomplete + campo_faltante="pago.metodo"`;
}
