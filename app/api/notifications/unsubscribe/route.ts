import { setNotificationPreference, verifyUnsubscribeToken } from "@/lib/notifications/service";

const LABELS: Record<string, string> = {
  all: "toutes les notifications",
  candidature: "les notifications de candidature",
  matching: "les notifications de correspondance",
  presentation: "les notifications de présentation",
  decision: "les notifications de décision",
  message: "les notifications de message",
  inscription: "les notifications d'inscription",
};

function page(title: string, body: string, status = 200): Response {
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title} — Recrutement Privé</title></head>
<body style="font-family:Arial,sans-serif;color:#111;max-width:560px;margin:40px auto;padding:24px;">
<h1 style="color:#0b1b2b;font-size:20px;">${title}</h1><p style="line-height:1.6;">${body}</p>
<p><a href="/" style="color:#0b1b2b;">Retour à Recrutement Privé</a></p></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const verified = verifyUnsubscribeToken(token);
  if (!verified) {
    return page("Lien invalide", "Ce lien de désinscription est invalide ou expiré. Connectez-vous à votre espace pour gérer vos notifications.", 400);
  }
  await setNotificationPreference(verified.userId, verified.category, false);
  return page(
    "Désinscription confirmée",
    `Vous ne recevrez plus ${LABELS[verified.category] ?? "ces notifications"} par email. Les emails strictement nécessaires à votre compte restent possibles.`,
  );
}
