# Candidate intelligence rollout

Candidate exploration is disabled unless `CANDIDATE_INTELLIGENCE_ENABLED=true`.
Keep the flag unset while the deployment database does not have the
`20261203000000_candidate_intelligence_exploration` schema.

For Preview testing, use a dedicated non-production database, apply the
candidate-intelligence migration there, and then enable the flag only in that
Preview environment. Do not apply this migration to production as part of this
change. Removing or setting the flag to any value other than `true` disables
the exploration and review routes and hides the matching/history interface.

After enabling the Preview flag, sign in as OWNER and open an active candidate
from `/espace/owner/candidats`. Save an exploration, refresh the dossier, and
expand its history. Verify positive and negative result counts, source details,
and title/company/location snapshots. Confirming or rejecting a match requires
a 10–500 character reason and must not send a contact or reveal candidate
identity. Unset the Preview flag to roll back the feature.
