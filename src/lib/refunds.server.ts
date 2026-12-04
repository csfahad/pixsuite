import type { UserUsage } from "./usage.server";
import prisma from "./prisma";
import { RequestError } from "./request-error.server";
import { transaction } from "./transaction.server";
import { currentUserUsage, usageResponse, usageSelect } from "./usage.server";

const REFUND_WINDOW_MS = 10 * 60_000;

// The ImageKit step each paid tool appends to the end of the chain.
const TOOL_STEP: Record<string, string> = {
    "e-bgremove": "e-bgremove",
    "e-removedotbg": "e-removedotbg",
    "e-changebg": "e-changebg",
    "e-edit": "e-edit",
    "bg-genfill": "bg-genfill",
    "e-dropshadow": "e-dropshadow",
    "e-retouch": "e-retouch",
    "e-upscale": "e-upscale",
    "e-genvar": "e-genvar",
};

// Only this tool's ImageKit URL is ever fetched server-side (no SSRF).
export function refundableUrl(featureId: string, value: unknown) {
    const step = TOOL_STEP[featureId];
    if (!step || typeof value !== "string" || value.length > 4096) return null;
    try {
        const url = new URL(value);
        const keys = [...url.searchParams.keys()];
        const last = (url.searchParams.get("tr") ?? "").split(":").pop() ?? "";
        const ok =
            url.protocol === "https:" &&
            (url.hostname === "ik.imagekit.io" ||
                url.hostname.endsWith(".imagekit.io")) &&
            !url.username &&
            !url.password &&
            !url.port &&
            !url.hash &&
            url.pathname.includes("/pixsuite-uploads/") &&
            keys.length === 1 &&
            keys[0] === "tr" &&
            (last === step ||
                last.startsWith(`${step}-`) ||
                last.startsWith(`${step},`));
        return ok ? value : null;
    } catch {
        return null;
    }
}

export async function recordCharge(
    user: UserUsage,
    featureId: string,
    cost: number,
    imageUrl: string | null,
) {
    try {
        const charge = await prisma.credit_charges.create({
            data: {
                userId: user.id,
                featureId,
                cost,
                imageUrl,
                plan: user.plan,
                periodEnd: user.subscriptionExpiresAt,
            },
            select: { id: true },
        });
        return charge.id;
    } catch (error) {
        // The edit still proceeds; it just isn't refundable.
        console.error("Credit charge record failed:", error);
        return null;
    }
}

export async function transformationOutcome(url: string) {
    try {
        const response = await fetch(url, {
            headers: { Accept: "image/*" },
            cache: "no-store",
            redirect: "manual",
            signal: AbortSignal.timeout(10_000),
        });
        const type = response.headers.get("content-type") ?? "";
        await response.body?.cancel().catch(() => undefined);
        if (response.status >= 400) return "failed";
        if (response.ok && type.startsWith("image/")) return "ready";
        if (response.ok) return "processing";
        return "unknown";
    } catch {
        return "unknown";
    }
}

export async function refundCharge(userId: string, chargeId: string) {
    const charge = await prisma.credit_charges.findFirst({
        where: { id: chargeId, userId },
    });
    if (!charge) throw new RequestError(404, "Charge not found");
    if (charge.status !== "Charged")
        throw new RequestError(409, "These credits were already returned");
    if (!charge.imageUrl)
        throw new RequestError(400, "This edit isn’t eligible for a refund");
    if (Date.now() - charge.createdAt.getTime() > REFUND_WINDOW_MS)
        throw new RequestError(
            400,
            "The refund window for this edit has passed",
        );

    const outcome = await transformationOutcome(charge.imageUrl);
    if (outcome === "ready")
        throw new RequestError(409, "This edit was applied successfully");
    if (outcome === "processing")
        throw new RequestError(409, "This edit is still processing");
    if (outcome === "unknown")
        throw new RequestError(502, "The edit couldn’t be verified");

    return transaction(async (tx) => {
        const { count } = await tx.credit_charges.updateMany({
            where: { id: charge.id, status: "Charged" },
            data: { status: "Refunded", refundedAt: new Date() },
        });
        if (count !== 1)
            throw new RequestError(409, "These credits were already returned");
        const user = await currentUserUsage(userId, tx);
        const samePeriod =
            user.plan === charge.plan &&
            (user.subscriptionExpiresAt?.getTime() ?? null) ===
                (charge.periodEnd?.getTime() ?? null);
        // Throwing rolls back the status change above.
        if (!samePeriod)
            throw new RequestError(409, "Your billing period has changed");
        let updated = await tx.users.update({
            where: { id: userId },
            data: { creditsUsed: { decrement: charge.cost } },
            select: usageSelect,
        });
        if (updated.creditsUsed < 0)
            updated = await tx.users.update({
                where: { id: userId },
                data: { creditsUsed: 0 },
                select: usageSelect,
            });
        return { refunded: charge.cost, ...usageResponse(updated) };
    });
}
