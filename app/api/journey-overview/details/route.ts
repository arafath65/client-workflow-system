import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { loadJourneyDetails } from "@/app/journey-overview/journey-actions";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const denied = await authorizeBusinessApi("/api/journey-overview/details", "GET");
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const kind = params.get("kind");
  const rawId = params.get("id") ?? "";
  const id = Number(rawId);
  if ((kind !== "enquiry" && kind !== "direct") || !/^[1-9]\d{0,9}$/.test(rawId) || id > 2147483647) {
    return Response.json({ message: "Invalid journey." }, { status: 400, headers });
  }

  try {
    const actor = await getBusinessActor();
    if (!actor) return Response.json({ message: "Sign in to continue." }, { status: 401, headers });
    const data = await loadJourneyDetails(kind, id, actor);
    if (!data) return Response.json({ message: "Journey not found." }, { status: 404, headers });
    return Response.json(data, { headers });
  } catch (error) {
    console.error("Journey details request failed:", error);
    return Response.json({ message: "Could not load this journey. Please try again." }, { status: 500, headers });
  }
}
