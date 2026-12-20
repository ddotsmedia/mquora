import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';
import { IsIn, IsString, Matches } from 'class-validator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { UserThrottleGuard } from '../guards/user-throttle.guard';
import { NotificationsService } from './notifications.service';
import { SubscribePushDto, UnsubscribePushDto, SendTestNotificationDto } from './notifications.dto';
import { isAdminRole } from '../shared/roles';
import { getVapidKeys } from '../shared/vapid';

class PushTokenDto {
  // Expo push tokens look like ExponentPushToken[xxxx] or ExpoPushToken[xxxx].
  @IsString()
  @Matches(/^Expo(nent)?PushToken\[[^\]]+\]$/)
  token!: string;

  @IsIn(['ios', 'android'])
  platform!: 'ios' | 'android';
}

@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  // ── In-app notification endpoints ──────────────────────────────────────────

  @Get()
  @UseGuards(JwtAuthGuard)
  async list(@Req() req: Request, @Query('limit') limit?: string) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.list(userId, limit ? parseInt(limit, 10) : 50);
  }

  @Post('read-all')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async markAllRead(@Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.markAllRead(userId);
  }

  @Post(':id/read')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async markRead(@Param('id') id: string, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.markRead(userId, id);
  }

  // ── Push notification endpoints ─────────────────────────────────────────

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async subscribe(@Body() dto: SubscribePushDto, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.subscribeToPush(userId, dto);
  }

  @Post('unsubscribe')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async unsubscribe(@Body() dto: UnsubscribePushDto, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.unsubscribeFromPush(userId, dto);
  }

  // The public half of the push key. It is public by design; the browser needs it to subscribe.
  @Get('vapid-key')
  vapidKey() {
    return { key: getVapidKeys()?.publicKey ?? null };
  }

  @Get('preferences')
  async getPreferences(@Req() req: Request) {
    return this.notificationsService.getPreferences((req.user as Record<string, unknown>).id as string);
  }

  @Patch('preferences/:type')
  async setPreference(@Param('type') type: string, @Body() body: { enabled: boolean }, @Req() req: Request) {
    return this.notificationsService.setPreference((req.user as Record<string, unknown>).id as string, type, body?.enabled === true);
  }

  @Get('unread-count')
  @UseGuards(JwtAuthGuard)
  async unreadCount(@Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return { count: await this.notificationsService.unreadCount(userId) };
  }

  @Get('subscriptions')
  @UseGuards(JwtAuthGuard)
  async getSubscriptions(@Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.getUserSubscriptions(userId);
  }

  @Post('send-test')
  @UseGuards(JwtAuthGuard, UserThrottleGuard)
  @HttpCode(HttpStatus.OK)
  async sendTest(@Body() dto: SendTestNotificationDto, @Req() req: Request) {
    const requesterId = (req.user as Record<string, unknown>).id as string;
    const requesterRole = (req.user as Record<string, unknown>).role as string;

    // Only allow admins to send notifications to other users
    if (requesterId !== dto.userId && !isAdminRole(requesterRole)) {
      throw new ForbiddenException('You can only send notifications to yourself');
    }

    return this.notificationsService.sendTestNotification(dto);
  }

  @Post('push-tokens')
  @UseGuards(JwtAuthGuard, UserThrottleGuard)
  @HttpCode(HttpStatus.OK)
  async registerPushToken(@Body() dto: PushTokenDto, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.registerPushToken(userId, dto.token, dto.platform);
  }

  @Delete('push-tokens/:token')
  @UseGuards(JwtAuthGuard)
  async removePushToken(@Param('token') token: string, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.notificationsService.removePushToken(userId, token);
  }
}
