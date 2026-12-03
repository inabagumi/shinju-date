import { createErrorResponse } from "@shinju-date/helpers";
import { logger } from "@shinju-date/logger";

import { fetchTalentIdByYouTubeChannelId } from "@/lib/data/talents";
import { getTalentCalendarPath } from "@/lib/talent-links";
import { isUUID } from "@/lib/uuid";

const redirectToTalentCalendar = (talentId: string): Response =>
  new Response(null, {
    headers: {
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
      Location: getTalentCalendarPath(talentId),
    },
    status: 308,
  });

/**
 * The old path of the calendar of a talent, which calendars already subscribed
 * to still read. It redirects to `/talents/[id].ics`.
 *
 * The ID is the ID of the talent now, and was the ID of a YouTube channel (the
 * slug of the channel) until October 2025, so the latter is turned into the ID
 * of the talent that has the channel. Whether the talent is shown is left to
 * the calendar it redirects to.
 */
export const GET = async (
  _req: Request,
  {
    params,
  }: Readonly<{
    params: Promise<{
      id: string;
    }>;
  }>
): Promise<Response> => {
  const { id } = await params;

  if (isUUID(id)) {
    return redirectToTalentCalendar(id);
  }

  let talentId: string | null;

  try {
    talentId = await fetchTalentIdByYouTubeChannelId(id);
  } catch (error) {
    logger.error("旧パスのカレンダーのタレントの取得に失敗しました", {
      error,
      youtubeChannelId: id,
    });

    return createErrorResponse("Internal Server Error", {
      status: 500,
    });
  }

  // Not the ID of a YouTube channel, or a channel that does not exist
  if (!talentId) {
    return createErrorResponse("Not Found", {
      status: 404,
    });
  }

  return redirectToTalentCalendar(talentId);
};
