import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { preserveSentRawOfferOutreach } from "../lib/sourcing/raw-offer";
import { getFirstContactPreparationUpdate } from "../lib/outreach/first-contact";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("scheduled sourcing and offer processing only prepare outreach and never send email", () => {
  const cron = read("app/api/cron/enterprise-offer-sourcing/route.ts");
  const rawOffer = read("app/espace/owner/offres/nouvelle/raw-actions.ts");
  const firstContact = read("lib/outreach/first-contact.ts");

  assert.doesNotMatch(cron, /sendExternalOfferOutreach\s*\(/);
  assert.doesNotMatch(cron, /RP_AUTO_OUTREACH_ENABLED/);
  assert.doesNotMatch(rawOffer, /sendRawOfferOutreach\s*\(/);
  assert.doesNotMatch(rawOffer, /RP_AUTO_OUTREACH_ENABLED/);
  assert.doesNotMatch(firstContact, /sendEmail\s*\(/);
  assert.doesNotMatch(firstContact, /RP_AUTO_OUTREACH_ENABLED/);
  assert.match(firstContact, /AWAITING_HUMAN_APPROVAL/);
});

test("reprocessing a raw offer preserves the snapshot of an already sent contact", () => {
  const prepared = { recipient: "new@example.test", subject: "New", body: "New text", status: "PREPARED", sentAt: null, messageId: null };
  const sent = { recipient: "old@example.test", subject: "Old", body: "Sent text", status: "SENT", sentAt: "2026-01-01T00:00:00.000Z", messageId: "provider-id" };
  assert.deepEqual(preserveSentRawOfferOutreach({ analysis: { outreach: sent } }, prepared), sent);
  assert.deepEqual(preserveSentRawOfferOutreach({ analysis: { outreach: { ...sent, status: "DELIVERED" } } }, prepared), { ...sent, status: "DELIVERED" });
  assert.deepEqual(preserveSentRawOfferOutreach({ analysis: { outreach: { status: "PREPARED", sentAt: null } } }, prepared), prepared);
  assert.deepEqual(
    preserveSentRawOfferOutreach({
      analysis: null,
      outreachStatus: "SENT",
      outreachRecipient: sent.recipient,
      outreachSubject: sent.subject,
      outreachBody: sent.body,
      outreachSentAt: new Date(sent.sentAt),
      outreachMessageId: sent.messageId,
    }, prepared),
    { recipient: sent.recipient, subject: sent.subject, body: sent.body, status: "SENT", sentAt: new Date(sent.sentAt), messageId: sent.messageId },
  );
  assert.deepEqual(preserveSentRawOfferOutreach(null, prepared), prepared);
});

test("requeuing never overwrites an existing human-prepared message or its status", () => {
  const message = { subject: "Generated subject", html: "Generated message" };
  assert.equal(getFirstContactPreparationUpdate({
    status: "QUEUED",
    subject: "Validated subject",
    bodySnapshot: "Validated message body",
  }, message), null);
  assert.equal(getFirstContactPreparationUpdate({
    status: "QUEUED",
    subject: null,
    bodySnapshot: "Validated message body",
  }, message), null);
  assert.deepEqual(getFirstContactPreparationUpdate({
    status: "PENDING",
    subject: null,
    bodySnapshot: null,
  }, message), { subject: message.subject, bodySnapshot: message.html });
  assert.equal(getFirstContactPreparationUpdate({
    status: "FAILED",
    subject: null,
    bodySnapshot: null,
  }, message), null);
});
