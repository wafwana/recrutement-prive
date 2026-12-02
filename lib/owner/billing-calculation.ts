export type BillingLineInput = {
  description: string;
  quantity: number;
  unitAmount: string | number;
  discountPercent?: number;
};

export type CalculatedBillingLine = {
  description: string;
  quantity: number;
  unitAmount: number;
  discountPercent: number;
  totalHt: number;
};

export type BillingTotals = {
  lines: CalculatedBillingLine[];
  amountHt: number;
  amountTva: number;
  amountTtc: number;
};

export function calculatePercentageAmount(total: number, percentage: number): number {
  if (!Number.isFinite(total) || total < 0 || !Number.isInteger(percentage) || percentage < 0 || percentage > 100) {
    throw new Error("Le montant ou le pourcentage d’acompte est invalide.");
  }
  const totalCents = Math.round(total * 100);
  if (!Number.isSafeInteger(totalCents)) throw new Error("Le montant dépasse la limite autorisée.");
  const portionCents = Number((BigInt(totalCents) * BigInt(percentage) + BigInt(50)) / BigInt(100));
  if (!Number.isSafeInteger(portionCents)) throw new Error("L’acompte dépasse la limite autorisée.");
  return portionCents / 100;
}

function amountToCents(value: string | number): number {
  const text = String(value).trim();
  if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(text)) {
    throw new Error("Le prix unitaire doit être un montant positif avec deux décimales au maximum.");
  }
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("Le montant dépasse la limite autorisée.");
  return cents;
}

export function calculateBillingTotals(
  input: BillingLineInput[],
  vatRate: number,
): BillingTotals {
  if (!Array.isArray(input) || input.length === 0 || input.length > 50) {
    throw new Error("Ajoutez entre une et cinquante lignes de prestation.");
  }
  if (![0, 2.1, 5.5, 10, 20].includes(vatRate)) {
    throw new Error("Le taux de TVA doit correspondre à un taux fiscal configuré.");
  }

  const lines = input.map((line) => {
    const description = line.description.trim();
    const discountPercent = line.discountPercent ?? 0;
    if (!description || description.length > 300) throw new Error("Chaque ligne doit avoir une description valide.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 10000) {
      throw new Error("La quantité doit être un entier entre 1 et 10 000.");
    }
    if (!Number.isSafeInteger(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      throw new Error("La remise doit être un pourcentage entier entre 0 et 100.");
    }
    const unitCents = amountToCents(line.unitAmount);
    if (unitCents <= 0) throw new Error("Le prix unitaire doit être supérieur à zéro.");
    const grossCents = unitCents * line.quantity;
    if (!Number.isSafeInteger(grossCents)) throw new Error("Le total de la ligne dépasse la limite autorisée.");
    const totalCents = Number((BigInt(grossCents) * BigInt(100 - discountPercent) + BigInt(50)) / BigInt(100));
    return {
      description,
      quantity: line.quantity,
      unitAmount: unitCents / 100,
      discountPercent,
      totalHt: totalCents / 100,
      totalCents,
    };
  });
  const amountHtCents = lines.reduce((sum, line) => sum + line.totalCents, 0);
  if (!Number.isSafeInteger(amountHtCents) || amountHtCents <= 0) {
    throw new Error("Le total HT doit être supérieur à zéro.");
  }
  const vatNumerator = BigInt(amountHtCents) * BigInt(Math.round(vatRate * 100));
  const amountTvaCents = Number((vatNumerator + BigInt(5000)) / BigInt(10000));
  const amountTtcCents = amountHtCents + amountTvaCents;
  if (!Number.isSafeInteger(amountTvaCents) || !Number.isSafeInteger(amountTtcCents)) {
    throw new Error("Le total TTC dépasse la limite autorisée.");
  }
  return {
    lines: lines.map(({ totalCents: _totalCents, ...line }) => line),
    amountHt: amountHtCents / 100,
    amountTva: amountTvaCents / 100,
    amountTtc: amountTtcCents / 100,
  };
}
