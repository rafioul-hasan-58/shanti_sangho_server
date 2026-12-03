import { BadRequestException } from '@nestjs/common';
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
 * Validates latitude/longitude bounds and enforces pair consistency
 * so partial coordinates cannot be persisted.
 */
export function resolveCoordinatePair(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  existing?: { latitude?: number | null; longitude?: number | null },
): { latitude?: number | null; longitude?: number | null } {
  if (latitude === undefined && longitude === undefined) {
    return {};
  }

  const validateCoord = (
    value: number | null | undefined,
    name: 'latitude' | 'longitude',
    min: number,
    max: number,
  ) => {
    if (value === undefined || value === null) return;
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      throw new BadRequestException(
        `${name} must be a finite number between ${min} and ${max}`,
      );
    }
  };

  validateCoord(latitude, 'latitude', -90, 90);
  validateCoord(longitude, 'longitude', -180, 180);

  const nextLatitude =
    latitude !== undefined ? latitude : (existing?.latitude ?? null);
  const nextLongitude =
    longitude !== undefined ? longitude : (existing?.longitude ?? null);

  if ((nextLatitude === null) !== (nextLongitude === null)) {
    throw new BadRequestException(
      'Both latitude and longitude must be provided together, or both set to null to clear location',
    );
  }

  const result: { latitude?: number | null; longitude?: number | null } = {};
  if (latitude !== undefined) {
    result.latitude = latitude;
  }
  if (longitude !== undefined) {
    result.longitude = longitude;
  }
  return result;
}

/**
 * Excludes sensitive password hash from API responses.
 */
export function sanitizeMember(member: Member): Omit<Member, 'password'> & {
  preferredLanguage: PreferredLanguage;
  latitude: number | null;
  longitude: number | null;
} {
  const { password: _password, ...sanitized } = member;
  void _password;
  return {
    ...sanitized,
    preferredLanguage:
      normalizePreferredLanguage(sanitized.preferredLanguage) ?? 'bn',
    latitude: sanitized.latitude ?? null,
    longitude: sanitized.longitude ?? null,
  };
}
