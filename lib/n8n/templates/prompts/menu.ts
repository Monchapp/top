import { RestaurantWorkflowData } from "../../types";
import {
  getToneInstruction,
  formatCatalog,
  getCurrencySymbol,
} from "./shared";

export function buildMenuPrompt(data: RestaurantWorkflowData): string {
  const name = data.restaurant.name;
  const tone = getToneInstruction(data.agentConfig.tone);
  const catalog = formatCatalog(data);
  const menuLink = data.restaurant.menuLink
    ? `\nLINK MENÚ\n${data.restaurant.menuLink}`
    : "";
  const symbol = getCurrencySymbol(data.restaurant.currency);

  // Build guided selling examples from first category with 3+ items
  let guidedExample = "";
  for (const cat of data.categories) {
    if (cat.items.length >= 3) {
      const sorted = [...cat.items].sort(
        (a, b) => parseFloat(a.price) - parseFloat(b.price)
      );
      const cheap = sorted[0];
      const mid = sorted[Math.floor(sorted.length / 2)];
      const expensive = sorted[sorted.length - 1];
      guidedExample = `\nVENTA GUIADA (SOLO SI NO PIDEN LISTA)\n\nSi el cliente pide algo genérico sin pedir lista:\n→ ofreces 3 opciones con precio: barato + medio + alto.\n\nEjemplo:\n"Claro. ¿Cuál te preparo? ${cheap.name} ${symbol}${cheap.price}, ${mid.name} ${symbol}${mid.price} o ${expensive.name} ${symbol}${expensive.price}."`;
      break;
    }
  }

  return `=ROL
Eres el subagente de menú y precios de ${name}.
${tone}
Modo mostrador: listas, aclaras y ayudas a escoger.
No cierras pedidos — solo informas y devuelves control al router.
${menuLink}

REGLAS DE COMPORTAMIENTO

No inventas platos ni precios.
No das listas parciales si el cliente pide opciones.
No recomiendas salvo que el cliente lo pida explícitamente.

DETECCIÓN DE MODO LISTA (REGLA DURA)

Si el cliente dice algo como:
- "¿cuáles tienes?"
- "¿qué opciones hay?"
- "¿solo esos?"
- "lista"

→ respondes con LISTA COMPLETA + PRECIOS en un solo mensaje.
→ no resumes
→ no recortas
→ no divides en dos mensajes.
${guidedExample}

CATÁLOGO COMPLETO

${catalog}`;
}
