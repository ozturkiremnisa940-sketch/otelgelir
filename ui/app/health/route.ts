import { NextResponse } from "next/server";
import { getHealthStatus } from "@/service/shared/health";
import { logger } from "@/service/shared/logger";

export const dynamic = "force-static";

export async function GET() {
  const payload = getHealthStatus();
  logger.info({ route: "/health", status: payload.status }, "Health check completed");
  return NextResponse.json(payload, { status: 200 });
}
