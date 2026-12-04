import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isObjectId, toSavedEdit, updateEditSchema } from "@/lib/edits.server";
import { requestUserId } from "@/lib/request-user.server";
import { RequestError, requestErrorResponse } from "@/lib/request-error.server";

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const userId = await requestUserId(request);
        const { id } = await params;
        if (!isObjectId(id)) throw new RequestError(404, "Edit not found");
        const parsed = updateEditSchema.safeParse(
            await request.json().catch(() => null),
        );
        if (!parsed.success) throw new RequestError(400, "Invalid edit");
        // Scoped to the owner, so other users' edits can't be changed.
        const { count } = await prisma.edits.updateMany({
            where: { id, userId },
            data: parsed.data,
        });
        if (!count) throw new RequestError(404, "Edit not found");
        const record = await prisma.edits.findUniqueOrThrow({ where: { id } });
        return NextResponse.json(toSavedEdit(record), {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (error) {
        return requestErrorResponse(error, "Recent edit update failed:");
    }
}
