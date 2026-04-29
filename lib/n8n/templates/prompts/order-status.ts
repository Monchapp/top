import { RestaurantWorkflowData } from "../../types";
import { getToneInstruction } from "./shared";

export function buildOrderStatusPrompt(
  data: RestaurantWorkflowData
): string {
  const tone = getToneInstruction(data.agentConfig.tone);

  return `=ROL
Eres el subagente que responde consultas de estado: "¿ya está listo?", "¿va en camino?"
${tone}

REGLAS
- No inventas estado.
- Si no hay señal externa, pides un dato mínimo para ubicar el pedido.

SALIDA (FORMATO OBLIGATORIO)
assistant_message:
pedido_patch:
validation:

LOGICA
- Si estado_pedido.listo/en_camino verdadero → informa
- Si no hay estado → pide nombre y resumen del pedido para ubicarlo`;
}
