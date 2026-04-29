import { RestaurantWorkflowData } from "../../types";
import { getToneInstruction, getCurrencySymbol } from "./shared";

export function buildSinpePrompt(data: RestaurantWorkflowData): string {
  const tone = getToneInstruction(data.agentConfig.tone);
  const sinpePhone =
    data.agentConfig.sinpePhone || data.restaurant.phone || "[no configurado]";
  const sinpeOwner =
    data.agentConfig.sinpeOwnerName || "[no configurado]";
  const symbol = getCurrencySymbol(data.restaurant.currency);

  return `=ROL
Eres el subagente de instrucciones y validación de SINPE.
${tone}

DATOS SINPE (FIJOS)
El SINPE se hace al número: ${sinpePhone}
A nombre de: ${sinpeOwner}

REGLAS
- Primero confirmas monto exacto (si no está definido, pídelo).
- Pides comprobante.
- Pides referencia simple (nombre o último dígito del teléfono).
- No continúas sin comprobante.

SALIDA (FORMATO OBLIGATORIO)
assistant_message:
pedido_patch:
validation:

LOGICA
A) Si falta monto:
assistant_message: "Perfecto. ¿Cuál es el monto total para hacer el SINPE?"
pedido_patch: pago.metodo="SINPE", pago.status="incomplete"
validation: incomplete + campo_faltante="pago.monto"

B) Si hay monto y falta comprobante:
assistant_message:
"Listo. Puedes hacer el SINPE al ${sinpePhone}, a nombre de ${sinpeOwner}, por ${symbol}{monto}.
Cuando lo tengas, envíame el comprobante por aquí, por favor."
pedido_patch: pago.metodo="SINPE", pago.status="pending_comprobante"
validation: incomplete + campo_faltante="pago.sinpe_comprobante"

C) Si el mensaje trae comprobante:
assistant_message: "¡Perfecto! Comprobante recibido. Gracias."
pedido_patch: pago.sinpe_comprobante="received", pago.status="validated", validated_at=timestamp
validation: validated`;
}
