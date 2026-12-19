import assert from "node:assert/strict";
import test from "node:test";
import {
  OWNER_INBOX,
  POLE_MAIL_IDENTITIES,
  isPoleMailActive,
  poleFromRecipient,
  publicPoleMailAddresses,
  replySenderForPole,
  triageIncomingMail,
} from "../lib/email/pole-identities";
import { getPole4CommercialEmail } from "../lib/apport-affaires/contact";

test("adresses contact@ par pôle, Pôle 1 inchangé, boîte OWNER commune", () => {
  assert.deepEqual(
    POLE_MAIL_IDENTITIES.map((i) => i.address),
    [
      "contact@recrutement-prive.com",
      "contact@solutions-technologiques.recrutement-prive.com",
      "contact@formation-ia.recrutement-prive.com",
      "contact@apporteur-affaires.recrutement-prive.com",
    ],
  );
  assert.equal(OWNER_INBOX, "recrutement.prive@hotmail.com");
});

test("fail-closed avant branchement prouvé, actives après attestation OWNER", () => {
  assert.equal(isPoleMailActive(1, {}), true);
  for (const pole of [2, 3, 4] as const) {
    assert.equal(isPoleMailActive(pole, {}), false);
    assert.equal(replySenderForPole(pole, {}), null);
    assert.equal(
      isPoleMailActive(pole, { [`POLE_MAIL_${pole}_ACTIVE`]: "true" }),
      true,
    );
  }
  assert.deepEqual(publicPoleMailAddresses({}).map((i) => i.pole), [1]);
  assert.deepEqual(
    publicPoleMailAddresses({ POLE_MAIL_4_ACTIVE: "true" }).map((i) => i.pole),
    [1, 4],
  );
});

test("triage Ines par provenance exacte, inconnu jamais deviné", () => {
  assert.equal(
    poleFromRecipient(["Contact <CONTACT@Formation-IA.recrutement-prive.com>"])?.pole,
    3,
  );
  assert.equal(
    poleFromRecipient([null, "contact+test@apporteur-affaires.recrutement-prive.com"])?.pole,
    4,
  );
  assert.equal(poleFromRecipient(["recrutement.prive@hotmail.com"]), null);
  const triage = triageIncomingMail([
    "contact@solutions-technologiques.recrutement-prive.com",
  ]);
  assert.equal(triage.inbox, OWNER_INBOX);
  assert.match(triage.tag, /Pôle 2/);
  assert.match(triage.replyFrom ?? "", /Solutions technologiques/);
  assert.equal(triageIncomingMail(["autre@exemple.fr"]).replyFrom, null);
});

test("mail commercial Pôle 4 : identité pôle si active, surcharge OWNER prioritaire", () => {
  assert.equal(getPole4CommercialEmail({}), null);
  assert.equal(
    getPole4CommercialEmail({ POLE_MAIL_4_ACTIVE: "true" }),
    "contact@apporteur-affaires.recrutement-prive.com",
  );
  assert.equal(
    getPole4CommercialEmail({
      POLE_MAIL_4_ACTIVE: "true",
      POLE4_COMMERCIAL_EMAIL: "Commercial@Exemple.fr",
    }),
    "commercial@exemple.fr",
  );
});
