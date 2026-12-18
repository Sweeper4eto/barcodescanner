import { NextResponse } from "next/server";
import { requireStoreManagerOrOwner } from "@/lib/client-owner";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import { teamUserHoursSummary } from "@/lib/schedule-month-hours";

/** Worked / projected hours this month + previous-month history (edit sheet). */
export async function GET(request: Request) {
  let owner;
  try {
    owner = await requireStoreManagerOrOwner();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED" || message === "PAYMENT_REQUIRED") {
      return NextResponse.json(
        { error: apiT(request, "errors.unauthorized") },
        { status: 401 },
      );
    }
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const userId =
    new URL(request.url).searchParams.get("userId")?.trim() ?? "";
  if (!userId) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const target = await db.user.findFirst({
    where: {
      id: userId,
      clientId: owner.clientId,
      role: "USER",
    },
    select: { id: true },
  });
  if (!target) {
    return NextResponse.json(
      { error: apiT(request, "errors.userNotFound") },
      { status: 404 },
    );
  }

  const summary = await teamUserHoursSummary(owner.clientId, target.id);
  return NextResponse.json({
    userId: target.id,
    hoursThisMonthMin: summary.hoursWorkedMin,
    hoursProjectedThisMonthMin: summary.hoursProjectedMin,
    history: summary.history,
  });
}
