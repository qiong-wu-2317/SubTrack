import { internalErrorResponse, validationErrorResponse } from "@/server/errors";
import { UpcomingQuerySchema } from "@/server/schemas";
import { getUpcoming } from "@/server/services/upcoming";

// The window starts today (BR-5, BR-7), so never serve a cached result.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const parsed = UpcomingQuerySchema.safeParse({ days: params.get("days") ?? undefined });
  if (!parsed.success) return validationErrorResponse(parsed.error);

  try {
    const upcoming = await getUpcoming({ days: parsed.data.days, now: new Date() });
    return Response.json({ upcoming });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
