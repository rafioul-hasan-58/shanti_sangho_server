import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDate,
  IsEmail,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { BloodGroup, MembershipType } from '@prisma/client';
import {
  SUPPORTED_LANGUAGES,
  type PreferredLanguage,
} from '../../../modules/members/members.utils';

export class RegisterDto {
  @ApiProperty({
    description: 'Full name of the user',
    example: 'John Doe',
  })
  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters' })
  fullName: string;

  @ApiProperty({
    description: 'The email address of the user',
    example: 'john.doe@example.com',
  })
  @IsEmail({}, { message: 'Please enter a valid email address' })
  email: string;

  @ApiProperty({
    description: 'Password of the user (minimum 6 characters)',
    example: 'securePassword123',
  })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password: string;

  @ApiPropertyOptional({
    description: "Father's name",
    example: 'Richard Doe',
  })
  @IsOptional()
  @IsString()
  fatherName?: string;

  @ApiPropertyOptional({
    description: "Mother's name",
    example: 'Jane Doe',
  })
  @IsOptional()
  @IsString()
  motherName?: string;

  @ApiPropertyOptional({
    description: 'Profile image URL',
    example: 'https://example.com/avatar.jpg',
  })
  @IsOptional()
  @IsString()
  profileImage?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+8801700000000',
  })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({
    enum: BloodGroup,
    description: 'Blood group of the user',
    example: BloodGroup.A_POSITIVE,
  })
  @IsOptional()
  @IsEnum(BloodGroup, { message: 'Invalid blood group' })
  bloodGroup?: BloodGroup;

  @ApiPropertyOptional({
    description: 'Bio of the user',
    example: 'Active member of Shanti Sangha',
  })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiPropertyOptional({
    description: 'Summary of the user profile',
    example: 'Community organizer and volunteer',
  })
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({
    description: 'Profession or occupation',
    example: 'Teacher',
  })
  @IsOptional()
  @IsString()
  profession?: string;

  @ApiPropertyOptional({
    description: 'Village name',
    example: 'Shavarchala',
  })
  @IsOptional()
  @IsString()
  village?: string;

  @ApiPropertyOptional({
    description: 'Current address/location',
    example: 'Dhaka, Bangladesh',
  })
  @IsOptional()
  @IsString()
  currentLocation?: string;

  @ApiPropertyOptional({
    description: 'Latitude coordinate (-90 to 90), or null to clear',
    example: 23.8103,
    nullable: true,
    minimum: -90,
    maximum: 90,
    type: Number,
  })
  @IsOptional()
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'latitude must be a valid finite number' },
  )
  @Min(-90, { message: 'latitude must not be less than -90' })
  @Max(90, { message: 'latitude must not be greater than 90' })
  latitude?: number | null;

  @ApiPropertyOptional({
    description: 'Longitude coordinate (-180 to 180), or null to clear',
    example: 90.4125,
    nullable: true,
    minimum: -180,
    maximum: 180,
    type: Number,
  })
  @IsOptional()
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'longitude must be a valid finite number' },
  )
  @Min(-180, { message: 'longitude must not be less than -180' })
  @Max(180, { message: 'longitude must not be greater than 180' })
  longitude?: number | null;

  @ApiPropertyOptional({
    description: 'WhatsApp number',
    example: '+8801700000000',
  })
  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @ApiPropertyOptional({
    enum: MembershipType,
    description: 'Membership type',
    example: MembershipType.PERMANENT,
  })
  @IsOptional()
  @IsEnum(MembershipType, { message: 'Invalid membership type' })
  membershipType?: MembershipType;

  @ApiPropertyOptional({
    description: 'Facebook profile URL',
    example: 'https://facebook.com/johndoe',
  })
  @IsOptional()
  @IsString()
  facebookProfile?: string;

  @ApiPropertyOptional({
    description: 'Date of birth (ISO 8601 date string, e.g. YYYY-MM-DD)',
    example: '1995-05-15T00:00:00.000Z',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null || value === '' || value === 'null') return null;
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      return isNaN(d.getTime()) ? value : d;
    }
    return value;
  })
  @IsDate({ message: 'dateOfBirth must be a valid date' })
  dateOfBirth?: Date | null;

  @ApiPropertyOptional({
    description:
      'Alias for dateOfBirth (ISO 8601 date string, e.g. YYYY-MM-DD)',
    example: '1995-05-15T00:00:00.000Z',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null || value === '' || value === 'null') return null;
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      return isNaN(d.getTime()) ? value : d;
    }
    return value;
  })
  @IsDate({ message: 'dob must be a valid date' })
  dob?: Date | null;

  @ApiPropertyOptional({
    description: 'Preferred UI language ("bn" or "en")',
    enum: SUPPORTED_LANGUAGES,
    default: 'bn',
    example: 'bn',
  })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: 'preferredLanguage must be a string' })
  @IsIn(SUPPORTED_LANGUAGES, {
    message: 'preferredLanguage must be either "bn" or "en"',
  })
  preferredLanguage?: PreferredLanguage;
}
