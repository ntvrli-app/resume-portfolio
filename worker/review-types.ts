/** Public protocol and synthetic fixtures only. Safe to import in the browser. */
export const reviewEvidence = [
  {
    id: 'keyboard',
    title: 'Keyboard navigation',
    detail: 'Synthetic check: every help-centre control is reachable and operable by keyboard.',
  },
  {
    id: 'contrast',
    title: 'Colour contrast',
    detail: 'Synthetic check: the supplied interface colours meet the fixture’s contrast criteria.',
  },
  {
    id: 'screen-reader',
    title: 'Screen reader labels',
    detail: 'Synthetic check: form fields and actions expose descriptive accessible names.',
  },
] as const;

export type EvidenceId = (typeof reviewEvidence)[number]['id'];
export type DemoRole = 'author' | 'reviewer';
export type ReviewStatus = 'draft' | 'in_review' | 'changes_requested' | 'accepted';
export const changeReasons = {
  missing_evidence: 'Add the missing verification evidence before this can be accepted.',
  verification_needed: 'Recheck the supplied evidence and submit a fresh version for review.',
} as const;
export type ChangeReason = keyof typeof changeReasons;
export interface ReviewDraft {
  evidenceIds: EvidenceId[];
}
export interface Submission {
  version: number;
  revision: number;
  submittedAt: string;
  evidenceIds: EvidenceId[];
}
export interface ReviewEvent {
  sequence: number;
  revision: number;
  action: 'created' | ReviewCommand['action'];
  role: 'system' | DemoRole;
  at: string;
  message: string;
  submissionVersion: number | null;
}
export interface ReviewState {
  sessionId: string;
  expiresAt: string;
  revision: number;
  status: ReviewStatus;
  draft: ReviewDraft;
  activeSubmissionVersion: number | null;
  changeReason: ChangeReason | null;
  submissions: Submission[];
  history: ReviewEvent[];
}
interface CommandBase {
  commandId: string;
  expectedRevision: number;
}
export type ReviewCommand = CommandBase &
  (
    | { action: 'edit'; evidenceIds: EvidenceId[] }
    | { action: 'submit' }
    | { action: 'request_changes'; submissionVersion: number; reason: ChangeReason }
    | { action: 'accept'; submissionVersion: number }
  );
export interface SessionCreated {
  sessionId: string;
  expiresAt: string;
  capabilities: Record<DemoRole, string>;
  state: ReviewState;
}
export interface ReviewSuccess {
  state: ReviewState;
  replayed: boolean;
}
export type ReviewErrorCode =
  | 'BAD_REQUEST'
  | 'BODY_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'ORIGIN_REJECTED'
  | 'METHOD_NOT_ALLOWED'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'SESSION_EXPIRED'
  | 'STALE_REVISION'
  | 'STALE_SUBMISSION'
  | 'INVALID_TRANSITION'
  | 'INCOMPLETE_EVIDENCE'
  | 'IDEMPOTENCY_CONFLICT'
  | 'SESSION_LIMIT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';
export interface ReviewError {
  error: { code: ReviewErrorCode; message: string };
  currentRevision?: number;
  retryAfterSeconds?: number;
  replayed?: boolean;
}
export const REVIEW_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
export const REVIEW_COMMAND_LIMIT = 40;
