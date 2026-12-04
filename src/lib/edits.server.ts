import { z } from "zod";
import type { edits } from "@prisma/client";
import { CREDIT_COSTS } from "./plans";
import type { SavedEdit } from "./edits";

const toolId = z.enum(Object.keys(CREDIT_COSTS) as [string, ...string[]]);

// Only originals uploaded by the editor, without transforms or extras.
function isUploadUrl(value: string) {
    try {
        const url = new URL(value);
        return (
            url.protocol === "https:" &&
            !url.search &&
            !url.hash &&
            url.pathname.includes("/pixsuite-uploads/")
        );
    } catch {
        return false;
    }
}

export const createEditSchema = z.object({
    imageUrl: z.string().max(2048).refine(isUploadUrl, "Invalid image URL"),
    fileName: z.string().trim().min(1).max(255),
});

export const updateEditSchema = z.object({
    effects: z
        .array(
            z.object({
                toolId,
                prompt: z.string().min(1).max(2000).optional(),
            }),
        )
        .max(Object.keys(CREDIT_COSTS).length)
        .refine(
            (effects) =>
                new Set(effects.map((effect) => effect.toolId)).size ===
                effects.length,
            "Duplicate edit",
        ),
    history: z
        .array(
            z.object({
                id: z.string().min(1).max(40),
                type: toolId,
                completedAt: z.number().int().positive(),
            }),
        )
        .max(5),
});

export const isObjectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export function toSavedEdit(record: edits): SavedEdit {
    return {
        id: record.id,
        imageUrl: record.imageUrl,
        fileName: record.fileName,
        effects: record.effects as unknown as SavedEdit["effects"],
        history: record.history as unknown as SavedEdit["history"],
        updatedAt: record.updatedAt.toISOString(),
    };
}
