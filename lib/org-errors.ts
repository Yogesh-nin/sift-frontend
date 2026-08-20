import { ApiError } from "@/lib/api-client";
import {
  OFFLINE,
  RATE_LIMITED,
  UNEXPECTED,
  type AuthErrorMessage,
} from "@/lib/auth-errors";

/**
 * User-facing copy for the organization endpoints.
 *
 * Shares `AuthErrorMessage` and the three generic answers with `auth-errors.ts`;
 * only the status-specific copy lives here.
 *
 * The recurring judgement in this file: the backend's own messages for these are
 * good and specific ("Cannot remove the organization's only owner"), so several
 * cases pass `error.message` straight through rather than replacing a precise
 * sentence with a vaguer one. Where it's replaced, it's because the status means
 * something the message alone doesn't explain - chiefly 403, which covers both
 * "wrong role" and "unconfirmed email" and needs different copy per screen.
 */

/** Accepting an invitation, by token or by id. */
export function acceptInvitationErrorMessage(
  error: unknown,
): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      return {
        title: "This invitation has expired",
        detail:
          "Invitations last seven days. Ask an owner or admin of that organization to send a new one.",
      };
    case 403:
      // Two causes, one status: the invitation was issued to a different
      // address, or this account's own address isn't confirmed yet. The second
      // is fixable by the person reading this, so it leads.
      return {
        title: "You can't accept this invitation",
        detail:
          "Confirm your email address first if you haven't. If it's confirmed, this invitation was sent to a different address - an invitation only works for the address it was issued to.",
      };
    case 404:
      return {
        title: "Invitation not found",
        detail:
          "The link may be mistyped, or the invitation may have been withdrawn.",
      };
    case 409:
      return {
        title: "Already accepted",
        detail: "This invitation has been used. You may already be a member.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Inviting someone into an organization. */
export function inviteMemberErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 409:
      return {
        title: "They're already a member",
        detail: "This address already belongs to someone in this organization.",
      };
    case 403:
      return {
        title: "You can't invite people here",
        detail:
          "Only an owner or an admin can send invitations. Your role may have changed since this page loaded.",
      };
    case 400:
      return { title: "Check that address", detail: error.message };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/**
 * Withdrawing a pending invitation.
 *
 * The 404 is the interesting one, and it is not an error worth alarming anyone
 * about: the backend puts `acceptedAt: null` in the WHERE, so an invitation that
 * was accepted in the meantime answers 404 rather than a misleading success.
 * "They already joined" is the likely truth, and the fix is a member removal, so
 * the copy points there instead of suggesting something broke.
 */
export function withdrawInvitationErrorMessage(
  error: unknown,
): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 403:
      return {
        title: "You can't withdraw invitations here",
        detail:
          "Only an owner or an admin can. Your role may have changed since this page loaded.",
      };
    case 404:
      return {
        title: "That invitation is no longer pending",
        detail:
          "It was accepted or withdrawn already. If they joined, remove them from the member list instead.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/**
 * Removing a member or changing their role.
 *
 * 400 passes the backend's message through deliberately: "Cannot remove the
 * organization's only owner" is precisely the sentence the person needs, and it
 * covers both removal and demotion without this file guessing which happened.
 */
export function memberActionErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      return { title: "That would leave nobody in charge", detail: error.message };
    case 403:
      return {
        title: "You can't do that here",
        detail:
          "Only an owner can change roles or remove another owner. Your role may have changed since this page loaded.",
      };
    case 404:
      return {
        title: "That member is already gone",
        detail: "They may have been removed from another device. Reload to catch up.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}

/** Creating or renaming an organization. */
export function orgWriteErrorMessage(error: unknown): AuthErrorMessage {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.isNetworkError) return OFFLINE;

  switch (error.status) {
    case 400:
      return { title: "Check the name", detail: error.message };
    case 403:
      return {
        title: "You can't rename this organization",
        detail: "Only an owner or an admin can. Your role may have changed since this page loaded.",
      };
    case 429:
      return RATE_LIMITED;
    default:
      return UNEXPECTED;
  }
}
