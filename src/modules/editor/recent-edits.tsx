"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { CircleAlert, ImageOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { SavedEdit } from "@/lib/edits";
import { buildEditUrl } from "./tools";
import { useMinute } from "./use-minute";
import { waitForImage } from "./wait-for-image";
import styles from "./editor.module.css";

interface RecentEditsProps {
    edits: SavedEdit[] | null;
    failed: boolean;
    activeId: string | null;
    disabled: boolean;
    onOpen: (edit: SavedEdit) => void;
    onRetry: () => void;
}

const relativeTime = new Intl.RelativeTimeFormat(undefined, {
    numeric: "auto",
});
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
];

function timeAgo(iso: string, now: number) {
    const date = new Date(iso);
    const seconds = Math.min(0, Math.round((date.getTime() - now) / 1000));
    if (!now || seconds < -7 * 86_400) return dateFormat.format(date);
    for (const [unit, size] of UNITS)
        if (-seconds >= size)
            return relativeTime.format(Math.round(seconds / size), unit);
    return "Just now";
}

function RecentThumb({ src }: { src: string }) {
    const [state, setState] = useState<"loading" | "waiting" | "broken">(
        "loading",
    );
    const [reloads, setReloads] = useState(0);

    useEffect(() => {
        if (state !== "waiting") return;
        const controller = new AbortController();
        waitForImage(src, {
            timeoutMs: 3 * 60_000,
            intervalMs: 8000,
            signal: controller.signal,
        })
            .then(async (result) => {
                if (result.status !== "ready") {
                    setState("broken");
                    return;
                }
                await result.response.blob().catch(() => undefined);
                setReloads((count) => count + 1);
                setState("loading");
            })
            .catch(() => undefined);
        return () => controller.abort();
    }, [state, src]);

    if (state === "broken") return <ImageOff size={20} aria-hidden />;
    if (state === "waiting") return null;
    return (
        <img
            key={reloads}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setState(reloads > 0 ? "broken" : "waiting")}
        />
    );
}

export default function RecentEdits({
    edits,
    failed,
    activeId,
    disabled,
    onOpen,
    onRetry,
}: RecentEditsProps) {
    const now = useMinute();

    if (!failed && edits?.length === 0) return null;

    return (
        <section
            className={styles.recents}
            aria-labelledby="recent-edits-title"
        >
            <div className={styles.recentsHead}>
                <h2 id="recent-edits-title">Recent edits</h2>
                {edits && edits.length > 0 && (
                    <p className={styles.hint}>Pick one to keep editing.</p>
                )}
            </div>

            {failed ? (
                <p className={styles.recentsError} role="alert">
                    <CircleAlert size={15} aria-hidden />
                    Your recent edits couldn’t load.
                    <button
                        type="button"
                        className={styles.linkButton}
                        onClick={onRetry}
                    >
                        Try again
                    </button>
                </p>
            ) : edits === null ? (
                <ul className={styles.recentGrid} aria-busy="true">
                    <li className="sr-only">Loading recent edits…</li>
                    {Array.from({ length: 4 }, (_, index) => (
                        <li
                            key={index}
                            className={styles.recentCard}
                            aria-hidden
                        >
                            <Skeleton className={styles.recentSkThumb} />
                            <Skeleton className={styles.recentSkName} />
                            <Skeleton className={styles.recentSkMeta} />
                        </li>
                    ))}
                </ul>
            ) : (
                <ul className={styles.recentGrid}>
                    {edits.map((edit) => {
                        const active = edit.id === activeId;
                        const count = edit.effects.length;
                        const thumb = buildEditUrl(edit.imageUrl, edit.effects);
                        return (
                            <li key={edit.id}>
                                <button
                                    type="button"
                                    className={styles.recentCard}
                                    aria-current={active ? "true" : undefined}
                                    disabled={disabled}
                                    onClick={() => {
                                        if (!active) onOpen(edit);
                                    }}
                                >
                                    <span
                                        className={`${styles.recentThumb} ${styles.checker}`}
                                    >
                                        <RecentThumb key={thumb} src={thumb} />
                                        {active && (
                                            <span
                                                className={styles.recentBadge}
                                            >
                                                Open
                                            </span>
                                        )}
                                    </span>
                                    <span
                                        className={styles.recentName}
                                        title={edit.fileName}
                                    >
                                        {edit.fileName}
                                    </span>
                                    <span className={styles.recentMeta}>
                                        {count === 0
                                            ? "Original"
                                            : `${count} ${count === 1 ? "edit" : "edits"}`}
                                        {" · "}
                                        <time dateTime={edit.updatedAt}>
                                            {timeAgo(edit.updatedAt, now)}
                                        </time>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
