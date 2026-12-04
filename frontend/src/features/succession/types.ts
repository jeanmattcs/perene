import type { RepresentationLink } from './RepresentationPanel';
import type { Settlement } from './SettlementPanel';
import type { Dossier } from './DossierPanel';

export type Actor = { id: string; role: string; name: string };
export type Context = {
  actorId: string;
  role: string;
  scenario: string;
  positionId: string | null;
  csrfToken: string;
  actors: Actor[];
};
export type Claim = {
  id: string;
  beneficiaryId: string;
  state: string;
  reservedUnits: number | null;
  representation: RepresentationLink | null;
};
export type Evidence = {
  id: string;
  claimId: string | null;
  kind: string;
  status: string;
  fixture: string;
  validationCodes: string[] | null;
  hasDocument: boolean;
  current: boolean;
  canReadDocument: boolean;
  reviewReason: string | null;
};
export type Opinion = {
  id: string;
  claimId: string;
  beneficiaryId: string;
  current: boolean;
  structure?: string;
  jurisdiction?: string;
  policyAsOf?: string;
  decision: {
    outcome: string;
    reasons: string[];
    missingEvidence: string[];
    allowedActions: string[];
    requiredDestination: string;
    contestDays: number;
    policyRefs: string[];
  };
};
export type Invitation = { id: string; claimId: string; expiresAt: string };
export type View = {
  caseId: string | null;
  positionVersion: number;
  version?: number;
  opinions?: Opinion[];
  settlement?: Settlement;
  state: string;
  sharedRevision?: number;
  confirmations?: number;
  contests?: number;
  ownAttestation?: 'CONFIRM' | 'CONTEST' | null;
  deathApproved?: boolean;
  claims?: Claim[];
  invitations?: Invitation[];
  evidence?: Evidence[];
  dossier?: Dossier;
};
export type Action = (path: string, body: unknown, success: string) => Promise<void>;
