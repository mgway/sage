/** Normalized email for invite keys and lookups (trim + lowercase). */
export function normalizeInviteEmail(raw: string): string {
    return raw.trim().toLowerCase();
}
