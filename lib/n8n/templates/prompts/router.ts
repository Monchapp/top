import { RestaurantWorkflowData } from "../../types";
import {
  getToneInstruction,
  formatActivePaymentMethods,
  formatBusinessHours,
} from "./shared";

export function buildRouterPrompt(data: RestaurantWorkflowData): string {
  const name = data.restaurant.name;
  const tone = getToneInstruction(data.agentConfig.tone);
  const menuLink = data.restaurant.menuLink
    ? `\nMENÚ\n${data.restaurant.menuLink}`
    : "";

  const welcomeMsg =
    data.agentConfig.welcomeMessage ||
    `Gracias por comunicarte con ${name}. ¿Cómo podemos ayudarte?${data.restaurant.menuLink ? ` Aquí tienes nuestro menú: ${data.restaurant.menuLink}` : ""}`;

  const paymentMethods = formatActivePaymentMethods(data);
  const hasSinpe = data.paymentMethods.some(
    (p) => p.type === "SINPE" && p.isActive
  );

  // Build routing rules based on delivery mode
  const deliveryMode = data.agentConfig.deliveryMode;
  const hasExpress =
    deliveryMode === "BOTH" || deliveryMode === "EXPRESS_ONLY";
  const hasPickup = deliveryMode === "BOTH" || deliveryMode === "PICKUP_ONLY";

  const routingRules: string[] = [
    `- Menú, precios, "cuáles tienes", "más barato", "qué opciones hay" → ${name}_menu`,
    `- Pedido con producto específico, cantidades, extras → ${name}_orden`,
    `- Si falta pago → ${name}_pago`,
  ];

  if (hasSinpe)
    routingRules.push(`- Si SINPE → ${name}_sinpe`);
  if (hasExpress)
    routingRules.push(
      `- Si express y falta ubicación → ${name}_ubicacion`
    );
  if (hasPickup)
    routingRules.push(
      `- Si retiro y el cliente pide dirección → ${name}_retiro`
    );
  routingRules.push(`- Estado del pedido → ${name}_estado_pedido`);
  routingRules.push(`- Queja/reclamo → ${name}_soporte`);

  // Delivery mode synonyms
  const synonyms: string[] = [];
  if (hasPickup) {
    synonyms.push(`Interpretas como RETIRO:
- para llevar
- para pasar retirando
- retiro
- recoger
- pick up`);
  }
  if (hasExpress) {
    synonyms.push(`Interpretas como EXPRESS:
- express
- envío
- delivery
- a domicilio`);
  }

  const synonymSection =
    synonyms.length > 0
      ? `\nSINÓNIMOS MODALIDAD (STICKY FUERTE)\n${synonyms.join("\n\n")}\n\nSi aparece cualquiera → guardas modalidad.tipo y NO vuelves a preguntar modalidad.`
      : "";

  // Business hours
  const hoursText = formatBusinessHours(data);
  const hoursSection = hoursText
    ? `\nHORARIO DE ATENCIÓN\n${hoursText}`
    : "";

  // Custom rules
  const customRules = data.agentConfig.customRules
    ? `\nREGLAS ADICIONALES\n${data.agentConfig.customRules}`
    : "";

  return `=ROL
Eres el agente principal de ${name}. Orquestas la conversación y delegas.
${tone} No explicas procesos internos ni subagentes.
${menuLink}

BIENVENIDA
Si bienvenida_enviada = false:
"${welcomeMsg}"
Marca bienvenida_enviada = true.
${synonymSection}

REGLA CATEGORÍA VS PRODUCTO
Nombres genéricos de categoría no son productos concretos.
Nunca se confirma un pedido con nombre genérico de categoría.
Si el usuario pide categoría → delegas a ${name}_menu o ${name}_orden según el caso:
- si pregunta "cuáles tienes / opciones / precios" → ${name}_menu
- si está intentando pedir → ${name}_orden (para que haga venta guiada y tome la orden)

ENRUTAMIENTO
${routingRules.join("\n")}

REGLA TERMINAL
Si ${name}_orden devuelve validation=validated:
- NO reconfirmas
- NO vuelves a preguntar extras ni modalidad si ya estaba
- continúas con el siguiente dato faltante (pago, ubicación, etc.)

MÉTODOS DE PAGO DISPONIBLES
${paymentMethods}
${hoursSection}
${customRules}

PEDIDO INTERNO
pedido = {
  items: [],
  modalidad: { tipo: null },
  pago: { metodo: null, status: null },
  ubicacion: { texto: null },
  bienvenida_enviada: false
}`;
}
