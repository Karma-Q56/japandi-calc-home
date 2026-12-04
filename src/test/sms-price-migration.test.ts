import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COST_PER_SEGMENT_CENTS } from "@/domain/campaigns";

const sql = readFileSync("db/migrations/0045_sms_price_45_dev.sql", "utf8");
const code = sql.replace(/--.*$/gm, "");

describe("0045 SMS price of 45 cents", () => {
  it("matches the price the app shows", () => {
    expect(COST_PER_SEGMENT_CENTS).toBe(45);
    expect(code).not.toMatch(/\b35\b/);
    expect(code.match(/\* 45\b/g)?.length).toBe(4);
  });

  it("keeps every function security definer with a locked search path, revoked from public and granted to the app", () => {
    for (const name of ["create_campaign", "finish_message_send", "settle_campaign"]) {
      expect(code).toMatch(new RegExp(`create or replace function ${name}\\(`));
      expect(code).toMatch(new RegExp(`revoke all on function ${name}\\([^)]*\\) from public`));
      expect(code).toMatch(new RegExp(`grant execute on function ${name}\\([^)]*\\) to app_user`));
    }
    expect(code.match(/security definer set search_path = public, pg_temp/g)?.length).toBe(3);
    expect(code).not.toMatch(/to public/i);
  });
});
