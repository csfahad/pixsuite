"use client";

import {
    useId,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent,
    type ReactNode,
    type SyntheticEvent,
} from "react";
import { ArrowLeftRight, Check, Columns2, ImageOff } from "lucide-react";
import { BrandMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { trackEvent } from "@/lib/analytics";
import { numberFormat } from "./tools";
import styles from "./editor.module.css";

export interface ImageSize {
    width: number;
    height: number;
}

interface CanvasEditorProps {
    originalImage: string | null;
    processedImage: string | null;
    editCount: number;
    isProcessing: boolean;
    sizes: Record<string, ImageSize>;
    onImageSize: (src: string, size: ImageSize) => void;
    emptyState: ReactNode;
    composer?: ReactNode;
    activity?: CanvasActivity | null;
}

export interface CanvasActivity {
    label: string;
    progress?: number;
}

const START_POSITION = 50;

function formatSize(size?: ImageSize) {
    return size
        ? `${numberFormat.format(size.width)} × ${numberFormat.format(size.height)}`
        : null;
}

function withRetry(src: string, attempt: number) {
    if (!attempt) return src;
    return `${src}${src.includes("?") ? "&" : "?"}_r=${attempt}`;
}

export default function CanvasEditor({
    originalImage,
    processedImage,
    editCount,
    isProcessing,
    sizes,
    onImageSize,
    emptyState,
    composer,
    activity,
}: CanvasEditorProps) {
    const rangeId = useId();
    const [comparing, setComparing] = useState(false);
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const [retry, setRetry] = useState({ src: "", attempt: 0 });

    const frameRef = useRef<HTMLDivElement>(null);
    const originalRef = useRef<HTMLDivElement>(null);
    const dividerRef = useRef<HTMLDivElement>(null);
    const handleRef = useRef<HTMLSpanElement>(null);
    const rangeRef = useRef<HTMLInputElement>(null);
    const position = useRef(START_POSITION);
    const activePointer = useRef<number | null>(null);

    const shownSrc = processedImage || originalImage;
    const hasEdit =
        !!originalImage && !!processedImage && processedImage !== originalImage;
    const showCompare = comparing && hasEdit;
    const failed =
        !!failedSrc &&
        (failedSrc === shownSrc ||
            (showCompare && failedSrc === originalImage));

    const source = (src: string) =>
        retry.src === src ? withRetry(src, retry.attempt) : src;

    const recordSize =
        (src: string) => (event: SyntheticEvent<HTMLImageElement>) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth && naturalHeight)
                onImageSize(src, {
                    width: naturalWidth,
                    height: naturalHeight,
                });
        };

    const moveDivider = (value: number) => {
        const next = Math.max(0, Math.min(100, value));
        position.current = next;
        if (originalRef.current)
            originalRef.current.style.clipPath = `inset(0 ${100 - next}% 0 0)`;
        if (dividerRef.current) dividerRef.current.style.left = `${next}%`;
        if (handleRef.current)
            handleRef.current.style.left = `clamp(20px, ${next}%, calc(100% - 20px))`;
        if (rangeRef.current) rangeRef.current.value = String(next);
    };

    const trackPointer = (event: PointerEvent<HTMLDivElement>) => {
        if (activePointer.current !== event.pointerId || !frameRef.current)
            return;
        const bounds = frameRef.current.getBoundingClientRect();
        moveDivider(((event.clientX - bounds.left) / bounds.width) * 100);
    };

    const startDrag = (event: PointerEvent<HTMLDivElement>) => {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            activePointer.current !== null
        )
            return;
        activePointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        rangeRef.current?.focus({ preventScroll: true });
        trackPointer(event);
    };

    const endDrag = (event: PointerEvent<HTMLDivElement>) => {
        if (activePointer.current !== event.pointerId) return;
        activePointer.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
        trackEvent("editor_comparison_adjusted", {
            position_percent: position.current,
            input: event.pointerType === "touch" ? "touch" : "mouse",
            original_image_url: originalImage,
            processed_image_url: processedImage,
        });
    };

    const toggleCompare = () => {
        trackEvent("editor_comparison_toggled", {
            enabled: !comparing,
            original_image_url: originalImage,
            processed_image_url: processedImage,
        });
        position.current = START_POSITION;
        setComparing(!comparing);
    };

    const retryImage = () => {
        if (!failedSrc) return;
        setRetry((current) => ({
            src: failedSrc,
            attempt: current.src === failedSrc ? current.attempt + 1 : 1,
        }));
        setFailedSrc(null);
    };

    const originalSize = originalImage ? sizes[originalImage] : undefined;
    const shownSize = shownSrc ? sizes[shownSrc] : undefined;
    const ratio = originalSize
        ? `${originalSize.width} / ${originalSize.height}`
        : "4 / 3";

    let dimensions: string | null = formatSize(shownSize);
    if (showCompare && originalSize && shownSize) {
        dimensions =
            formatSize(originalSize) === formatSize(shownSize)
                ? formatSize(shownSize)
                : `${formatSize(originalSize)} → ${formatSize(shownSize)}`;
    }

    // Stacked layouts size the stage to the photo instead of a fixed box.
    const fitSize =
        originalImage && !failed
            ? ((showCompare ? originalSize : shownSize) ?? originalSize)
            : undefined;

    let view: ReactNode;
    if (!originalImage || !shownSrc) {
        view = emptyState;
    } else if (failed) {
        view = (
            <div className={styles.viewport}>
                <div className={styles.imageError} role="alert">
                    <ImageOff size={22} aria-hidden />
                    <p>
                        {hasEdit
                            ? "The edited image couldn’t load."
                            : "This photo couldn’t load."}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        className={`${styles.button} ${styles.quietButton}`}
                        onClick={retryImage}
                    >
                        Try again
                    </Button>
                </div>
            </div>
        );
    } else if (showCompare && processedImage) {
        view = (
            <div className={styles.viewport}>
                <div
                    ref={frameRef}
                    className={`${styles.compare} ${styles.checker}`}
                    style={
                        {
                            "--ratio": ratio,
                            // Never larger than the single view shows it.
                            "--natural-w": originalSize
                                ? `${originalSize.width}px`
                                : undefined,
                        } as CSSProperties
                    }
                    onPointerDown={startDrag}
                    onPointerMove={trackPointer}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onLostPointerCapture={() => {
                        activePointer.current = null;
                    }}
                >
                    <div className={styles.compareMedia}>
                        <img
                            src={source(processedImage)}
                            alt="Edited photo"
                            className={styles.compareImage}
                            draggable={false}
                            onLoad={recordSize(processedImage)}
                            onError={() => setFailedSrc(processedImage)}
                        />
                        <div
                            ref={originalRef}
                            className={styles.compareOriginal}
                            style={{
                                clipPath: `inset(0 ${100 - START_POSITION}% 0 0)`,
                            }}
                        >
                            <img
                                src={source(originalImage)}
                                alt="Original photo"
                                className={styles.compareImage}
                                draggable={false}
                                onLoad={recordSize(originalImage)}
                                onError={() => setFailedSrc(originalImage)}
                            />
                        </div>
                    </div>
                    <div className={styles.compareLabels} aria-hidden>
                        <span>Original</span>
                        <span>
                            Edited
                            <Check size={11} />
                        </span>
                    </div>
                    <div
                        ref={dividerRef}
                        className={styles.divider}
                        style={{ left: `${START_POSITION}%` }}
                        aria-hidden
                    />
                    <span
                        ref={handleRef}
                        className={styles.dividerHandle}
                        style={{
                            left: `clamp(20px, ${START_POSITION}%, calc(100% - 20px))`,
                        }}
                        aria-hidden
                    >
                        <ArrowLeftRight size={17} />
                    </span>
                    <input
                        ref={rangeRef}
                        id={rangeId}
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        defaultValue={START_POSITION}
                        className={styles.compareRange}
                        aria-label="Compare original and edited photo"
                        onInput={(event) =>
                            moveDivider(Number(event.currentTarget.value))
                        }
                        onKeyUp={(event) => {
                            if (!event.key.startsWith("Arrow")) return;
                            trackEvent("editor_comparison_adjusted", {
                                position_percent: position.current,
                                input: "keyboard",
                                original_image_url: originalImage,
                                processed_image_url: processedImage,
                            });
                        }}
                    />
                </div>
            </div>
        );
    } else {
        view = (
            <div className={styles.viewport}>
                <img
                    key={shownSrc}
                    src={source(shownSrc)}
                    alt={hasEdit ? "Edited photo" : "Original photo"}
                    className={`${styles.image} ${styles.checker}`}
                    draggable={false}
                    fetchPriority="high"
                    onLoad={recordSize(shownSrc)}
                    onError={() => setFailedSrc(shownSrc)}
                />
            </div>
        );
    }

    return (
        <>
            <div className={styles.canvasToolbar}>
                <span className={styles.viewLabel}>
                    {!originalImage ? null : hasEdit ? (
                        <>
                            <strong>Edited</strong>
                            {editCount > 0 &&
                                ` · ${editCount} ${editCount === 1 ? "edit" : "edits"}`}
                        </>
                    ) : (
                        <strong>Original</strong>
                    )}
                </span>
                {hasEdit && !isProcessing && (
                    <button
                        type="button"
                        className={styles.toggle}
                        aria-pressed={showCompare}
                        aria-controls={showCompare ? rangeId : undefined}
                        onClick={toggleCompare}
                    >
                        <Columns2 size={14} aria-hidden />
                        Compare
                    </button>
                )}
            </div>

            <div
                className={styles.stage}
                aria-busy={isProcessing || !!activity}
                data-fit={fitSize ? "" : undefined}
                style={
                    fitSize
                        ? ({
                              "--stage-ratio": `${fitSize.width} / ${fitSize.height}`,
                          } as CSSProperties)
                        : undefined
                }
            >
                {view}
                {originalImage && activity && (
                    // Announced by the status bar; visual only here.
                    <div className={styles.activity} aria-hidden>
                        <div className={styles.activityCard}>
                            <span className={styles.activityLabel}>
                                <BrandMark width={16} height={16} />
                                {activity.label}
                            </span>
                            {activity.progress !== undefined && (
                                <span className={styles.activityProgress}>
                                    <Progress
                                        value={activity.progress}
                                        className={styles.meterTrack}
                                    />
                                    {Math.round(activity.progress)}%
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {composer}

            <div className={styles.canvasFooter}>
                <span>
                    {showCompare && !failed && (
                        <>
                            <ArrowLeftRight size={12} aria-hidden />
                            <span className={styles.finePointerOnly}>
                                Drag or use arrow keys to compare
                            </span>
                            <span className={styles.coarseOnly}>
                                Drag to compare
                            </span>
                        </>
                    )}
                </span>
                {originalImage && dimensions && (
                    <span className={styles.dimensions}>{dimensions}</span>
                )}
            </div>
        </>
    );
}
