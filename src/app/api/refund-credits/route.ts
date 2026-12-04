import { NextRequest, NextResponse } from "next/server";
import { isObjectId } from "@/lib/edits.server";
import { refundCharge } from "@/lib/refunds.server";
import { requestUserId } from "@/lib/request-user.server";
import { RequestError, requestErrorResponse } from "@/lib/request-error.server";

export async function POST(request: NextRequest) {
    try {
        const userId = await requestUserId(request);
        const body = await request.json().catch(() => null);
        if (typeof body?.chargeId !== "string" || !isObjectId(body.chargeId))
            throw new RequestError(400, "Invalid chargeId");
        return NextResponse.json(await refundCharge(userId, body.chargeId), {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (error) {
        return requestErrorResponse(error, "Credit refund failed:");
    }
}
