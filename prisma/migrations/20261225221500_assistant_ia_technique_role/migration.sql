-- Rôle ASSISTANT_IA_TECHNIQUE (directive OWNER 2026-12-25) : assistant IA de
-- l'OWNER uniquement, jamais OWNER ni ADMIN. Migration strictement additive :
-- une valeur d'enum, aucune donnée modifiée, aucun compte touché.
-- À appliquer en production par l'OWNER avant attribution du rôle ; le code
-- déployé avant reste fail-closed (attribution refusée proprement, 503).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ASSISTANT_IA_TECHNIQUE';
