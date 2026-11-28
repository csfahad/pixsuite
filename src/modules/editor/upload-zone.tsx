"use client";

import { useState, type DragEvent } from "react";
import { CircleAlert, ImagePlus, Upload } from "lucide-react";
import Link from "@/components/navigation-link";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { UploadSource, UsageData } from "./use-upload-access";
import styles from "./editor.module.css";

interface UploadZoneProps {
    usage: UsageData | null;
    canStartUpload: boolean;
    checking: boolean;
    isUploading: boolean;
    uploadProgress: number | null;
    uploadingName: string | null;
    usageError: string | null;
    uploadError: string | null;
    onFiles: (files: File[], source: UploadSource) => void;
    onChoose: () => void;
    onRetryUsage: () => void;
}

/** Empty canvas. The whole stage accepts a dropped photo. */
export default function UploadZone({
    usage,
    canStartUpload,
    checking,
    isUploading,
    uploadProgress,
    uploadingName,
    usageError,
    uploadError,
    onFiles,
    onChoose,
    onRetryUsage,
}: UploadZoneProps) {
    const [dragging, setDragging] = useState(false);
    const error = uploadError || usageError;
    const limitReached = !!usage && !usage.canUpload;

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (!dragging) setDragging(true);
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setDragging(false);
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setDragging(false);
        onFiles(Array.from(event.dataTransfer.files), "drag_drop");
    };

    if (isUploading)
        return (
            <div className={styles.dropzone}>
                <div className={styles.dropzoneBody}>
                    <span className={styles.dropzoneIcon} aria-hidden>
                        <Upload size={22} />
                    </span>
                    <h2 className={styles.dropzoneTitle}>Uploading photo…</h2>
                    {uploadingName && (
                        <p
                            className={`${styles.dropzoneText} ${styles.uploadName}`}
                            title={uploadingName}
                        >
                            {uploadingName}
                        </p>
                    )}
                    <div className={styles.uploadMeter}>
                        <Progress
                            value={uploadProgress ?? 0}
                            className={styles.meterTrack}
                            aria-label="Upload progress"
                        />
                        <span className={styles.uploadPercent}>
                            {uploadProgress === null
                                ? "Preparing upload…"
                                : `${uploadProgress}%`}
                        </span>
                    </div>
                </div>
            </div>
        );

    return (
        <div
            className={styles.dropzone}
            data-dragging={dragging || undefined}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            <div className={styles.dropzoneBody}>
                <span className={styles.dropzoneIcon} aria-hidden>
                    {dragging ? <Upload size={22} /> : <ImagePlus size={22} />}
                </span>
                <h2 className={styles.dropzoneTitle}>
                    {dragging ? "Drop to upload" : "Start with a photo"}
                </h2>
                <p className={styles.dropzoneText}>
                    <span className={styles.finePointerOnly}>
                        Drag a photo onto the canvas, or choose one from your
                        device.
                    </span>
                    <span className={styles.coarseOnly}>
                        Choose a photo from your device to start editing.
                    </span>
                </p>
                <Button
                    type="button"
                    className={`${styles.button} ${styles.dropzoneAction}`}
                    disabled={!canStartUpload}
                    aria-busy={checking}
                    onClick={onChoose}
                >
                    <ImagePlus aria-hidden />
                    {checking ? "Checking access…" : "Choose photo"}
                </Button>
                <p className={styles.dropzoneMeta}>
                    JPG, PNG or WEBP up to 10 MB
                    {usage &&
                        !limitReached &&
                        ` · ${usage.uploadCount} of ${usage.uploadLimit} uploads used`}
                </p>
                {limitReached && !error && (
                    <p className={styles.dropzoneAlert}>
                        You’ve used all {usage.uploadLimit} uploads this month.
                        <Link href="/#pricing" className={styles.linkButton}>
                            View plans
                        </Link>
                    </p>
                )}
                {error && (
                    <div className={styles.dropzoneAlert} role="alert">
                        <p>
                            <CircleAlert
                                size={14}
                                aria-hidden
                                className={styles.alertIcon}
                            />
                            {error}
                        </p>
                        {usageError && (
                            <button
                                type="button"
                                className={styles.linkButton}
                                onClick={onRetryUsage}
                            >
                                Retry access check
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
