import { Injectable } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { DbService } from "../db/db.service";

@Injectable()
export class ContentService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
  ) {}

  async getSite() {
    const { rows } = await this.db.query<{ published_payload: unknown }>(
      `SELECT published_payload FROM site_content WHERE id = 1`,
    );
    const payload = rows[0]?.published_payload;
    if (payload && typeof payload === "object" && Object.keys(payload as object).length > 0) {
      return payload;
    }
    const legacy = await this.db.query<{ payload: unknown }>(`SELECT payload FROM site_content WHERE id = 1`);
    return legacy.rows[0]?.payload ?? {};
  }

  async getSiteDraft() {
    const { rows } = await this.db.query<{ draft_payload: unknown }>(`SELECT draft_payload FROM site_content WHERE id = 1`);
    return rows[0]?.draft_payload ?? {};
  }

  async putSiteDraft(actor: { id: string; label: string }, payload: unknown) {
    await this.db.query(`UPDATE site_content SET draft_payload = $1::jsonb WHERE id = 1`, [JSON.stringify(payload)]);
    await this.audit.log({
      system: "bold",
      actorId: actor.id,
      actorLabel: actor.label,
      action: "save_draft",
      entityType: "site_content",
    });
    return payload;
  }

  async publishSite(actor: { id: string; label: string }) {
    await this.db.query(`UPDATE site_content SET published_payload = draft_payload WHERE id = 1`);
    await this.audit.log({
      system: "bold",
      actorId: actor.id,
      actorLabel: actor.label,
      action: "publish",
      entityType: "site_content",
    });
    return this.getSite();
  }

  /** Legacy direct publish (writes both draft and published) */
  async putSite(payload: unknown) {
    await this.db.query(
      `UPDATE site_content SET payload = $1::jsonb, draft_payload = $1::jsonb, published_payload = $1::jsonb WHERE id = 1`,
      [JSON.stringify(payload)],
    );
    return payload;
  }

  async getFacility() {
    const { rows } = await this.db.query<{ published_payload: unknown }>(
      `SELECT published_payload FROM facility_content WHERE id = 1`,
    );
    const payload = rows[0]?.published_payload;
    if (payload && typeof payload === "object" && Object.keys(payload as object).length > 0) {
      return payload;
    }
    const legacy = await this.db.query<{ payload: unknown }>(`SELECT payload FROM facility_content WHERE id = 1`);
    return legacy.rows[0]?.payload ?? {};
  }

  async putFacility(payload: unknown) {
    await this.db.query(
      `UPDATE facility_content SET payload = $1::jsonb, draft_payload = $1::jsonb, published_payload = $1::jsonb WHERE id = 1`,
      [JSON.stringify(payload)],
    );
    return payload;
  }

  async listEvents() {
    const { rows } = await this.db.query<{ id: string; payload: unknown }>(
      `SELECT id, payload FROM content_catalog WHERE kind = 'event' ORDER BY id`,
    );
    return rows.map((r) => ({ id: r.id, ...((r.payload as object) ?? {}) }));
  }

  async listNews() {
    const { rows } = await this.db.query<{ id: string; payload: unknown }>(
      `SELECT id, payload FROM content_catalog WHERE kind = 'news' ORDER BY id`,
    );
    return rows.map((r) => ({ id: r.id, ...((r.payload as object) ?? {}) }));
  }
}