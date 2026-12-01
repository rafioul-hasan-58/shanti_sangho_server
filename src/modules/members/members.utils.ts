import { Member } from '@prisma/client';

export const SUPPORTED_LANGUAGES = ['bn', 'en'] as const;
export type PreferredLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function normalizePreferredLanguage(
  value: unknown,
): PreferredLanguage | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  return normalized === 'bn' || normalized === 'en' ? normalized : undefined;
}

/**
 * Excludes sensitive password hash from API responses.
 */
export function sanitizeMember(
  member: Member,
): Omit<Member, 'password'> & { preferredLanguage: PreferredLanguage } {
  const { password: _password, ...sanitized } = member;
  void _password;
  return {
    ...sanitized,
    preferredLanguage:
      normalizePreferredLanguage(sanitized.preferredLanguage) ?? 'bn',
  };
}
