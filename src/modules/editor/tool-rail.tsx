"use client";

import { Check, ChevronDown, Lock, X, Zap } from "lucide-react";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlanType } from "@/lib/plans";
import {
    TOOL_CATEGORIES,
    isToolLocked,
    numberFormat,
    type ToolItem,
} from "./tools";
import styles from "./editor.module.css";

interface ToolRailProps {
    plan: PlanType;
    /** Credits left for signed-in users; null hides, "loading" holds space. */
    balance: number | null | "loading";
    activeEffects: Set<string>;
    pendingToolId: string | null;
    disabled: boolean;
    collapsed: Set<string>;
    onToggleCategory: (label: string) => void;
    onSelect: (toolId: string) => void;
}

function ToolMeta({
    tool,
    locked,
    applied,
}: {
    tool: ToolItem;
    locked: boolean;
    applied: boolean;
}) {
    if (locked)
        return (
            <span className={styles.toolMeta}>
                <Lock size={12} aria-hidden />
                {tool.minPlan}
                <span className="sr-only"> plan required</span>
            </span>
        );
    if (applied)
        return (
            <span className={styles.toolMeta}>
                <span className={styles.toolApplied}>
                    <Check size={15} aria-hidden />
                    <span className="sr-only">Applied</span>
                </span>
                {/* Same width as the check, so hovering never reflows the row. */}
                <span className={styles.toolRemove} aria-hidden>
                    <X size={15} />
                </span>
            </span>
        );
    if (tool.credits === 0)
        return (
            <span className={`${styles.toolMeta} ${styles.free}`}>Free</span>
        );
    return (
        <span className={styles.toolMeta}>
            <Zap size={11} aria-hidden />
            {numberFormat.format(tool.credits)}
            <span className="sr-only"> credits</span>
        </span>
    );
}

export default function ToolRail({
    plan,
    balance,
    activeEffects,
    pendingToolId,
    disabled,
    collapsed,
    onToggleCategory,
    onSelect,
}: ToolRailProps) {
    return (
        <aside className={styles.tools} aria-labelledby="editor-tools-title">
            <div className={styles.railHeader}>
                <h2 id="editor-tools-title" className={styles.railTitle}>
                    Tools
                </h2>
                {balance === "loading" && (
                    <Skeleton className={styles.balanceSkeleton} />
                )}
                {typeof balance === "number" && (
                    <span className={styles.balance}>
                        <Zap size={12} aria-hidden />
                        {numberFormat.format(balance)}
                        <span className="sr-only"> credits left</span>
                    </span>
                )}
            </div>

            <TooltipProvider delayDuration={500} skipDelayDuration={300}>
                {TOOL_CATEGORIES.map((category) => {
                    const expanded = !collapsed.has(category.label);
                    const listId = `editor-tools-${category.title.toLowerCase()}`;
                    return (
                        <section
                            key={category.label}
                            className={styles.category}
                        >
                            <h3>
                                <button
                                    type="button"
                                    className={styles.categoryToggle}
                                    aria-expanded={expanded}
                                    aria-controls={listId}
                                    onClick={() =>
                                        onToggleCategory(category.label)
                                    }
                                >
                                    {category.title}
                                    <ChevronDown size={14} aria-hidden />
                                </button>
                            </h3>
                            {expanded && (
                                <div id={listId} className={styles.toolList}>
                                    {category.tools.map((tool) => {
                                        const applied = activeEffects.has(
                                            tool.id,
                                        );
                                        const locked = isToolLocked(tool, plan);
                                        const Icon = tool.icon;
                                        return (
                                            <Tooltip key={tool.id}>
                                                <TooltipTrigger asChild>
                                                    <button
                                                        type="button"
                                                        className={styles.tool}
                                                        disabled={disabled}
                                                        aria-pressed={
                                                            locked
                                                                ? undefined
                                                                : applied
                                                        }
                                                        aria-disabled={
                                                            locked || undefined
                                                        }
                                                        data-pending={
                                                            pendingToolId ===
                                                                tool.id ||
                                                            undefined
                                                        }
                                                        onClick={() =>
                                                            onSelect(tool.id)
                                                        }
                                                    >
                                                        <Icon
                                                            size={16}
                                                            className={
                                                                styles.toolIcon
                                                            }
                                                            aria-hidden
                                                        />
                                                        <span
                                                            className={
                                                                styles.toolLabel
                                                            }
                                                        >
                                                            {tool.label}
                                                        </span>
                                                        <ToolMeta
                                                            tool={tool}
                                                            locked={locked}
                                                            applied={applied}
                                                        />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent
                                                    side="right"
                                                    sideOffset={8}
                                                    className={styles.tooltip}
                                                >
                                                    <strong>
                                                        {tool.label}
                                                    </strong>
                                                    {locked
                                                        ? `Needs the ${tool.minPlan} plan or higher.`
                                                        : applied
                                                          ? "Applied. Select to remove it."
                                                          : tool.description}
                                                </TooltipContent>
                                            </Tooltip>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    );
                })}
            </TooltipProvider>
        </aside>
    );
}
