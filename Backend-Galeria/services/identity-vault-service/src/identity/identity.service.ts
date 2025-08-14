import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Identity } from './entities/identity.entity';
import { CreateIdentityDto } from './dto/create-identity.dto';
import {UpdateIdentityDto} from './dto/update-identity.dto';
import { EncryptionService } from '../encryption/encryption.service';

@Injectable()
export class IdentityService {
  constructor(
    @InjectRepository(Identity)
    private readonly identityRepository: Repository<Identity>,
    private readonly encryptionService: EncryptionService,
  ) {}

// Método create corregido - solo la parte problemática

async create(createIdentityDto: CreateIdentityDto, requestedBy: string) {
  const { userReference, email, fullName, address, phone, billingInfo } = createIdentityDto;

  // Check if identity already exists
  const existingIdentity = await this.identityRepository.findOne({
    where: { userReference },
  });

  if (existingIdentity) {
    throw new ConflictException('Identity already exists for this user');
  }

  // Check if email is already used (by hash)
  const emailHash = this.encryptionService.hash(email.toLowerCase());
  const existingEmail = await this.identityRepository.findOne({
    where: { emailHash },
  });

  if (existingEmail) {
    throw new ConflictException('Email already registered');
  }

  const identity = new Identity();
  identity.userReference = userReference;
  identity.encryptedEmail = this.encryptionService.encrypt(email.toLowerCase());
  identity.encryptedFullName = fullName ? this.encryptionService.encrypt(fullName) : '';
  identity.encryptedAddress = address ? this.encryptionService.encrypt(address) : '';
  identity.encryptedPhone = phone ? this.encryptionService.encrypt(phone) : '';
  identity.encryptedBillingInfo = billingInfo ? this.encryptionService.encrypt(billingInfo) : '';
  identity.emailHash = emailHash;
  identity.fullNameHash = fullName ? this.encryptionService.hash(fullName.toLowerCase()) : '';
  identity.accessLog = [{
    timestamp: new Date(),
    accessType: 'CREATE',
    requestedBy,
  }];
  identity.dataRetentionExpiry = new Date(Date.now() + 7 * 365 * 24 * 60 * 60 * 1000);
  identity.isActive = true;

  // Save the identity to database
  const savedIdentity = await this.identityRepository.save(identity);
  
  // Log access
  await this.logAccess(savedIdentity.id, 'CREATE', requestedBy);

  return {
    id: savedIdentity.id,
    userReference: savedIdentity.userReference,
    createdAt: savedIdentity.createdAt,
  };
}

  async findByUserReference(userReference: string, requestedBy: string) {
    const identity = await this.identityRepository.findOne({
      where: { userReference, isActive: true },
    });

    if (!identity) {
      throw new NotFoundException('Identity not found');
    }

    // Log access
    await this.logAccess(identity.id, 'READ', requestedBy);

    // Return decrypted data
    return {
      id: identity.id,
      userReference: identity.userReference,
      email: this.encryptionService.decrypt(identity.encryptedEmail),
      fullName: identity.encryptedFullName ? this.encryptionService.decrypt(identity.encryptedFullName) : null,
      address: identity.encryptedAddress ? this.encryptionService.decrypt(identity.encryptedAddress) : null,
      phone: identity.encryptedPhone ? this.encryptionService.decrypt(identity.encryptedPhone) : null,
      billingInfo: identity.encryptedBillingInfo ? this.encryptionService.decrypt(identity.encryptedBillingInfo) : null,
      createdAt: identity.createdAt,
      updatedAt: identity.updatedAt,
    };
  }

  async update(userReference: string, updateIdentityDto: UpdateIdentityDto, requestedBy: string) {
    const identity = await this.identityRepository.findOne({
      where: { userReference, isActive: true },
    });

    if (!identity) {
      throw new NotFoundException('Identity not found');
    }

    const { email, fullName, address, phone, billingInfo } = updateIdentityDto;

    // Check if new email is already used (if email is being updated)
    if (email) {
      const newEmailHash = this.encryptionService.hash(email.toLowerCase());
      if (newEmailHash !== identity.emailHash) {
        const existingEmail = await this.identityRepository.findOne({
          where: { emailHash: newEmailHash },
        });

        if (existingEmail) {
          throw new ConflictException('Email already registered');
        }

        identity.encryptedEmail = this.encryptionService.encrypt(email.toLowerCase());
        identity.emailHash = newEmailHash;
      }
    }

    // Update other fields if provided
    if (fullName !== undefined) {
      identity.encryptedFullName = fullName ? this.encryptionService.encrypt(fullName) as string : '';
      identity.fullNameHash = fullName ? this.encryptionService.hash(fullName.toLowerCase()) as string : '';
    }

    if (address !== undefined) {
      identity.encryptedAddress = address ? this.encryptionService.encrypt(address) as string : '';
    }

    if (phone !== undefined) {
      identity.encryptedPhone = phone ? this.encryptionService.encrypt(phone) as string : '';
    }

    if (billingInfo !== undefined) {
      identity.encryptedBillingInfo = billingInfo ? this.encryptionService.encrypt(billingInfo) as string : '';
    } else {
      identity.encryptedBillingInfo = '';
    }

    const updatedIdentity = await this.identityRepository.save(identity);

    // Log access
    await this.logAccess(identity.id, 'UPDATE', requestedBy);

    return {
      id: updatedIdentity.id,
      userReference: updatedIdentity.userReference,
      updatedAt: updatedIdentity.updatedAt,
    };
  }

  async verifyEmailOwnership(email: string): Promise<string | null> {
    const emailHash = this.encryptionService.hash(email.toLowerCase());
    const identity = await this.identityRepository.findOne({
      where: { emailHash, isActive: true },
    });

    return identity ? identity.userReference : null;
  }

  async deactivate(userReference: string, requestedBy: string) {
    const identity = await this.identityRepository.findOne({
      where: { userReference },
    });

    if (!identity) {
      throw new NotFoundException('Identity not found');
    }

    identity.isActive = false;
    await this.identityRepository.save(identity);

    // Log access
    await this.logAccess(identity.id, 'DEACTIVATE', requestedBy);

    return { message: 'Identity deactivated successfully' };
  }

  async getAccessLog(userReference: string, requestedBy: string) {
    // Only allow admin or the user themselves to view access logs
    if (requestedBy !== userReference && !requestedBy.includes('admin')) {
      throw new ForbiddenException('Access denied');
    }

    const identity = await this.identityRepository.findOne({
      where: { userReference, isActive: true },
      select: ['accessLog'],
    });

    if (!identity) {
      throw new NotFoundException('Identity not found');
    }

    return identity.accessLog;
  }

  private async logAccess(identityId: string, accessType: string, requestedBy: string) {
    await this.identityRepository
      .createQueryBuilder()
      .update(Identity)
      .set({
        accessLog: () => `accessLog || '[{"timestamp": "${new Date().toISOString()}", "accessType": "${accessType}", "requestedBy": "${requestedBy}"}]'::jsonb`,
      })
      .where('id = :id', { id: identityId })
      .execute();
  }
}