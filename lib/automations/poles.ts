// Toile d'araignée Pôles 2-3-4 : résumé pur des signaux à traiter.
// Aucun contact automatique, aucune donnée inventée : compteurs réels
// uniquement, notification OWNER dédupliquée par jour.
export type PolesAutomationCounts = {
  pole2NextActionsDue: number;
  pole2MilestonesDue: number;
  pole2TasksDue: number;
  pole3TrainerDocsPending: number;
  pole3MissionsUnassigned: number;
  pole3SessionsSoon: number;
  pole4ExchangesDue: number;
  pole4InvoicesOverdue: number;
  pole4CommissionsToValidate: number;
  pole4MatchesProposed: number;
};

export function polesAutomationTotal(c: PolesAutomationCounts): number {
  return Object.values(c).reduce((a, b) => a + b, 0);
}

export function polesAutomationMessage(c: PolesAutomationCounts): string {
  const parts: string[] = [];
  const p2 = c.pole2NextActionsDue + c.pole2MilestonesDue + c.pole2TasksDue;
  const p3 = c.pole3TrainerDocsPending + c.pole3MissionsUnassigned + c.pole3SessionsSoon;
  const p4 = c.pole4ExchangesDue + c.pole4InvoicesOverdue + c.pole4CommissionsToValidate + c.pole4MatchesProposed;
  if (p2) parts.push(`Pôle 2 : ${p2} action(s)/échéance(s)`);
  if (p3) parts.push(`Pôle 3 : ${p3} justificatif(s)/mission(s)/session(s)`);
  if (p4) parts.push(`Pôle 4 : ${p4} relance(s)/facture(s)/commission(s)/matching`);
  return parts.length ? parts.join(" · ") : "Aucun signal en attente sur les Pôles 2, 3 et 4.";
}

export function polesAutomationDedupeTitle(day: string): string {
  return `Automatisations pôles — ${day}`;
}
