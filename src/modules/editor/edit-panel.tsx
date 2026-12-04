"use client";

import { ArrowRight, Check, ImageUp, Trash2, X } from "lucide-react";
import Link from "@/components/navigation-link";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { ImageSize } from "./canvas-editor";
import { TOOLS_BY_ID, numberFormat } from "./tools";
import type { UsageData } from "./use-upload-access";
import { useMinute } from "./use-minute";
import styles from "./editor.module.css";

export interface StackEntry {
    id: string;
    prompt?: string;
}

export interface HistoryEntry {
    id: string;
    type: string;
    completedAt: number;
}

interface EditPanelProps {
    image: string | null;
    fileName: string | null;
    imageSize?: ImageSize;
    stack: StackEntry[];
    history: HistoryEntry[];
    busy: boolean;
    canReplace: boolean;
    usage: UsageData | null;
    usageLoading: boolean;
    isAuthenticated: boolean;
    onReplace: () => void;
    onRemovePhoto: () => void;
    onRemoveEffect: (toolId: string) => void;
}

const timeFormat = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
});

function formatCompleted(completedAt: number, now: number) {
    const date = new Date(completedAt);
    return now && date.toDateString() !== new Date(now).toDateString()
        ? dayFormat.format(date)
        : timeFormat.format(date);
}

function Meter({
    label,
    used,
    limit,
}: {
    label: string;
    used: number;
    limit: number;
}) {
    const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
    return (
        <div className={styles.meter}>
            <div className={styles.meterLabel}>
                <span>{label}</span>
                <span>
                    <strong>{numberFormat.format(used)}</strong> /{" "}
                    {numberFormat.format(limit)}
                </span>
            </div>
            <Progress
                value={percent}
                className={styles.meterTrack}
                data-full={used >= limit || undefined}
                aria-label={`${label}: ${numberFormat.format(used)} of ${numberFormat.format(limit)} used`}
            />
        </div>
    );
}

export default function EditPanel({
    image,
    fileName,
    imageSize,
    stack,
    history,
    busy,
    canReplace,
    usage,
    usageLoading,
    isAuthenticated,
    onReplace,
    onRemovePhoto,
    onRemoveEffect,
}: EditPanelProps) {
    const now = useMinute();
    const plan = usage?.plan ?? "Free";
    const paidCredits = !!usage && usage.creditLimit > 0;

    return (
        <aside className={styles.edits} aria-label="Photo and edits">
            <section
                className={styles.section}
                aria-labelledby="editor-photo-title"
            >
                <h2 id="editor-photo-title" className={styles.sectionHead}>
                    Photo
                </h2>
                {image ? (
                    <>
                        <div className={styles.photo}>
                            <div
                                className={`${styles.thumb} ${styles.checker}`}
                            >
                                <img src={image} alt="" draggable={false} />
                            </div>
                            <div className={styles.photoText}>
                                <p
                                    className={styles.photoName}
                                    title={fileName ?? undefined}
                                >
                                    {fileName ?? "Uploaded photo"}
                                </p>
                                <p className={styles.photoMeta}>
                                    {imageSize
                                        ? `${numberFormat.format(imageSize.width)} × ${numberFormat.format(imageSize.height)}`
                                        : "Original"}
                                </p>
                            </div>
                        </div>
                        <div className={styles.photoActions}>
                            <Button
                                type="button"
                                variant="outline"
                                className={`${styles.button} ${styles.quietButton}`}
                                disabled={!canReplace}
                                onClick={onReplace}
                            >
                                <ImageUp aria-hidden />
                                Replace
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                className={`${styles.button} ${styles.quietButton}`}
                                disabled={busy}
                                onClick={onRemovePhoto}
                            >
                                <Trash2 aria-hidden />
                                Remove
                            </Button>
                        </div>
                    </>
                ) : (
                    <p className={styles.hint}>
                        Your photo appears here once it’s uploaded. The original
                        is never changed.
                    </p>
                )}
            </section>

            <section
                className={styles.section}
                aria-labelledby="editor-stack-title"
            >
                <h2 id="editor-stack-title" className={styles.sectionHead}>
                    Edit stack
                    {stack.length > 0 && (
                        <span className={styles.count}>
                            {stack.length}
                            <span className="sr-only"> applied</span>
                        </span>
                    )}
                </h2>
                {stack.length > 0 ? (
                    <ol className={styles.stack}>
                        {stack.map((entry, index) => {
                            const tool = TOOLS_BY_ID.get(entry.id);
                            const label = tool?.label ?? entry.id;
                            return (
                                <li key={entry.id} className={styles.stackItem}>
                                    <span
                                        className={styles.stackIndex}
                                        aria-hidden
                                    >
                                        {index + 1}
                                    </span>
                                    <span className={styles.stackText}>
                                        {label}
                                        {entry.prompt && (
                                            <span
                                                className={styles.stackPrompt}
                                                title={entry.prompt}
                                            >
                                                “{entry.prompt}”
                                            </span>
                                        )}
                                    </span>
                                    <button
                                        type="button"
                                        className={styles.iconButton}
                                        aria-label={`Remove ${label}`}
                                        disabled={busy}
                                        onClick={() => onRemoveEffect(entry.id)}
                                    >
                                        <X size={15} aria-hidden />
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className={styles.hint}>
                        Edits stack in the order you apply them. Remove one to
                        rebuild the photo without it.
                    </p>
                )}
            </section>

            {history.length > 0 && (
                <section
                    className={styles.section}
                    aria-labelledby="editor-history-title"
                >
                    <h2
                        id="editor-history-title"
                        className={styles.sectionHead}
                    >
                        Recent
                    </h2>
                    <ul className={styles.history}>
                        {history.map((entry) => {
                            const tool = TOOLS_BY_ID.get(entry.type);
                            return (
                                <li
                                    key={entry.id}
                                    className={styles.historyItem}
                                >
                                    <span>
                                        <Check size={13} aria-hidden />
                                        {tool?.label ?? entry.type}
                                    </span>
                                    <time
                                        dateTime={new Date(
                                            entry.completedAt,
                                        ).toISOString()}
                                    >
                                        {formatCompleted(
                                            entry.completedAt,
                                            now,
                                        )}
                                    </time>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {!usage && usageLoading && (
                <section
                    className={styles.plan}
                    aria-label="Plan usage"
                    aria-busy="true"
                >
                    <Skeleton className={styles.planSkeleton} />
                    <Skeleton className={styles.meterSkeleton} />
                    <Skeleton className={styles.meterSkeleton} />
                </section>
            )}
            {usage && (
                <section className={styles.plan} aria-label="Plan usage">
                    <div className={styles.planRow}>
                        <span>{plan} plan</span>
                        {plan !== "Pro" && (
                            <Link href="/#pricing" className={styles.planLink}>
                                View plans
                                <ArrowRight size={13} aria-hidden />
                            </Link>
                        )}
                    </div>
                    <Meter
                        label="Uploads"
                        used={usage.uploadCount}
                        limit={usage.uploadLimit}
                    />
                    {paidCredits && (
                        <Meter
                            label="AI credits"
                            used={usage.creditLimit - usage.creditsRemaining}
                            limit={usage.creditLimit}
                        />
                    )}
                    {!paidCredits && (
                        <p className={styles.hint}>
                            {isAuthenticated
                                ? "AI tools use credits from a paid plan. Crops are free."
                                : "Sign in and choose a plan to use AI tools. Crops are free."}
                        </p>
                    )}
                </section>
            )}
        </aside>
    );
}
