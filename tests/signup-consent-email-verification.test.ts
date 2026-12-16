import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  checkSignupRateLimit,
  createEmailVerificationToken,
  EMAIL_VERIFICATION_TTL_MS,
  GENERIC_SIGNUP_MESSAGE,
  hasExplicitSignupConsent,
  isEmailVerificationTokenUsable,
  isLoginBlockedPendingEmailVerification,
  issueEmailVerificationToken,
  sendEmailVerificationEmail,
  SIGNUP_CONSENT_DOCUMENTS,
  SIGNUP_CONSENT_VERSION,
  verifyEmailToken,
  type EmailVerificationStore,
  type EmailVerificationTokenRecord,
} from "../lib/signup-verification";
import { hashToken } from "../lib/password-crypto";

/**
 * Tests comportementaux synthétiques (aucune donnée réelle, aucun envoi
 * réel, aucune base) du consentement d'inscription et de la vérification
 * d'e-mail, plus contrats de source sur les actions/pages branchées.
 */

class MemoryStore implements EmailVerificationStore {
  tokens: EmailVerificationTokenRecord[] = [];
  verified = new Map<string, Date>();
  knownEmails = new Set<string>();

  async invalidateUnusedTokens(email: string, now: Date) {
    for (const token of this.tokens) {
      if (token.email === email && token.usedAt === null) token.usedAt = now;
    }
  }
  async createToken(data: { email: string; tokenHash: string; expiresAt: Date }) {
    this.tokens.push({ ...data, usedAt: null });
  }
  async consumeToken(tokenHash: string, now: Date) {
    const token = this.tokens.find((entry) => entry.tokenHash === tokenHash);
    if (!isEmailVerificationTokenUsable(token, now)) return null;
    token!.usedAt = now;
    return token!;
  }
  async markEmailVerified(email: string, now: Date) {
    if (!this.knownEmails.has(email)) return false;
    if (!this.verified.has(email)) this.verified.set(email, now);
    return true;
  }
}

test("consent must be explicit: unchecked or absent is refused", () => {
  assert.equal(hasExplicitSignupConsent("on"), true);
  assert.equal(hasExplicitSignupConsent("true"), true);
  assert.equal(hasExplicitSignupConsent(null), false);
  assert.equal(hasExplicitSignupConsent(undefined), false);
  assert.equal(hasExplicitSignupConsent(""), false);
  assert.equal(hasExplicitSignupConsent("false"), false);
  assert.ok(SIGNUP_CONSENT_VERSION.length > 0);
  assert.deepEqual([...SIGNUP_CONSENT_DOCUMENTS], ["/mentions-legales", "/politique-confidentialite"]);
});

test("verification token is hashed at rest, expires in 24h, raw token never stored", async () => {
  const store = new MemoryStore();
  const now = new Date("2026-12-16T10:00:00Z");
  const raw = await issueEmailVerificationToken(store, "synthetique@example.test", now);
  assert.match(raw, /^[a-f0-9]{64}$/);
  assert.equal(store.tokens.length, 1);
  assert.equal(store.tokens[0].tokenHash, hashToken(raw));
  assert.notEqual(store.tokens[0].tokenHash, raw);
  assert.equal(store.tokens[0].expiresAt.getTime() - now.getTime(), EMAIL_VERIFICATION_TTL_MS);
});

test("token verifies once only: second use, unknown and malformed tokens get the same generic error", async () => {
  const store = new MemoryStore();
  store.knownEmails.add("synthetique@example.test");
  const now = new Date("2026-12-16T10:00:00Z");
  const raw = await issueEmailVerificationToken(store, "synthetique@example.test", now);

  const first = await verifyEmailToken(store, raw, now);
  assert.deepEqual(first, { ok: true, email: "synthetique@example.test" });
  assert.equal(store.verified.get("synthetique@example.test")?.getTime(), now.getTime());

  const second = await verifyEmailToken(store, raw, now);
  const unknown = await verifyEmailToken(store, "a".repeat(64), now);
  const malformed = await verifyEmailToken(store, "pas-un-jeton", now);
  assert.equal(second.ok, false);
  assert.deepEqual(second, unknown);
  assert.deepEqual(unknown, malformed);
});

test("expired token is refused; issuing a new token invalidates the previous link", async () => {
  const store = new MemoryStore();
  store.knownEmails.add("synthetique@example.test");
  const now = new Date("2026-12-16T10:00:00Z");
  const firstRaw = await issueEmailVerificationToken(store, "synthetique@example.test", now);
  const secondRaw = await issueEmailVerificationToken(store, "synthetique@example.test", now);

  const stale = await verifyEmailToken(store, firstRaw, now);
  assert.equal(stale.ok, false);

  const afterExpiry = new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS + 1000);
  const expired = await verifyEmailToken(store, secondRaw, afterExpiry);
  assert.equal(expired.ok, false);
  assert.equal(store.verified.size, 0);
});

test("login gate blocks only new-flow unverified CANDIDAT/ENTREPRISE, never legacy or OWNER/ADMIN", () => {
  const consent = new Date("2026-12-16T10:00:00Z");
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "CANDIDAT", emailVerified: null, consentAcceptedAt: consent }),
    true,
  );
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "ENTREPRISE", emailVerified: null, consentAcceptedAt: consent }),
    true,
  );
  // Compte existant antérieur au mécanisme : pas de verrouillage rétroactif.
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "CANDIDAT", emailVerified: null, consentAcceptedAt: null }),
    false,
  );
  // Vérifié : connexion autorisée.
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "CANDIDAT", emailVerified: consent, consentAcceptedAt: consent }),
    false,
  );
  // Gouvernance : OWNER/ADMIN jamais bloqués par ce mécanisme.
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "OWNER", emailVerified: null, consentAcceptedAt: consent }),
    false,
  );
  assert.equal(
    isLoginBlockedPendingEmailVerification({ role: "ADMIN", emailVerified: null, consentAcceptedAt: consent }),
    false,
  );
});

test("rate limit caps registration attempts per email and per IP", () => {
  const ip = "203.0.113.10";
  const email = "limite@example.test";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(checkSignupRateLimit("registration", ip, email), true);
  }
  assert.equal(checkSignupRateLimit("registration", ip, email), false);
  // Une autre adresse depuis une autre IP n'est pas affectée.
  assert.equal(checkSignupRateLimit("registration", "203.0.113.11", "autre@example.test"), true);
});

test("verification email contains the single-use link and is sent through the injected sender only", async () => {
  const sent: Array<{ to: string | string[]; subject: string; html: string }> = [];
  const { rawToken } = createEmailVerificationToken("synthetique@example.test");
  const result = await sendEmailVerificationEmail("synthetique@example.test", rawToken, async (options) => {
    sent.push(options);
    return { ok: true, simulated: true };
  });
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, new RegExp(`/verification-email\\?token=${rawToken}`));
  assert.match(sent[0].html, /24 heures/);
});

test("registration actions enforce consent, anti-enumeration and atomic token creation (source contract)", () => {
  const candidate = fs.readFileSync("app/inscription/actions.ts", "utf8");
  const company = fs.readFileSync("app/inscription/entreprise/actions.ts", "utf8");
  for (const action of [candidate, company]) {
    assert.match(action, /hasExplicitSignupConsent\(formData\.get\("consent"\)\)/);
    assert.match(action, /consentAcceptedAt,/);
    assert.match(action, /consentVersion: SIGNUP_CONSENT_VERSION/);
    assert.match(action, /tx\.emailVerificationToken\.create/);
    assert.match(action, /GENERIC_SIGNUP_MESSAGE/);
    assert.match(action, /checkSignupRateLimit\("registration"/);
    // Plus aucune énumération de comptes par message d'erreur.
    assert.doesNotMatch(action, /Un compte existe déjà avec cette adresse/);
    // Le consentement d'inscription ne touche jamais au consentement de partage.
    assert.doesNotMatch(action, /consentStatus/);
  }
  // Le comportement PR #443 (CV obligatoire) est préservé.
  assert.match(candidate, /"CV manquant"/);
  assert.match(candidate, /CANDIDATE_SELF_REGISTRATION_WITH_CV/);
});

test("signup pages show an unchecked consent box with legal links and no auto sign-in (source contract)", () => {
  const field = fs.readFileSync("app/components/SignupConsentField.tsx", "utf8");
  assert.match(field, /name="consent"/);
  assert.match(field, /type="checkbox"/);
  assert.doesNotMatch(field, /defaultChecked/);
  assert.match(field, /\/mentions-legales/);
  assert.match(field, /\/politique-confidentialite/);

  for (const page of ["app/inscription/page.tsx", "app/inscription/entreprise/page.tsx"]) {
    const source = fs.readFileSync(page, "utf8");
    assert.match(source, /SignupConsentField/);
    assert.doesNotMatch(source, /signIn\("credentials"/);
  }
});

test("generic signup message does not reveal whether the account already exists", () => {
  assert.match(GENERIC_SIGNUP_MESSAGE, /^Si cette adresse e-mail peut être inscrite/);
  assert.doesNotMatch(GENERIC_SIGNUP_MESSAGE, /existe déjà|compte créé avec succès/);
});
