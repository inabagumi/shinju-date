// @vitest-environment node
import type { logger } from "@shinju-date/logger";
import type { cacheTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTalent, createYouTubeChannel } from "@/test/factories";
import {
  failSupabase,
  seedSupabase,
  setupSupabase,
  supabaseRequests,
} from "@/test/supabase";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  logger: {
    debug: vi.fn<typeof logger.debug>(),
    error: vi.fn<typeof logger.error>(),
    info: vi.fn<typeof logger.info>(),
    warn: vi.fn<typeof logger.warn>(),
  },
}));

vi.mock(import("next/cache"), () => ({
  // A name of a profile or an object, which every overload of cacheLife takes
  cacheLife: vi.fn<(profile: string | object) => void>(),
  cacheTag: vi.fn<typeof cacheTag>(),
}));

vi.mock(import("@shinju-date/logger"), () => ({
  logger: mocks.logger,
}));

setupSupabase();

const talent = createTalent({ name: "朝霧ミオ" });
const retiredTalent = createTalent({ name: "風花リツ", status: "retired" });
const channel = createYouTubeChannel({ talent_id: talent.id });
const retiredChannel = createYouTubeChannel({ talent_id: retiredTalent.id });

const get = (id: string): Promise<Response> =>
  GET(new Request(`https://shinju.date/channels/${id}/videos.ics`), {
    params: Promise.resolve({ id }),
  });

describe("GET /channels/[id]/videos.ics", () => {
  beforeEach(async () => {
    vi.clearAllMocks();

    await seedSupabase({
      talents: [talent, retiredTalent],
      youtubeChannels: [channel, retiredChannel],
    });
  });

  it("redirects the ID of a talent to its calendar without querying", async () => {
    const response = await get(talent.id);

    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(`/talents/${talent.id}.ics`);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=86400, s-maxage=86400"
    );
    expect(supabaseRequests()).toStrictEqual([]);
  });

  it("redirects the ID of a YouTube channel to the calendar of its talent", async () => {
    const response = await get(channel.youtube_channel_id);
    const [request] = supabaseRequests("youtube_channels");

    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(`/talents/${talent.id}.ics`);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=86400, s-maxage=86400"
    );
    expect(request?.url.searchParams.get("youtube_channel_id")).toBe(
      `eq.${channel.youtube_channel_id}`
    );
  });

  it("leaves whether the talent is shown to the calendar it redirects to", async () => {
    const response = await get(retiredChannel.youtube_channel_id);

    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(
      `/talents/${retiredTalent.id}.ics`
    );
  });

  it("answers 404 for a YouTube channel that does not exist", async () => {
    const response = await get(`UC${"x".repeat(22)}`);

    expect(response.status).toBe(404);
    expect(response.headers.get("Location")).toBeNull();
  });

  it.each(["abc", "not-a-uuid", `${channel.youtube_channel_id}x`])(
    "answers 404 for IDs that are neither a talent nor a YouTube channel (%s)",
    async (id) => {
      const response = await get(id);

      expect(response.status).toBe(404);
      expect(supabaseRequests()).toStrictEqual([]);
    }
  );

  it("answers 500 without the error message when the channel cannot be fetched", async () => {
    failSupabase(
      "youtube_channels",
      'relation "youtube_channels" does not exist'
    );

    const response = await get(channel.youtube_channel_id);

    expect(response.status).toBe(500);
    await expect(response.text()).resolves.not.toContain("relation");
    expect(mocks.logger.error).toHaveBeenCalledOnce();
  });
});
