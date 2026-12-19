import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserPermissions, hasPermission } from "@/lib/auth/permissions";
import { needsOwnerValidation, parsePole, poleAlias, poleFromMode, poleMode, polePairAllowed, staffCanAccessPoleMessaging } from "@/lib/messaging/pole-messaging";
import { moderateAnonymousMessage } from "@/lib/messaging/anonymous-moderation";
import { newMessageContent, notifyUserAsync } from "@/lib/notifications/service";

const createMessageSchema = z.object({
  recipientId: z.string().trim().min(1).optional(),
  conversationId: z.string().trim().min(1).optional(),
  subject: z.string().trim().min(1).max(160).optional(),
  body: z.string().trim().min(1).max(5000),
  pole: z.number().int().min(1).max(4).optional(),
}).refine((value) => Boolean(value.conversationId || value.recipientId), {
  message: "Destinataire ou conversation requis.",
});

const readSchema = z.object({ conversationId: z.string().trim().min(1), action: z.enum(["read", "validate"]).optional() });

async function getTrustAnonymousConversation(conversationId: string) {
  return prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      presentation: { select: { id: true, state: true, candidateAlias: true, companyAlias: true, candidateUserId: true, companyUserId: true } },
      participants: { select: { userId: true, user: { select: { role: true } } } },
    },
  });
}

async function isDirectCandidateCompanyConversation(conversationId: string) {
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId },
    include: { user: { select: { role: true } } },
  });
  const roles = new Set(participants.map((participant) => participant.user.role));
  return roles.has("CANDIDAT") && roles.has("ENTREPRISE") && participants.length === 2;
}

async function assertStaffMessagingPermission(userId: string, role: string | undefined) {
  if (role === "ADMIN" || role === "CONSULTANT") {
    return hasPermission(userId, role, "MESSAGING_CLIENTS_ENTERPRISE");
  }
  return true;
}

async function assertStaffConversationScope(userId: string, role: string | undefined, recipientId?: string, conversationId?: string) {
  if (role !== "ADMIN" && role !== "CONSULTANT") return;
  const allowed = await assertStaffMessagingPermission(userId, role);
  if (!allowed) throw new Error("Permission requise : messagerie clients / entreprises.");
  if (conversationId) {
    const participants = await prisma.conversationParticipant.findMany({
      where: { conversationId },
      include: { user: { select: { role: true } } },
    });
    if (participants.some((p) => p.user.role !== "ENTREPRISE" && p.user.role !== "ADMIN" && p.user.role !== "CONSULTANT" && p.user.role !== "OWNER")) {
      throw new Error("Cette conversation n'est pas dans le périmètre clients / entreprises.");
    }
  }
  if (recipientId) {
    const recipient = await prisma.user.findUnique({ where: { id: recipientId }, select: { role: true } });
    if (!recipient || recipient.role !== "ENTREPRISE") throw new Error("La messagerie staff est limitée aux entreprises clientes.");
  }
}

async function assertNoDirectCandidateCompanyContact(userId: string, recipientId?: string, conversationId?: string) {
  if (conversationId) {
    const mode = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { mode: true } });
    if (mode?.mode === "TRUST_ANONYMOUS") return;
    if (await isDirectCandidateCompanyConversation(conversationId)) {
      throw new Error("Le contact direct candidat-entreprise est interdit");
    }
  }

  if (!recipientId || recipientId === userId) return;
  const users = await prisma.user.findMany({
    where: { id: { in: [userId, recipientId] } },
    select: { id: true, role: true },
  });
  const roles = new Set(users.map((user) => user.role));
  if (roles.has("CANDIDAT") && roles.has("ENTREPRISE")) {
    throw new Error("Le contact direct candidat-entreprise est interdit");
  }
}

async function assertPoleAccess(userId: string, role: string | undefined, pole: number) {
  if (role === "OWNER" || role === "ENTREPRISE" || role === "CANDIDAT" || role === "SPONSOR") return;
  const permissions = (await getUserPermissions(userId)) ?? [];
  if (!staffCanAccessPoleMessaging(role, permissions, pole as 1|2|3|4)) throw new Error("Pôle non autorisé pour votre compte.");
}
function anonymizePoleConversation<T extends {mode:string;status:string;participants:{user:{id:string;role:string}}[];messages:{senderId:string}[]}>(conversation:T, viewerId:string){
  const pole=poleFromMode(conversation.mode); if(!pole || conversation.status==="ACTIVE") return conversation;
  return {...conversation, participants: conversation.participants.map(p=>({user:{id:p.user.id, role:p.user.role, name:p.user.id===viewerId?"Vous":poleAlias(p.user.role,pole), email:""}})), messages: conversation.messages.map(m=>({...m, sender:{id:m.senderId, name:m.senderId===viewerId?"Vous":"Interlocuteur anonymisé", email:""}}))};
}
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const userId = session.user.id;
  const userRole = session.user.role || undefined;
  const conversationId = new URL(request.url).searchParams.get("conversationId");

  try {
    await assertStaffConversationScope(userId, userRole, undefined, conversationId ?? undefined);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Accès refusé" }, { status: 403 });
  }

  if (conversationId) {
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!participant) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    const conversationMode = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { mode: true } });
    if (conversationMode?.mode !== "TRUST_ANONYMOUS" && await isDirectCandidateCompanyConversation(conversationId)) {
      return NextResponse.json({ error: "Le contact direct candidat-entreprise est interdit" }, { status: 403 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: { include: { user: { select: { id: true, name: true, email: true, role: true } } } },
        messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { id: true, name: true, email: true } } } },
      },
    });
    if (!conversation) return NextResponse.json({ error: "Conversation introuvable" }, { status: 404 });

    if (conversation.mode === "TRUST_ANONYMOUS") {
      const trust = await getTrustAnonymousConversation(conversationId);
      if (!trust?.presentation) return NextResponse.json({ error: "Canal de confiance invalide" }, { status: 409 });
      const p = trust.presentation;
      const anonymousMessages = conversation.messages.map((message) => ({
        id: message.id,
        body: message.body,
        moderationStatus: message.moderationStatus,
        createdAt: message.createdAt,
        readAt: message.readAt,
        senderAlias: message.senderId === p.candidateUserId ? p.candidateAlias : p.companyAlias,
      }));
      return NextResponse.json({
        conversation: {
          id: conversation.id,
          subject: conversation.subject,
          mode: conversation.mode,
          status: conversation.status,
          presentationId: p.id,
          aliases: { candidate: p.candidateAlias, company: p.companyAlias },
          messages: anonymousMessages,
        },
      });
    }

    const pole = poleFromMode(conversation.mode); if (pole) { try { await assertPoleAccess(userId, userRole, pole); } catch { return NextResponse.json({ error: "Pôle non autorisé" }, { status: 403 }); } }
    return NextResponse.json({ conversation: anonymizePoleConversation(conversation, userId) });
  }

  const poleParam = parsePole(new URL(request.url).searchParams.get("pole"));
  if (poleParam) { try { await assertPoleAccess(userId, userRole, poleParam); } catch { return NextResponse.json({ error: "Pôle non autorisé" }, { status: 403 }); } }
  const conversations = await prisma.conversation.findMany({
    where: { participants: { some: { userId } }, ...(poleParam ? { mode: poleMode(poleParam) } : {}) },
    orderBy: { updatedAt: "desc" },
    include: {
      participants: { include: { user: { select: { id: true, name: true, email: true, role: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true, email: true } } } },
    },
  });

  const visibleConversations = conversations
    .filter((conversation) => {
      const roles = new Set(conversation.participants.map((participant) => participant.user.role));
      const directCandidateCompany = roles.has("CANDIDAT") && roles.has("ENTREPRISE") && conversation.participants.length === 2;
      return conversation.mode === "TRUST_ANONYMOUS" || !directCandidateCompany;
    })
    .map((conversation) => {
      if (conversation.mode !== "TRUST_ANONYMOUS") return anonymizePoleConversation(conversation, userId);
      return {
        id: conversation.id,
        subject: conversation.subject,
        mode: conversation.mode,
        status: conversation.status,
        updatedAt: conversation.updatedAt,
        messages: conversation.messages.map((message) => ({
          id: message.id,
          body: message.body,
          moderationStatus: message.moderationStatus,
          createdAt: message.createdAt,
          readAt: message.readAt,
        })),
      };
    });

  return NextResponse.json({ conversations: visibleConversations });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 }); }
  const parsed = createMessageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Message invalide", issues: parsed.error.issues }, { status: 400 });

  const senderId = session.user.id;
  const senderRole = session.user.role || undefined;
  const pole = parsePole(parsed.data.pole);
  try {
    await assertStaffConversationScope(senderId, senderRole, parsed.data.recipientId, parsed.data.conversationId ?? undefined);
    await assertNoDirectCandidateCompanyContact(senderId, parsed.data.recipientId, parsed.data.conversationId ?? undefined);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Contact interdit" }, { status: 403 });
  }

  let conversationId = parsed.data.conversationId;

  if (conversationId) {
    const existingConv = await prisma.conversation.findUnique({ where:{id:conversationId}, select:{mode:true,status:true} });
    const convPole = poleFromMode(existingConv?.mode);
    if (convPole) {
      try { await assertPoleAccess(senderId, senderRole, convPole); } catch { return NextResponse.json({ error: "Pôle non autorisé" }, { status: 403 }); }
      if (existingConv?.status === "PENDING_VALIDATION") {
        const moderation = moderateAnonymousMessage(parsed.data.body);
        if (!moderation.allowed) return NextResponse.json({ error: "Message bloqué : coordonnées et liens externes interdits avant validation OWNER." }, { status: 422 });
      }
    }
    const trust = await getTrustAnonymousConversation(conversationId);
    if (trust?.mode === "TRUST_ANONYMOUS") {
      if (!trust.presentation || trust.presentation.state === "IDENTITE_DEBLOQUEE" || trust.presentation.state === "MISSION_TERMINEE") {
        return NextResponse.json({ error: "Canal anonyme fermé." }, { status: 409 });
      }
      const participantIds = new Set(trust.participants.map((p) => p.userId));
      if (!participantIds.has(senderId) || trust.participants.length !== 2) {
        return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
      }
      const moderation = moderateAnonymousMessage(parsed.data.body);
      if (!moderation.allowed) {
        await prisma.auditLog.create({
          data: {
            actorUserId: senderId,
            actorRole: senderRole || "CANDIDAT",
            action: "TRUST_ANONYMOUS_MESSAGE_BLOCKED",
            targetType: "CONVERSATION",
            targetId: conversationId,
            details: { categories: moderation.categories, reason: moderation.reason },
          },
        });
        return NextResponse.json({
          error: "Message bloqué : les coordonnées, liens externes et identifiants sociaux ne sont pas autorisés dans ce canal.",
          categories: moderation.categories,
        }, { status: 422 });
      }
    }
  }

  if (conversationId) {
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: senderId } },
    });
    if (!participant) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  } else {
    let effectiveRecipientId = parsed.data.recipientId!;

    // Requirement B: External messages/documents from ENTREPRISE or SPONSOR must arrive in the OWNER inbox first.
    if (senderRole === "ENTREPRISE" || senderRole === "SPONSOR") {
      const ownerUser = await prisma.user.findFirst({
        where: { role: "OWNER", status: "ACTIVE" },
        select: { id: true },
      });
      if (ownerUser) {
        effectiveRecipientId = ownerUser.id;
      }
    }

    if (effectiveRecipientId === senderId) return NextResponse.json({ error: "Impossible de s'envoyer un message à soi-même." }, { status: 400 });
    const recipient = await prisma.user.findUnique({ where: { id: effectiveRecipientId }, select: { id: true, role: true, status: true } });
    if (!recipient || recipient.status !== "ACTIVE") return NextResponse.json({ error: "Destinataire introuvable" }, { status: 404 });
    if (pole) {
      try { await assertPoleAccess(senderId, senderRole, pole); await assertPoleAccess(effectiveRecipientId, recipient.role, pole); } catch { return NextResponse.json({ error: "Pôle non autorisé pour un participant" }, { status: 403 }); }
      if (!polePairAllowed(senderRole || "", recipient.role)) return NextResponse.json({ error: "Échange direct non autorisé entre ces rôles" }, { status: 403 });
    }

    const existing = await prisma.conversation.findFirst({
      where: {
        ...(pole ? { mode: poleMode(pole) } : {}),
        AND: [
          { participants: { every: { userId: { in: [senderId, effectiveRecipientId] } } } },
          { participants: { some: { userId: senderId } } },
          { participants: { some: { userId: effectiveRecipientId } } },
        ],
      },
      select: { id: true },
    });
    conversationId = existing?.id;

    if (!conversationId) {
      const conversation = await prisma.conversation.create({
        data: {
          ...(pole ? { mode: poleMode(pole), status: needsOwnerValidation(senderRole || "", recipient.role) ? "PENDING_VALIDATION" : "ACTIVE" } : {}),
          subject: parsed.data.subject || "Nouvelle conversation",
          participants: { create: [{ userId: senderId }, { userId: effectiveRecipientId }] },
        },
      });
      conversationId = conversation.id;
    }
  }

  const trust = await getTrustAnonymousConversation(conversationId);
  const convMeta = await prisma.conversation.findUnique({ where:{id:conversationId}, select:{mode:true,status:true} });
  const messagePole = poleFromMode(convMeta?.mode);
  if (messagePole && convMeta?.status === "PENDING_VALIDATION" && !moderateAnonymousMessage(parsed.data.body).allowed) {
    return NextResponse.json({ error: "Message bloqué : coordonnées et liens externes interdits avant validation OWNER." }, { status: 422 });
  }
  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      body: parsed.data.body,
      moderationStatus: trust?.mode === "TRUST_ANONYMOUS" ? "ALLOWED" : "NOT_APPLICABLE",
      metadataSanitized: trust?.mode === "TRUST_ANONYMOUS",
    },
    include: { sender: { select: { id: true, name: true, email: true } } },
  });

  // Notification email sans corps de message ni identité de l'expéditeur,
  // dédupliquée par conversation et par quart d'heure (anti-spam).
  try {
    const others = await prisma.conversationParticipant.findMany({
      where: { conversationId, userId: { not: senderId } },
      select: { userId: true },
    });
    const bucket = Math.floor(Date.now() / (15 * 60 * 1000));
    for (const other of others) {
      notifyUserAsync(other.userId, "message", newMessageContent(), {
        dedupeKey: `message:${conversationId}:${other.userId}:${bucket}`,
      });
    }
  } catch { /* notification non bloquante */ }
  if (messagePole && senderRole !== "OWNER") {
    try { await prisma.ownerNotification.create({ data: { title: `Messagerie Pôle ${messagePole} : réponse à suivre`, message: "Un message interne attend une réponse sur la plateforme. Aucun contenu ni identité dans cette alerte.", senderRole: senderRole || null } }); } catch {}
  }

  if (trust?.mode === "TRUST_ANONYMOUS" && trust.presentation) {
    const p = trust.presentation;
    return NextResponse.json({
      message: {
        id: message.id,
        body: message.body,
        moderationStatus: message.moderationStatus,
        createdAt: message.createdAt,
        senderAlias: senderId === p.candidateUserId ? p.candidateAlias : p.companyAlias,
      },
    }, { status: 201 });
  }

  return NextResponse.json({ message }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 }); }
  const parsed = readSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Conversation invalide", issues: parsed.error.issues }, { status: 400 });

  if (parsed.data.action === "validate") {
    if (session.user.role !== "OWNER") return NextResponse.json({ error: "Validation réservée à l'OWNER" }, { status: 403 });
    const conv = await prisma.conversation.findUnique({ where:{id:parsed.data.conversationId}, select:{mode:true,status:true} });
    if (!poleFromMode(conv?.mode)) return NextResponse.json({ error: "Conversation hors pôles" }, { status: 409 });
    await prisma.conversation.update({ where:{id:parsed.data.conversationId}, data:{status:"ACTIVE"} });
    await prisma.auditLog.create({ data:{ actorUserId:session.user.id, actorRole:"OWNER", action:"POLE_MESSAGING_IDENTITY_VALIDATED", targetType:"CONVERSATION", targetId:parsed.data.conversationId, details:{ pole:poleFromMode(conv?.mode) } } });
    return NextResponse.json({ ok:true, status:"ACTIVE" });
  }
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: parsed.data.conversationId, userId: session.user.id } },
  });
  if (!participant) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  const readConversation = await prisma.conversation.findUnique({
    where: { id: parsed.data.conversationId },
    select: { mode: true },
  });
  if (readConversation?.mode !== "TRUST_ANONYMOUS" && await isDirectCandidateCompanyConversation(parsed.data.conversationId)) {
    return NextResponse.json({ error: "Le contact direct candidat-entreprise est interdit" }, { status: 403 });
  }

  await prisma.message.updateMany({
    where: { conversationId: parsed.data.conversationId, senderId: { not: session.user.id }, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
