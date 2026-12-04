import {
    Copy,
    Crop,
    Expand,
    Scaling,
    ScanFace,
    Scissors,
    ScissorsLineDashed,
    Sparkles,
    Sun,
    Wallpaper,
    WandSparkles,
    type LucideIcon,
} from "lucide-react";
import {
    CREDIT_COSTS,
    FEATURE_MIN_PLAN,
    isPlanAtLeast,
    type PlanType,
} from "@/lib/plans";

export interface ToolPrompt {
    label: string;
    placeholder: string;
}

export interface ToolItem {
    id: string;
    name: string;
    label: string;
    icon: LucideIcon;
    description: string;
    prompt?: ToolPrompt;
    credits: number;
    minPlan?: PlanType;
}

export interface ToolCategory {
    /** Stable analytics label. Display copy lives in `title`. */
    label: string;
    title: string;
    tools: ToolItem[];
}

export const TOOL_CATEGORIES: ToolCategory[] = [
    {
        label: "AI Transform",
        title: "Transform",
        tools: [
            {
                id: "e-bgremove",
                name: "Remove Background",
                label: "Remove background",
                icon: Scissors,
                description: "Remove background with AI",
                credits: CREDIT_COSTS["e-bgremove"],
            },
            {
                id: "e-removedotbg",
                name: "Remove BG (Pro)",
                label: "HQ background removal",
                icon: ScissorsLineDashed,
                description: "High-quality background removal",
                credits: CREDIT_COSTS["e-removedotbg"],
                minPlan: FEATURE_MIN_PLAN["e-removedotbg"],
            },
            {
                id: "e-changebg",
                name: "Change Background",
                label: "Change background",
                icon: Wallpaper,
                description: "Replace background with AI",
                prompt: {
                    label: "Describe the new background",
                    placeholder: "A sunlit beach at golden hour",
                },
                credits: CREDIT_COSTS["e-changebg"],
            },
            {
                id: "e-edit",
                name: "AI Edit",
                label: "AI edit",
                icon: WandSparkles,
                description: "Edit image with text prompts",
                prompt: {
                    label: "Describe the edit",
                    placeholder: "Make the jacket dark green",
                },
                credits: CREDIT_COSTS["e-edit"],
            },
            {
                id: "bg-genfill",
                name: "Generative Fill",
                label: "Generative fill",
                icon: Expand,
                description: "Fill empty areas with AI",
                prompt: {
                    label: "Describe what fills the new space",
                    placeholder: "Continue the wooden floor and white wall",
                },
                credits: CREDIT_COSTS["bg-genfill"],
            },
        ],
    },
    {
        label: "Enhance",
        title: "Enhance",
        tools: [
            {
                id: "e-dropshadow",
                name: "AI Drop Shadow",
                label: "Drop shadow",
                icon: Sun,
                description: "Add realistic shadows",
                credits: CREDIT_COSTS["e-dropshadow"],
            },
            {
                id: "e-retouch",
                name: "AI Retouch",
                label: "Retouch",
                icon: Sparkles,
                description: "Enhance and retouch image",
                credits: CREDIT_COSTS["e-retouch"],
            },
            {
                id: "e-upscale",
                name: "AI Upscale 2x",
                label: "Upscale 2×",
                icon: Scaling,
                description: "Upscale image quality",
                credits: CREDIT_COSTS["e-upscale"],
            },
            {
                id: "e-genvar",
                name: "Generate Variations",
                label: "Generate variations",
                icon: Copy,
                description: "Create image variations",
                // ImageKit's e-genvar takes no prompt, so this tool applies directly.
                credits: CREDIT_COSTS["e-genvar"],
            },
        ],
    },
    {
        label: "Crop & Resize",
        title: "Crop",
        tools: [
            {
                id: "e-crop-face",
                name: "Face Crop",
                label: "Face crop",
                icon: ScanFace,
                description: "Smart face-focused cropping",
                credits: CREDIT_COSTS["e-crop-face"],
            },
            {
                id: "e-crop-smart",
                name: "Smart Crop",
                label: "Smart crop",
                icon: Crop,
                description: "AI-powered intelligent cropping",
                credits: CREDIT_COSTS["e-crop-smart"],
            },
        ],
    },
];

export const TOOLS_BY_ID = new Map<string, ToolItem>(
    TOOL_CATEGORIES.flatMap((category) =>
        category.tools.map((tool) => [tool.id, tool] as const),
    ),
);

export function isToolLocked(tool: ToolItem, plan: PlanType): boolean {
    return !!tool.minPlan && !isPlanAtLeast(plan, tool.minPlan);
}

export function getImageKitTransform(toolId: string, prompt?: string): string {
    const transforms: Record<string, string> = {
        "e-bgremove": "e-bgremove",
        "e-removedotbg": "e-removedotbg",
        "e-changebg": prompt
            ? `e-changebg-prompt-${encodeURIComponent(prompt)}`
            : "e-changebg",
        "e-edit": prompt
            ? `e-edit-prompt-${encodeURIComponent(prompt)}`
            : "e-edit",
        "bg-genfill": prompt
            ? `bg-genfill-prompt-${encodeURIComponent(prompt)},w-1000,h-1000,cm-pad_resize`
            : "bg-genfill,w-1000,h-1000,cm-pad_resize",
        "e-dropshadow": "e-dropshadow",
        "e-retouch": "e-retouch",
        "e-upscale": "e-upscale",
        "e-genvar": "e-genvar",
        "e-crop-face": "w-200,h-200,fo-face",
        "e-crop-smart": "w-400,h-400,fo-auto",
    };

    return transforms[toolId] || "";
}

// Same chain the editor builds, so reopened edits hit ImageKit's cache.
export function buildEditUrl(
    imageUrl: string,
    effects: { toolId: string; prompt?: string }[],
): string {
    if (!effects.length) return imageUrl;
    return `${imageUrl}?tr=${effects
        .map((effect) => getImageKitTransform(effect.toolId, effect.prompt))
        .join(":")}`;
}

export const numberFormat = new Intl.NumberFormat("en-IN");
