import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AdminService } from './admin.service';

// Sends announcements that admins scheduled for later. Checks once a minute.
@Injectable()
export class AnnouncementSchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private admin: AdminService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = true;
      this.admin
        .publishDueAnnouncements()
        .catch((err) => console.error('Scheduled announcement failed', err))
        .finally(() => { this.running = false; });
    }, 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
