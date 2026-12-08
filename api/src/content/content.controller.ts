import { Body, Controller, Get, Post, Put, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { Audience, AudienceGuard, JwtAuthGuard, Roles } from "../auth/auth.guards";
import { RolesGuard } from "../auth/roles.guard";
import type { JwtPayload } from "../auth/jwt.strategy";
import { ContentService } from "./content.service";

@Controller("content")
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Get("site")
  site() {
    return this.content.getSite();
  }

  @Get("site/draft")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  siteDraft() {
    return this.content.getSiteDraft();
  }

  @Put("site/draft")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  putSiteDraft(@Req() req: Request & { user: JwtPayload }, @Body() body: unknown) {
    return this.content.putSiteDraft(
      { id: req.user.sub, label: `+${req.user.dialCode} ${req.user.phone}` },
      body,
    );
  }

  @Post("site/publish")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  publishSite(@Req() req: Request & { user: JwtPayload }) {
    return this.content.publishSite({ id: req.user.sub, label: `+${req.user.dialCode} ${req.user.phone}` });
  }

  @Put("site")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  putSite(@Body() body: unknown) {
    return this.content.putSite(body);
  }

  @Get("facility")
  facility() {
    return this.content.getFacility();
  }

  @Put("facility")
  @UseGuards(JwtAuthGuard, AudienceGuard, RolesGuard)
  @Audience("staff")
  @Roles("admin")
  putFacility(@Body() body: unknown) {
    return this.content.putFacility(body);
  }
}

@Controller()
export class CatalogController {
  constructor(private readonly content: ContentService) {}

  @Get("events")
  events() {
    return this.content.listEvents();
  }

  @Get("news")
  news() {
    return this.content.listNews();
  }
}