import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { Audience, AudienceGuard, JwtAuthGuard, OptionalJwtAuthGuard, Roles } from "../auth/auth.guards";
import { RolesGuard } from "../auth/roles.guard";
import type { JwtPayload } from "../auth/jwt.strategy";
import { AuditService } from "../audit/audit.service";
import { BookingsService } from "./bookings.service";

@Controller("bookings")
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly auditService: AuditService,
  ) {}

  @Get("slots")
  slots() {
    return { slots: this.bookings.timeSlots() };
  }

  @Get("availability")
  async availability(@Query("date") date: string, @Query("time") time: string) {
    return { date, time, courts: await this.bookings.availability(date, time) };
  }

  @Get("day")
  day(@Query("date") date: string) {
    return this.bookings.dayOccupancy(date);
  }

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  create(
    @Req() req: Request & { user?: JwtPayload | null },
    @Body() body: { date: string; time: string; courtId: number; guestName?: string },
  ) {
    return this.bookings.create(req.user ?? null, body);
  }

  @Get("mine")
  @UseGuards(JwtAuthGuard, AudienceGuard)
  @Audience("member")
  mine(@Req() req: Request & { user: JwtPayload }) {
    return this.bookings.mine(req.user.sub);
  }

  @Post(":id/cancel")
  @UseGuards(JwtAuthGuard)
  cancel(@Req() req: Request & { user: JwtPayload }, @Param("id") id: string) {
    return this.bookings.cancel(req.user, id);
  }

  @Get("admin/overview")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  adminOverview() {
    return this.bookings.adminList();
  }

  @Get("admin/dashboard")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  dashboard() {
    return this.bookings.dashboard();
  }

  @Get("admin/search")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  search(
    @Query("phone") phone?: string,
    @Query("name") name?: string,
    @Query("date") date?: string,
    @Query("id") id?: string,
  ) {
    return this.bookings.search({ phone, name, date, id });
  }

  @Get("admin/today")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  today() {
    return this.bookings.todayBookings();
  }

  @Post("admin")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  adminCreate(@Req() req: Request & { user: JwtPayload }, @Body() body: Parameters<BookingsService["adminCreate"]>[1]) {
    return this.bookings.adminCreate(
      { id: req.user.sub, label: `+${req.user.dialCode} ${req.user.phone}` },
      body,
    );
  }

  @Patch("admin/:id")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  adminUpdate(
    @Req() req: Request & { user: JwtPayload },
    @Param("id") id: string,
    @Body() body: Parameters<BookingsService["adminUpdate"]>[2],
  ) {
    return this.bookings.adminUpdate({ id: req.user.sub, label: `+${req.user.dialCode} ${req.user.phone}` }, id, body);
  }

  @Get("admin/slots")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  listSlots() {
    return this.bookings.listBoldSlots();
  }

  @Post("admin/slots")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  upsertSlot(
    @Req() req: Request & { user: JwtPayload },
    @Body() body: { date: string; time: string; courtId: number; closed?: boolean },
  ) {
    return this.bookings.upsertBoldSlot(
      { id: req.user.sub, label: `+${req.user.dialCode} ${req.user.phone}` },
      body,
    );
  }

  @Get("admin/audit")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  auditLog() {
    return this.auditService.list("bold");
  }
}