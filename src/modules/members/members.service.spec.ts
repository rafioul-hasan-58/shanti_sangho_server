import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import {
  AuthProvider,
  BloodGroup,
  Member,
  MembershipType,
  Role,
  UserStatus,
} from '@prisma/client';
import { MembersService } from './members.service';
import { MembersRepository } from './members.repository';
import { UpdateMemberDto, UpdateProfileDto } from './dto';

describe('MembersService', () => {
  let service: MembersService;
  let repository: {
    findMany: jest.Mock;
    findAll: jest.Mock;
    count: jest.Mock;
    findById: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };

  const mockMember: Member = {
    id: '64a1b2c3d4e5f67890123456',
    fullName: 'Test Member',
    fatherName: null,
    motherName: null,
    email: 'test@example.com',
    password: 'hashed_secret_password',
    profileImage: null,
    phoneNumber: null,
    bloodGroup: BloodGroup.UNKNOWN,
    bio: null,
    summary: null,
    status: UserStatus.ACTIVE,
    role: Role.USER,
    profession: null,
    village: null,
    currentLocation: null,
    latitude: null,
    longitude: null,
    whatsappNumber: null,
    membershipType: MembershipType.PERMANENT,
    facebookProfile: null,
    authProvider: AuthProvider.EMAIL,
    emailVerified: false,
    phoneVerified: false,
    adminVerified: false,
    dateOfBirth: null,
    preferredLanguage: 'bn',
    googleId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const findManyMock = jest.fn();
    repository = {
      findAll: findManyMock,
      findMany: findManyMock,
      count: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembersService,
        {
          provide: MembersRepository,
          useValue: repository,
        },
      ],
    }).compile();

    service = module.get<MembersService>(MembersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getProfile', () => {
    it('should return sanitized member profile without password', async () => {
      repository.findById.mockResolvedValue(mockMember);

      const profile = await service.getProfile(mockMember.id);

      expect(repository.findById).toHaveBeenCalledWith(mockMember.id);
      expect(profile.id).toBe(mockMember.id);
      expect(profile.email).toBe(mockMember.email);
      expect(profile.latitude).toBeNull();
      expect(profile.longitude).toBeNull();
      expect('password' in profile).toBe(false);
    });

    it('should normalize missing latitude and longitude on legacy records to null and preserve 0', async () => {
      repository.findById.mockResolvedValueOnce({
        ...mockMember,
        latitude: undefined as unknown as number | null,
        longitude: undefined as unknown as number | null,
      });

      const legacyProfile = await service.getProfile(mockMember.id);
      expect(legacyProfile.latitude).toBeNull();
      expect(legacyProfile.longitude).toBeNull();

      repository.findById.mockResolvedValueOnce({
        ...mockMember,
        latitude: 0,
        longitude: 0,
      });

      const zeroProfile = await service.getProfile(mockMember.id);
      expect(zeroProfile.latitude).toBe(0);
      expect(zeroProfile.longitude).toBe(0);
    });

    it('should throw NotFoundException if member does not exist', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.getProfile('missing_id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw UnauthorizedException if member is suspended', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        status: UserStatus.SUSPENDED,
      });

      await expect(service.getProfile(mockMember.id)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('updateProfile', () => {
    it('should update allowed profile fields and return sanitized member', async () => {
      repository.findById.mockResolvedValue(mockMember);
      const updatedMember: Member = {
        ...mockMember,
        fullName: 'Updated Name',
        village: 'Shavarchala',
        bloodGroup: BloodGroup.O_POSITIVE,
        bio: null,
      };
      repository.update.mockResolvedValue(updatedMember);

      const result = await service.updateProfile(mockMember.id, {
        fullName: '  Updated Name  ',
        village: '  Shavarchala ',
        bloodGroup: BloodGroup.O_POSITIVE,
        bio: '   ',
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        fullName: 'Updated Name',
        village: 'Shavarchala',
        bloodGroup: BloodGroup.O_POSITIVE,
        bio: null,
      });
      expect(result.fullName).toBe('Updated Name');
      expect(result.village).toBe('Shavarchala');
      expect('password' in result).toBe(false);
    });

    it('should skip repository update when payload has no fields', async () => {
      repository.findById.mockResolvedValue(mockMember);

      const result = await service.updateProfile(mockMember.id, {});

      expect(repository.update).not.toHaveBeenCalled();
      expect(result.id).toBe(mockMember.id);
      expect('password' in result).toBe(false);
    });

    it('should safely handle null values in nullable profile fields without throwing', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        fatherName: null,
        bio: null,
      });

      const result = await service.updateProfile(mockMember.id, {
        fatherName: null as unknown as string,
        bio: null as unknown as string,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        fatherName: null,
        bio: null,
      });
      expect(result.id).toBe(mockMember.id);
    });

    it('should update dateOfBirth and support dob alias', async () => {
      const birthDate = new Date('1998-08-20T00:00:00.000Z');
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        dateOfBirth: birthDate,
      });

      const result = await service.updateProfile(mockMember.id, {
        dob: birthDate,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        dateOfBirth: birthDate,
      });
      expect(result.dateOfBirth).toEqual(birthDate);
    });

    it('should update preferredLanguage independently and normalize case', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        preferredLanguage: 'en',
      });

      const result = await service.updateProfile(mockMember.id, {
        preferredLanguage: 'EN' as unknown as 'en',
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        preferredLanguage: 'en',
      });
      expect(result.preferredLanguage).toBe('en');
    });

    it('should reject invalid preferredLanguage values', async () => {
      repository.findById.mockResolvedValue(mockMember);

      await expect(
        service.updateProfile(mockMember.id, {
          preferredLanguage: 'fr' as unknown as 'en',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should default missing preferredLanguage on legacy member records to bn', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        preferredLanguage: undefined as unknown as string,
      });

      const profile = await service.getProfile(mockMember.id);

      expect(profile.preferredLanguage).toBe('bn');
    });

    it('should throw BadRequestException if trimmed fullName is shorter than 2 characters', async () => {
      repository.findById.mockResolvedValue(mockMember);

      await expect(
        service.updateProfile(mockMember.id, { fullName: '  A ' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if member does not exist', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(
        service.updateProfile('missing_id', { fullName: 'Someone' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException if member is suspended', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        status: UserStatus.SUSPENDED,
      });

      await expect(
        service.updateProfile(mockMember.id, { fullName: 'Someone' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('findAll', () => {
    it('should return paginated sanitized members with metadata and apply filters', async () => {
      repository.findAll.mockResolvedValue([mockMember]);
      repository.count.mockResolvedValue(1);

      const result = await service.findAll({
        page: 2,
        limit: 5,
        role: Role.USER,
        status: UserStatus.ACTIVE,
        emailVerified: false,
        adminVerified: true,
        searchTerm: 'Test',
        sortOrder: 'asc',
      });

      expect(repository.findMany).toHaveBeenCalledWith({
        where: {
          role: Role.USER,
          status: UserStatus.ACTIVE,
          emailVerified: false,
          adminVerified: true,
          OR: [
            { fullName: { contains: 'Test', mode: 'insensitive' } },
            { email: { contains: 'Test', mode: 'insensitive' } },
            { phoneNumber: { contains: 'Test', mode: 'insensitive' } },
            { village: { contains: 'Test', mode: 'insensitive' } },
            { profession: { contains: 'Test', mode: 'insensitive' } },
            { currentLocation: { contains: 'Test', mode: 'insensitive' } },
          ],
        },
        orderBy: [{ createdAt: 'asc' }],
        skip: 5,
        take: 5,
      });
      expect(result.members).toHaveLength(1);
      expect('password' in result.members[0]).toBe(false);
      expect(result.meta).toEqual({
        total: 1,
        page: 2,
        limit: 5,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('should support QueryBuilder searchTerm and default sortOrder by createdAt desc', async () => {
      repository.findAll.mockResolvedValue([mockMember]);
      repository.count.mockResolvedValue(10);

      const result = await service.findAll({
        searchTerm: 'john',
        page: 1,
        limit: 10,
      });

      expect(repository.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { fullName: { contains: 'john', mode: 'insensitive' } },
            { email: { contains: 'john', mode: 'insensitive' } },
            { phoneNumber: { contains: 'john', mode: 'insensitive' } },
            { village: { contains: 'john', mode: 'insensitive' } },
            { profession: { contains: 'john', mode: 'insensitive' } },
            { currentLocation: { contains: 'john', mode: 'insensitive' } },
          ],
        },
        orderBy: [{ createdAt: 'desc' }],
        skip: 0,
        take: 10,
      });
      expect(result.meta.totalPages).toBe(1);
    });
  });

  describe('findOne', () => {
    it('should return a sanitized member by ObjectId', async () => {
      repository.findById.mockResolvedValue(mockMember);

      const result = await service.findOne(mockMember.id);

      expect(repository.findById).toHaveBeenCalledWith(mockMember.id);
      expect(result.id).toBe(mockMember.id);
      expect(result.latitude).toBeNull();
      expect(result.longitude).toBeNull();
      expect('password' in result).toBe(false);
    });

    it('should throw BadRequestException for invalid ObjectId', async () => {
      await expect(service.findOne('not-an-object-id')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException if member does not exist', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.findOne('64a1b2c3d4e5f67890123457')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateMember', () => {
    const actorId = '64a1b2c3d4e5f67890123499';

    it('should update admin and profile fields and return sanitized member', async () => {
      repository.findById.mockResolvedValue(mockMember);
      const updatedMember: Member = {
        ...mockMember,
        fullName: 'Updated Admin Target',
        role: Role.MODERATOR,
        status: UserStatus.SUSPENDED,
        emailVerified: true,
        phoneVerified: true,
        adminVerified: true,
      };
      repository.update.mockResolvedValue(updatedMember);

      const result = await service.updateMember(
        mockMember.id,
        {
          fullName: ' Updated Admin Target ',
          role: Role.MODERATOR,
          status: UserStatus.SUSPENDED,
          emailVerified: true,
          phoneVerified: true,
          adminVerified: true,
        },
        actorId,
      );

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        fullName: 'Updated Admin Target',
        role: Role.MODERATOR,
        status: UserStatus.SUSPENDED,
        emailVerified: true,
        phoneVerified: true,
        adminVerified: true,
      });
      expect(result.role).toBe(Role.MODERATOR);
      expect('password' in result).toBe(false);
    });

    it('should set adminVerified to false when disabled', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        adminVerified: true,
      });
      repository.update.mockResolvedValue({
        ...mockMember,
        adminVerified: false,
      });

      const result = await service.updateMember(
        mockMember.id,
        { adminVerified: false },
        actorId,
      );

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        adminVerified: false,
      });
      expect(result.adminVerified).toBe(false);
    });

    it('should safely handle null values when updating member via admin API', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        profession: null,
      });

      const result = await service.updateMember(
        mockMember.id,
        {
          profession: null as unknown as string,
        },
        actorId,
      );

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        profession: null,
      });
      expect(result.id).toBe(mockMember.id);
    });

    it('should prevent changing own role or suspending own account', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        role: Role.ADMIN,
      });

      await expect(
        service.updateMember(mockMember.id, { role: Role.USER }, mockMember.id),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateMember(
          mockMember.id,
          { status: UserStatus.SUSPENDED },
          mockMember.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('toggleBlockMember', () => {
    const actorId = '64a1b2c3d4e5f67890123499';

    it('should block an active member by setting status to SUSPENDED', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        status: UserStatus.ACTIVE,
      });
      repository.update.mockResolvedValue({
        ...mockMember,
        status: UserStatus.SUSPENDED,
      });

      const result = await service.toggleBlockMember(mockMember.id, actorId);

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        status: UserStatus.SUSPENDED,
      });
      expect(result.status).toBe(UserStatus.SUSPENDED);
      expect('password' in result).toBe(false);
    });

    it('should unblock a suspended member by setting status to ACTIVE', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        status: UserStatus.SUSPENDED,
      });
      repository.update.mockResolvedValue({
        ...mockMember,
        status: UserStatus.ACTIVE,
      });

      const result = await service.toggleBlockMember(mockMember.id, actorId);

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        status: UserStatus.ACTIVE,
      });
      expect(result.status).toBe(UserStatus.ACTIVE);
    });

    it('should throw BadRequestException if admin tries to block themselves', async () => {
      repository.findById.mockResolvedValue(mockMember);

      await expect(
        service.toggleBlockMember(mockMember.id, mockMember.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteMember', () => {
    const actorId = '64a1b2c3d4e5f67890123499';

    it('should delete member and return sanitized deleted record', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.delete.mockResolvedValue(mockMember);

      const result = await service.deleteMember(mockMember.id, actorId);

      expect(repository.delete).toHaveBeenCalledWith(mockMember.id);
      expect(result.id).toBe(mockMember.id);
      expect('password' in result).toBe(false);
    });

    it('should throw BadRequestException if admin tries to delete themselves', async () => {
      repository.findById.mockResolvedValue(mockMember);

      await expect(
        service.deleteMember(mockMember.id, mockMember.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('preferredLanguage DTO validation', () => {
    const validationPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it('should normalize case-insensitive bn/en in UpdateProfileDto and UpdateMemberDto', async () => {
      const profileDto = (await validationPipe.transform(
        { preferredLanguage: ' EN ' },
        { type: 'body', metatype: UpdateProfileDto },
      )) as UpdateProfileDto;
      expect(profileDto.preferredLanguage).toBe('en');

      const memberDto = (await validationPipe.transform(
        { preferredLanguage: 'BN' },
        { type: 'body', metatype: UpdateMemberDto },
      )) as UpdateMemberDto;
      expect(memberDto.preferredLanguage).toBe('bn');
    });

    it('should reject values other than bn or en with 400 BadRequestException', async () => {
      await expect(
        validationPipe.transform(
          { preferredLanguage: 'fr' },
          { type: 'body', metatype: UpdateProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        validationPipe.transform(
          { preferredLanguage: null },
          { type: 'body', metatype: UpdateMemberDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('location coordinates handling and validation', () => {
    const validationPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it('should set latitude and longitude together on updateProfile', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        currentLocation: 'Dhaka, Bangladesh',
        latitude: 23.8103,
        longitude: 90.4125,
      });

      const result = await service.updateProfile(mockMember.id, {
        currentLocation: 'Dhaka, Bangladesh',
        latitude: 23.8103,
        longitude: 90.4125,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        currentLocation: 'Dhaka, Bangladesh',
        latitude: 23.8103,
        longitude: 90.4125,
      });
      expect(result.latitude).toBe(23.8103);
      expect(result.longitude).toBe(90.4125);
    });

    it('should allow setting 0 coordinates on updateProfile', async () => {
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        latitude: 0,
        longitude: 0,
      });

      const result = await service.updateProfile(mockMember.id, {
        latitude: 0,
        longitude: 0,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        latitude: 0,
        longitude: 0,
      });
      expect(result.latitude).toBe(0);
      expect(result.longitude).toBe(0);
    });

    it('should clear latitude and longitude when both are set to null', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        latitude: 23.8103,
        longitude: 90.4125,
      });
      repository.update.mockResolvedValue({
        ...mockMember,
        latitude: null,
        longitude: null,
      });

      const result = await service.updateProfile(mockMember.id, {
        latitude: null,
        longitude: null,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        latitude: null,
        longitude: null,
      });
      expect(result.latitude).toBeNull();
      expect(result.longitude).toBeNull();
    });

    it('should allow updating one coordinate when the other is already paired on the member', async () => {
      repository.findById.mockResolvedValue({
        ...mockMember,
        latitude: 23.8103,
        longitude: 90.4125,
      });
      repository.update.mockResolvedValue({
        ...mockMember,
        latitude: 24.0,
        longitude: 90.4125,
      });

      const result = await service.updateProfile(mockMember.id, {
        latitude: 24.0,
      });

      expect(repository.update).toHaveBeenCalledWith(mockMember.id, {
        latitude: 24.0,
      });
      expect(result.latitude).toBe(24.0);
      expect(result.longitude).toBe(90.4125);
    });

    it('should throw BadRequestException for partial or mismatched coordinate pairs', async () => {
      repository.findById.mockResolvedValue(mockMember);

      await expect(
        service.updateProfile(mockMember.id, { latitude: 23.8103 }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateProfile(mockMember.id, { longitude: 90.4125 }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateProfile(mockMember.id, {
          latitude: 23.8103,
          longitude: null,
        }),
      ).rejects.toThrow(BadRequestException);

      repository.findById.mockResolvedValue({
        ...mockMember,
        latitude: 23.8103,
        longitude: 90.4125,
      });

      await expect(
        service.updateProfile(mockMember.id, { latitude: null }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateProfile(mockMember.id, {
          latitude: 24.0,
          longitude: null,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should enforce pair consistency and coordinate updates in updateMember (admin)', async () => {
      const actorId = '64a1b2c3d4e5f67890123499';
      repository.findById.mockResolvedValue(mockMember);
      repository.update.mockResolvedValue({
        ...mockMember,
        latitude: 23.8103,
        longitude: 90.4125,
      });

      const updated = await service.updateMember(
        mockMember.id,
        { latitude: 23.8103, longitude: 90.4125 },
        actorId,
      );
      expect(updated.latitude).toBe(23.8103);
      expect(updated.longitude).toBe(90.4125);

      await expect(
        service.updateMember(mockMember.id, { latitude: 23.8103 }, actorId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate latitude and longitude via ValidationPipe on UpdateProfileDto and UpdateMemberDto', async () => {
      const validProfileDto = (await validationPipe.transform(
        {
          currentLocation: 'Dhaka, Bangladesh',
          latitude: 23.8103,
          longitude: 90.4125,
        },
        { type: 'body', metatype: UpdateProfileDto },
      )) as UpdateProfileDto;
      expect(validProfileDto.latitude).toBe(23.8103);
      expect(validProfileDto.longitude).toBe(90.4125);

      const clearMemberDto = (await validationPipe.transform(
        { latitude: null, longitude: null },
        { type: 'body', metatype: UpdateMemberDto },
      )) as UpdateMemberDto;
      expect(clearMemberDto.latitude).toBeNull();
      expect(clearMemberDto.longitude).toBeNull();

      const boundaryDto = (await validationPipe.transform(
        { latitude: -90, longitude: 180 },
        { type: 'body', metatype: UpdateProfileDto },
      )) as UpdateProfileDto;
      expect(boundaryDto.latitude).toBe(-90);
      expect(boundaryDto.longitude).toBe(180);

      for (const invalidPayload of [
        { latitude: 90.1, longitude: 90 },
        { latitude: -90.1, longitude: 90 },
        { latitude: 23.8, longitude: 180.1 },
        { latitude: 23.8, longitude: -180.1 },
        { latitude: '23.8103', longitude: 90.4125 },
        { latitude: Number.NaN, longitude: 90.4125 },
        { latitude: Number.POSITIVE_INFINITY, longitude: 90.4125 },
      ]) {
        await expect(
          validationPipe.transform(invalidPayload, {
            type: 'body',
            metatype: UpdateProfileDto,
          }),
        ).rejects.toThrow(BadRequestException);
      }
    });
  });
});
