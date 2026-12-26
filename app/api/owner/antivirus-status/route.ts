import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { isFileScanConfigured, scanBufferWithClamAV } from "@/lib/security/file-scan";

/**
 * Diagnostic OWNER seul : prouve si l'antivirus de production est
 * configuré et joignable, sans jamais afficher l'hôte ni un secret.
 * Ne contourne rien : le scan de test utilise un contenu inoffensif.
 */
export async function GET() {
  const session = getActiveSessionContext() || (await auth());
  if (!session?.user?.id || session.user.role !== "OWNER") {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const configured = isFileScanConfigured();
  if (!configured) {
    return NextResponse.json({
      configured: false,
      status: "unavailable",
      message: "CLAMAV_HOST n'est pas posé en production : les dépôts de CV restent bloqués (fail-closed). Posez CLAMAV_HOST (+ CLAMAV_PORT si différent de 3310) dans les variables Production, redéployez, puis rechargez cette page.",
    });
  }
  const scan = await scanBufferWithClamAV(Buffer.from("recrutement-prive antivirus diagnostic"));
  return NextResponse.json({
    configured: true,
    status: scan.status,
    message:
      scan.status === "clean"
        ? "Antivirus joignable et scan propre prouvé : les inscriptions candidates peuvent reprendre."
        : "Antivirus configuré mais scan non propre : vérifiez que le service ClamAV est démarré, à jour (freshclam) et joignable depuis la production sur le port posé.",
  });
}
