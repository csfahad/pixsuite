import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { RECENT_EDITS_LIMIT } from "@/lib/edits";
import { createEditSchema, toSavedEdit } from "@/lib/edits.server";
import { requestUserId } from "@/lib/request-user.server";
import { RequestError, requestErrorResponse } from "@/lib/request-error.server";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
    try {
        const userId = await requestUserId(request);
        const records = await prisma.edits.findMany({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            take: RECENT_EDITS_LIMIT,
        });
        return NextResponse.json(
            { edits: records.map(toSavedEdit) },
            { headers: noStore },
        );
    } catch (error) {
        return requestErrorResponse(error, "Recent edits fetch failed:");
    }
}

export async function POST(request: NextRequest) {
    try {
        const userId = await requestUserId(request);
        const parsed = createEditSchema.safeParse(
            await request.json().catch(() => null),
        );
        if (!parsed.success) throw new RequestError(400, "Invalid edit");
        const record = await prisma.edits.create({
            data: { userId, ...parsed.data, effects: [], history: [] },
        });
        return NextResponse.json(toSavedEdit(record), {
            status: 201,
            headers: noStore,
        });
    } catch (error) {
        return requestErrorResponse(error, "Recent edit create failed:");
    }
}
