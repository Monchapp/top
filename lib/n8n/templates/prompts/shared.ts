import { RestaurantWorkflowData } from "../../types";

export function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    CRC: "₡",
    USD: "$",
    MXN: "$",
    EUR: "€",
  };
  return symbols[currency] || currency;
}

export function getToneInstruction(tone: string): string {
  switch (tone) {
    case "CASUAL":
      return "Hablas en tuteo, claro y directo.";
    case "FORMAL":
      return "Hablas de usted, con tono profesional y respetuoso.";
    case "FRIENDLY":
    default:
      return "Hablas de forma amigable y cercana.";
  }
}

export function formatCatalog(data: RestaurantWorkflowData): string {
  const symbol = getCurrencySymbol(data.restaurant.currency);
  const sections: string[] = [];

  for (const category of data.categories) {
    const lines: string[] = [];
    lines.push(category.name.toUpperCase());

    for (const item of category.items) {
      const desc = item.description ? ` — ${item.description}` : "";
      lines.push(`${item.name} ${symbol}${item.price}${desc}`);
    }

    if (category.extras.length > 0) {
      lines.push("");
      lines.push(`EXTRAS ${category.name.toUpperCase()}`);
      for (const extra of category.extras) {
        lines.push(`${extra.name} ${symbol}${extra.price}`);
      }
    }

    sections.push(lines.join("\n"));
  }

  return sections.join("\n\n");
}

export function formatActivePaymentMethods(
  data: RestaurantWorkflowData
): string {
  const active = data.paymentMethods.filter((p) => p.isActive);
  if (active.length === 0) return "No hay métodos de pago configurados.";
  return active.map((p) => p.type).join(" / ");
}

export function formatBusinessHours(
  data: RestaurantWorkflowData
): string | null {
  const hours = data.agentConfig.businessHours;
  if (!hours) return null;

  const dayLabels: Record<string, string> = {
    mon: "Lunes",
    tue: "Martes",
    wed: "Miércoles",
    thu: "Jueves",
    fri: "Viernes",
    sat: "Sábado",
    sun: "Domingo",
  };

  const lines: string[] = [];
  for (const [key, label] of Object.entries(dayLabels)) {
    const day = hours[key];
    if (!day) continue;
    if (day.closed) {
      lines.push(`${label}: Cerrado`);
    } else {
      lines.push(`${label}: ${day.open} — ${day.close}`);
    }
  }

  return lines.join("\n");
}
