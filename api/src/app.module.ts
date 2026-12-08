import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { BookingsModule } from "./bookings/bookings.module";
import { ContentModule } from "./content/content.module";
import { CourtsModule } from "./courts/courts.module";
import { DbModule } from "./db/db.module";
import { HealthController } from "./health.controller";
import { SettingsModule } from "./settings/settings.module";
import { SocialGamesModule } from "./social-games/social-games.module";

@Module({
  imports: [
    DbModule,
    AuditModule,
    AuthModule,
    CourtsModule,
    BookingsModule,
    ContentModule,
    SettingsModule,
    AdminModule,
    SocialGamesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}