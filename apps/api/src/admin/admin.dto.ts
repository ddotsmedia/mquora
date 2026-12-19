import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDefined, IsEnum, IsIn, IsISO8601, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { ContentStatus, UserRole } from '@prisma/client';

export class PageQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number = 20;
}

export class UsersQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsIn(['true', 'false']) pending?: string;
}

export class ContentQueryDto extends PageQueryDto {
  @IsOptional() @IsIn(['all', 'flagged']) filter?: 'all' | 'flagged';
  @IsOptional() @IsEnum(ContentStatus) status?: ContentStatus;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
}

export class ReportsQueryDto extends PageQueryDto {
  @IsOptional() @IsIn(['PENDING', 'UNDER_REVIEW', 'RESOLVED', 'ALL']) status?: string;
  @IsOptional() @IsString() @MaxLength(60) reason?: string;
  @IsOptional() @IsIn(['me', 'unassigned']) assignee?: string;
}

export class AssignDto {
  @IsOptional() @IsString() @MaxLength(40) assigneeId?: string | null;
}

export class BulkUsersDto {
  @IsArray() @IsString({ each: true }) ids!: string[];
  @IsIn(['BAN', 'UNBAN', 'VERIFY', 'APPROVE']) action!: 'BAN' | 'UNBAN' | 'VERIFY' | 'APPROVE';
  @IsOptional() @IsInt() @Min(0) @Max(3650) days?: number;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

export class BulkContentDto {
  @IsArray() @IsString({ each: true }) ids!: string[];
  @IsIn(['REMOVE', 'RESTORE']) action!: 'REMOVE' | 'RESTORE';
}

export class AuditQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(60) action?: string;
}

export class DaysQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(7) @Max(90) days?: number = 30;
}

export class BanDto {
  // 0 = permanent
  @IsInt() @Min(0) @Max(3650) days!: number;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

export class NoteDto {
  @IsString() @MaxLength(1000) note!: string;
}

export class WarnDto {
  @IsString() @MaxLength(500) reason!: string;
}

export class VerifyDto {
  @IsBoolean() verified!: boolean;
}

export class RoleDto {
  @IsEnum(UserRole) role!: UserRole;
}

export class FlagDto {
  @IsString() @Matches(/^[a-z0-9_.-]{1,64}$/) key!: string;
  @IsBoolean() enabled!: boolean;
}

export class ResolveDto {
  @IsIn(['DISMISS', 'REMOVE', 'WARN']) action!: 'DISMISS' | 'REMOVE' | 'WARN';
}

export class BulkActionDto {
  @IsArray() ids!: string[];
  @IsIn(['DISMISS', 'REMOVE', 'WARN']) action!: 'DISMISS' | 'REMOVE' | 'WARN';
}

// ---------- communities / tags / announcements ----------

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class CommunityCreateDto {
  @IsString() @MaxLength(80) name!: string;
  @IsString() @Matches(SLUG) @MaxLength(50) slug!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsBoolean() isPublic?: boolean;
  @IsOptional() @IsString() @MaxLength(40) parentId?: string;
}

export class CommunityUpdateDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}

export class SearchPageQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
}

export class TagCreateDto {
  @IsString() @MaxLength(50) name!: string;
  @IsString() @Matches(SLUG) @MaxLength(50) slug!: string;
}

export class TagUpdateDto {
  @IsString() @MaxLength(50) name!: string;
}

export class AnnouncementDto {
  @IsString() @MaxLength(120) title!: string;
  @IsString() @MaxLength(1000) body!: string;
  @IsOptional() @IsString() @Matches(/^\/[^\s]*$/) @MaxLength(200) link?: string;
  @IsIn(['ALL', 'STAFF', 'COMMUNITY']) audience!: 'ALL' | 'STAFF' | 'COMMUNITY';
  @IsOptional() @IsString() @MaxLength(40) communityId?: string;
  // Optional: deliver later (ISO 8601, at most 30 days ahead).
  @IsOptional() @IsISO8601() sendAt?: string;
}

export class SavedViewDto {
  @IsString() @MaxLength(40) name!: string;
  @IsString() @Matches(/^\/admin\/[^\s]*$/) @MaxLength(300) href!: string;
}

export class StaffNoteDto {
  @IsString() @MaxLength(500) text!: string;
}

export class BadgeCreateDto {
  @IsString() @MaxLength(60) name!: string;
  @IsOptional() @IsString() @MaxLength(200) description?: string;
}

export class BadgeUserDto {
  @IsString() @MaxLength(60) username!: string;
}

export class SettingDto {
  @IsString() @Matches(/^[a-zA-Z0-9_.-]{1,64}$/) key!: string;
  // boolean or whole number; the service checks it against the setting's type and range
  @IsDefined() value!: boolean | number;
}

export class DeleteUserDto {
  @IsBoolean() removeContent!: boolean;
}
