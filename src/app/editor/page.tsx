"use client";

import { Suspense, useRef, useState } from "react";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { Check, CircleAlert, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand/logo";
import { useRouter } from "next/navigation";
import PaymentModal from "@/components/modals/payment-modal";
import { Progress } from "@/components/ui/progress";
import { trackEvent } from "@/lib/analytics";
import { CREDIT_COSTS, type PlanType } from "@/lib/plans";
import home from "@/modules/home/home.module.css";
import CanvasEditor, {
    type CanvasActivity,
    type ImageSize,
} from "@/modules/editor/canvas-editor";
import EditPanel, { type HistoryEntry } from "@/modules/editor/edit-panel";
import ExportMenu from "@/modules/editor/export-menu";
import PromptComposer from "@/modules/editor/prompt-composer";
import ToolRail from "@/modules/editor/tool-rail";
import {
    TOOLS_BY_ID,
    getImageKitTransform,
    isToolLocked,
} from "@/modules/editor/tools";
import {
    withExportFormat,
    type ExportFormat,
} from "@/modules/editor/export-format";
import UpgradeFromQuery from "@/modules/editor/upgrade-from-query";
import UploadZone from "@/modules/editor/upload-zone";
import {
    useUploadAccess,
    type UploadedFile,
} from "@/modules/editor/use-upload-access";
import styles from "@/modules/editor/editor.module.css";

type JobStatus = "idle" | "queued" | "processing" | "completed" | "error";

interface ProcessingJob {
    id: string;
    type: string;
    status: JobStatus;
    progress: number;
    result?: string;
}

// Lowercase the first letter for mid-sentence use, keeping acronyms ("AI edit").
function inSentence(label: string) {
    return /^[A-Z]{2}/.test(label)
        ? label
        : label.charAt(0).toLowerCase() + label.slice(1);
}

function splitFileName(name: string | null) {
    if (!name) return null;
    const dot = name.lastIndexOf(".");
    return dot > 0
        ? { stem: name.slice(0, dot), extension: name.slice(dot) }
        : { stem: name, extension: "" };
}

export default function Editor() {
    const router = useRouter();

    const [uploadedImage, setUploadedImage] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    const [processedImage, setProcessedImage] = useState<string | null>(null);
    const [processedImageHQ, setProcessedImageHQ] = useState<string | null>(
        null,
    );
    const [isApplying, setIsApplying] = useState(false);
    const operationInFlight = useRef(false);
    const exportInFlight = useRef(false);
    const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
        null,
    );
    const [currentJob, setCurrentJob] = useState<ProcessingJob | null>(null);
    const [editHistory, setEditHistory] = useState<HistoryEntry[]>([]);
    const [activeEffects, setActiveEffects] = useState<Set<string>>(new Set());
    const [effectPrompts, setEffectPrompts] = useState<Record<string, string>>(
        {},
    );
    const [promptText, setPromptText] = useState<string>("");
    const [showPromptInput, setShowPromptInput] = useState<boolean>(false);
    const [promptToolId, setPromptToolId] = useState<string | null>(null);
    const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(
        new Set(),
    );
    const [sizes, setSizes] = useState<Record<string, ImageSize>>({});
    // Bumped on every change to the photo or its edit stack, so an Undo
    // offered for one change can't overwrite a later one.
    const revision = useRef(0);
    const fileInput = useRef<HTMLInputElement>(null);

    const isProcessing =
        isApplying ||
        currentJob?.status === "processing" ||
        currentJob?.status === "queued";

    const handleImageUpload = ({ url, name }: UploadedFile) => {
        trackEvent("editor_image_loaded", {
            image_url: url,
            plan: userPlan,
        });
        revision.current++;
        setUploadedImage(url);
        setFileName(name);
        setProcessedImage(null);
        setProcessedImageHQ(null);
        setCurrentJob(null);
        setActiveEffects(new Set());
        setEffectPrompts({});
        setShowPromptInput(false);
        setPromptToolId(null);
    };

    const upload = useUploadAccess({
        onUploaded: handleImageUpload,
        busy: isProcessing || exportingFormat !== null,
    });
    const { isAuthenticated, usage, setUsage } = upload;
    const userPlan = (usage?.plan ?? "Free") as PlanType;

    const viewPlans = {
        label: "View plans",
        onClick: () => router.push("/#pricing"),
    };

    const openPicker = () => fileInput.current?.click();

    const recordSize = (src: string, size: ImageSize) =>
        setSizes((current) => {
            const known = current[src];
            if (known?.width === size.width && known?.height === size.height)
                return current;
            return { ...current, [src]: size };
        });

    const clearImage = () => {
        if (!uploadedImage) return;
        trackEvent("image_cleared", { image_url: uploadedImage });
        const snapshot = {
            uploadedImage,
            fileName,
            processedImage,
            processedImageHQ,
            currentJob,
            activeEffects,
            effectPrompts,
        };
        const rev = ++revision.current;
        setUploadedImage("");
        setFileName(null);
        setProcessedImage(null);
        setProcessedImageHQ(null);
        setCurrentJob(null);
        setActiveEffects(new Set());
        setEffectPrompts({});
        setShowPromptInput(false);
        setPromptToolId(null);
        toast("Photo removed", {
            action: {
                label: "Undo",
                onClick: () => {
                    if (revision.current !== rev) return;
                    revision.current++;
                    setUploadedImage(snapshot.uploadedImage);
                    setFileName(snapshot.fileName);
                    setProcessedImage(snapshot.processedImage);
                    setProcessedImageHQ(snapshot.processedImageHQ);
                    setCurrentJob(snapshot.currentJob);
                    setActiveEffects(snapshot.activeEffects);
                    setEffectPrompts(snapshot.effectPrompts);
                },
            },
        });
    };

    const handlePromptSubmit = async () => {
        if (!promptText.trim() || !promptToolId) return;
        trackEvent("editor_prompt_submitted", {
            tool_id: promptToolId,
            plan: userPlan,
            prompt: promptText,
            image_url: uploadedImage,
            active_effects: Array.from(activeEffects),
        });
        await applyEffect(promptToolId, promptText);
        setShowPromptInput(false);
        setPromptText("");
        setPromptToolId(null);
    };

    const cancelPrompt = () => {
        trackEvent("editor_prompt_cancelled", {
            tool_id: promptToolId,
            prompt: promptText,
        });
        setShowPromptInput(false);
        setPromptToolId(null);
    };

    const deductCredits = async (featureId: string): Promise<boolean> => {
        const creditCost = CREDIT_COSTS[featureId];

        if (creditCost === 0) return true;

        if (!isAuthenticated) {
            trackEvent("editor_tool_blocked", {
                tool_id: featureId,
                reason: "authentication_required",
            });
            toast.error("Sign in to use AI tools", {
                description: "AI edits need an account with a paid plan.",
                action: {
                    label: "Sign in",
                    onClick: () => router.push("/signin"),
                },
            });
            return false;
        }

        try {
            const res = await fetch("/api/deduct-credits", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ featureId }),
            });

            const data = await res.json();

            if (!res.ok) {
                trackEvent("editor_tool_blocked", {
                    tool_id: featureId,
                    reason: data.requiredPlan
                        ? "plan_requirement"
                        : data.creditsRemaining !== undefined
                          ? "insufficient_credits"
                          : "credit_validation_failed",
                    plan: userPlan,
                });
                if (data.requiredPlan) {
                    toast.error(`Needs the ${data.requiredPlan} plan`, {
                        description: `Upgrade to ${data.requiredPlan} or higher to use this tool.`,
                        action: viewPlans,
                    });
                } else if (data.creditsRemaining !== undefined) {
                    toast.error("Not enough credits", {
                        description: `This edit needs ${creditCost} credits. You have ${data.creditsRemaining}.`,
                        action: viewPlans,
                    });
                } else {
                    toast.error("Credits couldn’t be checked", {
                        description: data.error || "Try the edit again.",
                    });
                }
                return false;
            }

            setUsage((current) =>
                current
                    ? {
                          ...current,
                          creditsRemaining: data.creditsRemaining ?? 0,
                      }
                    : current,
            );
            trackEvent("editor_credits_deducted", {
                tool_id: featureId,
                credits_spent: creditCost,
                credits_remaining: data.creditsRemaining,
                plan: userPlan,
            });
            return true;
        } catch (err) {
            trackEvent("editor_tool_blocked", {
                tool_id: featureId,
                reason: "credit_validation_failed",
                plan: userPlan,
            });
            console.error("Credit deduction error:", err);
            toast.error("Credits couldn’t be checked", {
                description: "Check your connection and try again.",
            });
            return false;
        }
    };

    const handleToolClick = async (toolId: string) => {
        if (
            !uploadedImage ||
            operationInFlight.current ||
            exportInFlight.current
        )
            return;

        const tool = TOOLS_BY_ID.get(toolId);
        if (!tool) return;
        trackEvent("editor_tool_selected", {
            tool_id: toolId,
            tool_name: tool.name,
            plan: userPlan,
            image_url: uploadedImage,
        });

        // check if tool is locked by plan
        if (isToolLocked(tool, userPlan)) {
            trackEvent("editor_tool_blocked", {
                tool_id: toolId,
                reason: "plan_requirement",
                plan: userPlan,
            });
            const plan = tool.minPlan || "Lite";
            toast.error(`Needs the ${plan} plan`, {
                description: `${tool.label} is included with ${plan} and higher.`,
                action: viewPlans,
            });
            return;
        }

        // toggle effect on/off
        const newActiveEffects = new Set(activeEffects);
        if (newActiveEffects.has(toolId)) {
            const snapshot = {
                activeEffects,
                effectPrompts,
                processedImage,
                processedImageHQ,
            };
            newActiveEffects.delete(toolId);
            setActiveEffects(newActiveEffects);

            // remove stored prompt for this effect
            const newPrompts = { ...effectPrompts };
            delete newPrompts[toolId];
            setEffectPrompts(newPrompts);

            const remainingEffects = Array.from(newActiveEffects);
            const newImageUrl =
                remainingEffects.length > 0
                    ? `${uploadedImage}?tr=${remainingEffects
                          .map((effect) =>
                              getImageKitTransform(effect, newPrompts[effect]),
                          )
                          .join(":")}`
                    : uploadedImage;
            trackEvent("editor_effect_removed", {
                tool_id: toolId,
                prompt: effectPrompts[toolId],
                active_effects: remainingEffects,
                image_url: newImageUrl,
            });
            setProcessedImage(newImageUrl);
            setProcessedImageHQ(
                remainingEffects.length > 0 ? newImageUrl : null,
            );

            const rev = ++revision.current;
            toast("Edit removed", {
                description: `${tool.label} is off. Applying it again uses credits.`,
                action: {
                    label: "Undo",
                    onClick: () => {
                        if (revision.current !== rev) return;
                        revision.current++;
                        setActiveEffects(snapshot.activeEffects);
                        setEffectPrompts(snapshot.effectPrompts);
                        setProcessedImage(snapshot.processedImage);
                        setProcessedImageHQ(snapshot.processedImageHQ);
                    },
                },
            });
            return;
        }

        // check if tool requires prompt
        if (tool.prompt) {
            trackEvent("editor_prompt_opened", {
                tool_id: toolId,
                image_url: uploadedImage,
            });
            setShowPromptInput(true);
            setPromptText("");
            setPromptToolId(toolId);
            return;
        }

        // apply effect immediately
        await applyEffect(toolId);
    };

    const applyEffect = async (toolId: string, prompt?: string) => {
        if (
            !uploadedImage ||
            operationInFlight.current ||
            exportInFlight.current
        )
            return;
        operationInFlight.current = true;
        setIsApplying(true);
        setCurrentJob(null);
        try {
            // deduct credits before applying
            const allowed = await deductCredits(toolId);
            if (!allowed) return;
            const startedAt = performance.now();

            const newJob: ProcessingJob = {
                id: Date.now().toString(),
                type: toolId,
                status: "queued",
                progress: 0,
            };

            setCurrentJob(newJob);

            const newActiveEffects = new Set(activeEffects);
            newActiveEffects.add(toolId);
            revision.current++;
            setActiveEffects(newActiveEffects);

            // store the prompt for this effect so it's preserved when chaining
            const newPrompts = { ...effectPrompts };
            if (prompt) {
                newPrompts[toolId] = prompt;
            }
            setEffectPrompts(newPrompts);

            // build transforms using stored prompts for ALL effects
            const allEffects = Array.from(newActiveEffects);
            const transforms = allEffects.map((effect) =>
                getImageKitTransform(
                    effect,
                    effect === toolId ? prompt : newPrompts[effect],
                ),
            );
            const newImageUrl = `${uploadedImage}?tr=${transforms.join(":")}`;

            // low-quality preview URL for instant display
            const previewUrl = `${uploadedImage}?tr=${transforms.join(":")},q-40`;
            const processingProperties = {
                job_id: newJob.id,
                tool_id: toolId,
                prompt,
                has_prompt: Boolean(prompt),
                prompts: newPrompts,
                credits_spent: CREDIT_COSTS[toolId],
                plan: userPlan,
                original_image_url: uploadedImage,
                image_url: newImageUrl,
                active_effects: allEffects,
            };
            trackEvent("editor_processing_started", processingProperties);

            const recordCompletion = () => {
                setEditHistory((prev) => [
                    {
                        id: newJob.id,
                        type: toolId,
                        completedAt: Date.now(),
                    },
                    ...prev.slice(0, 4),
                ]);
            };

            try {
                setCurrentJob((prev) =>
                    prev
                        ? { ...prev, status: "processing", progress: 10 }
                        : null,
                );

                let attempts = 0;
                const maxAttempts = 30;
                const pollInterval = 2000;

                // use Image() for preloading — avoids CORS issues with HEAD fetch
                // and pre-caches the image for instant display
                const preloadImage = (url: string): Promise<boolean> => {
                    return new Promise((resolve) => {
                        const img = new window.Image();
                        img.onload = () => resolve(true);
                        img.onerror = () => resolve(false);
                        img.src =
                            url +
                            (url.includes("?") ? "&" : "?") +
                            `_t=${Date.now()}`;
                    });
                };

                const pollImageKit = async (): Promise<boolean> => {
                    attempts++;

                    // first try low-quality preview for fast display
                    if (attempts === 1) {
                        const previewLoaded = await preloadImage(previewUrl);
                        if (previewLoaded) {
                            trackEvent("editor_preview_loaded", {
                                ...processingProperties,
                                preview_url: previewUrl,
                            });
                            setProcessedImage(previewUrl);
                        }
                    }

                    const loaded = await preloadImage(newImageUrl);

                    if (loaded) {
                        trackEvent("editor_processing_completed", {
                            ...processingProperties,
                            duration_ms: Math.round(
                                performance.now() - startedAt,
                            ),
                            attempts,
                        });
                        // swap to full quality
                        setProcessedImage(newImageUrl);
                        setProcessedImageHQ(newImageUrl);
                        setCurrentJob((prev) =>
                            prev
                                ? {
                                      ...prev,
                                      progress: 100,
                                      status: "completed",
                                  }
                                : null,
                        );
                        recordCompletion();

                        await upload.refreshUsage();
                        return true;
                    }

                    const progress = Math.min(10 + attempts * 3, 90);
                    setCurrentJob((prev) =>
                        prev ? { ...prev, progress } : null,
                    );

                    if (attempts >= maxAttempts) {
                        trackEvent("editor_processing_unconfirmed", {
                            ...processingProperties,
                            reason: "poll_timeout",
                            duration_ms: Math.round(
                                performance.now() - startedAt,
                            ),
                            attempts,
                        });
                        setProcessedImage(newImageUrl);
                        setProcessedImageHQ(newImageUrl);
                        setCurrentJob((prev) =>
                            prev
                                ? {
                                      ...prev,
                                      progress: 100,
                                      status: "completed",
                                  }
                                : null,
                        );
                        recordCompletion();
                        return true;
                    }

                    await new Promise((resolve) =>
                        setTimeout(resolve, pollInterval),
                    );
                    return pollImageKit();
                };

                await pollImageKit();
            } catch (err) {
                trackEvent("editor_processing_failed", {
                    ...processingProperties,
                    error: err instanceof Error ? err.message : String(err),
                    duration_ms: Math.round(performance.now() - startedAt),
                });
                console.error("Error applying effect:", err);
                toast.error("Edit couldn’t be applied", {
                    description: "Try applying the edit again.",
                });
                setCurrentJob((prev) =>
                    prev ? { ...prev, status: "error" } : null,
                );
            }
        } finally {
            operationInFlight.current = false;
            setIsApplying(false);
        }
    };

    const handleExport = async (format: ExportFormat) => {
        // always download full quality image
        const editedUrl = processedImageHQ || processedImage;
        if (!editedUrl || exportInFlight.current || operationInFlight.current)
            return;
        // pin the file format; otherwise ImageKit serves AVIF/WebP to browsers
        const downloadUrl = withExportFormat(editedUrl, format);
        exportInFlight.current = true;
        setExportingFormat(format);
        const startedAt = performance.now();
        const exportProperties = {
            format,
            image_url: editedUrl,
            download_url: downloadUrl,
            original_image_url: uploadedImage,
            active_effects: Array.from(activeEffects),
            prompts: effectPrompts,
        };
        trackEvent("image_export_started", {
            ...exportProperties,
        });
        try {
            const response = await fetch(downloadUrl);
            if (!response.ok) {
                trackEvent("image_export_failed", {
                    ...exportProperties,
                    reason: "http_error",
                    status_code: response.status,
                });
                toast.error("Download failed", {
                    description:
                        "The edited image couldn’t be retrieved. Try downloading it again.",
                });
                return;
            }
            // verify we got an actual image, not an error page
            const contentType = response.headers.get("content-type") || "";
            if (!contentType.startsWith("image/")) {
                trackEvent("image_export_failed", {
                    ...exportProperties,
                    reason: "unexpected_response",
                });
                toast.error("Download failed", {
                    description:
                        "The edited image wasn’t available. Try applying the edit again.",
                });
                return;
            }
            const blob = await response.blob();
            const fileName = `PixSuite-${Date.now()}.${format}`;
            saveAs(blob, fileName);
            trackEvent("image_export_completed", {
                ...exportProperties,
                file_name: fileName,
                content_type: contentType,
                size_bytes: blob.size,
                duration_ms: Math.round(performance.now() - startedAt),
            });
        } catch (err) {
            trackEvent("image_export_failed", {
                ...exportProperties,
                error: err instanceof Error ? err.message : String(err),
                reason: "network_error",
            });
            console.error("Export error:", err);
            toast.error("Download failed", {
                description: "Check your connection and try again.",
            });
        } finally {
            exportInFlight.current = false;
            setExportingFormat(null);
        }
    };

    const toggleCategory = (label: string) => {
        const updated = new Set(collapsedCategories);
        if (updated.has(label)) {
            updated.delete(label);
        } else {
            updated.add(label);
        }
        setCollapsedCategories(updated);
        trackEvent("editor_category_toggled", {
            category: label,
            expanded: !updated.has(label),
        });
    };

    const busy = isProcessing || exportingFormat !== null;
    const promptTool =
        showPromptInput && promptToolId ? TOOLS_BY_ID.get(promptToolId) : null;
    const jobTool = currentJob ? TOOLS_BY_ID.get(currentJob.type) : undefined;
    const jobLabel = jobTool?.label ?? currentJob?.type.replace("-", " ") ?? "";
    const editCount = activeEffects.size;
    const doc = splitFileName(fileName);

    const jobRunning =
        currentJob?.status === "queued" || currentJob?.status === "processing";
    const jobProgress =
        currentJob?.status === "processing" ? currentJob.progress : undefined;
    const uploadProgress = upload.uploadProgress ?? undefined;
    const checkingAccess = upload.checkingUsage || upload.sessionLoading;

    let activity: CanvasActivity | null = null;
    if (upload.isUploading)
        activity = { label: "Uploading photo…", progress: uploadProgress };
    else if (isApplying && !currentJob)
        activity = { label: "Checking credits…" };
    else if (jobRunning)
        activity = {
            label: `Applying ${inSentence(jobLabel)}…`,
            progress: jobProgress,
        };

    let status: {
        tone: "idle" | "busy" | "done" | "error";
        text: string;
        progress?: number;
    };
    if (upload.isUploading) {
        status = {
            tone: "busy",
            text: "Uploading photo…",
            progress: uploadProgress,
        };
    } else if (exportingFormat) {
        status = {
            tone: "busy",
            text: `Preparing ${exportingFormat.toUpperCase()}…`,
        };
    } else if (!uploadedImage) {
        status = checkingAccess
            ? { tone: "busy", text: "Checking your upload allowance…" }
            : { tone: "idle", text: "Add a photo to start editing" };
    } else if (isApplying && !currentJob) {
        status = { tone: "busy", text: "Checking credits…" };
    } else if (
        currentJob &&
        (currentJob.status === "queued" || currentJob.status === "processing")
    ) {
        status = {
            tone: "busy",
            text: `Applying ${inSentence(jobLabel)}…`,
            progress:
                currentJob.status === "processing"
                    ? currentJob.progress
                    : undefined,
        };
    } else if (currentJob?.status === "error") {
        status = { tone: "error", text: `${jobLabel} couldn’t be applied` };
    } else if (editCount > 0) {
        status = {
            tone: "done",
            text: `${editCount} ${editCount === 1 ? "edit" : "edits"} applied`,
        };
    } else {
        status = { tone: "idle", text: "Ready. Pick a tool to edit." };
    }

    return (
        <main className={`${home.surface} ${styles.page}`}>
            <h1 className="sr-only">PixSuite photo editor</h1>

            <div className={styles.container}>
                <div className={styles.workbench}>
                    <header className={styles.bar}>
                        <p className={styles.document}>
                            <BrandMark
                                className={styles.documentMark}
                                aria-hidden="true"
                            />
                            {uploadedImage && doc ? (
                                <span
                                    className={styles.documentName}
                                    title={fileName ?? undefined}
                                >
                                    <span className={styles.documentStem}>
                                        {doc.stem}
                                    </span>
                                    <span className={styles.documentExtension}>
                                        {doc.extension}
                                    </span>
                                </span>
                            ) : (
                                <span className={styles.documentEmpty}>
                                    Untitled
                                </span>
                            )}
                        </p>
                        <div className={styles.barActions}>
                            <ExportMenu
                                disabled={!processedImage || busy}
                                exporting={exportingFormat}
                                onExport={handleExport}
                            />
                        </div>
                    </header>

                    <section className={styles.stageColumn} aria-label="Canvas">
                        <CanvasEditor
                            originalImage={uploadedImage || null}
                            processedImage={processedImage}
                            editCount={editCount}
                            isProcessing={isProcessing}
                            sizes={sizes}
                            onImageSize={recordSize}
                            activity={activity}
                            emptyState={
                                <UploadZone
                                    usage={usage}
                                    canStartUpload={upload.canStartUpload}
                                    checking={checkingAccess}
                                    isUploading={upload.isUploading}
                                    uploadProgress={upload.uploadProgress}
                                    uploadingName={upload.uploadingName}
                                    usageError={upload.usageError}
                                    uploadError={upload.uploadError}
                                    onFiles={upload.handleFiles}
                                    onChoose={openPicker}
                                    onRetryUsage={upload.retryUsage}
                                />
                            }
                            composer={
                                promptTool && (
                                    <PromptComposer
                                        key={promptTool.id}
                                        tool={promptTool}
                                        value={promptText}
                                        disabled={busy}
                                        onChange={(value) => {
                                            setPromptText(value);
                                            trackEvent(
                                                "editor_prompt_changed",
                                                {
                                                    tool_id: promptToolId,
                                                    prompt: value,
                                                },
                                            );
                                        }}
                                        onSubmit={handlePromptSubmit}
                                        onCancel={cancelPrompt}
                                    />
                                )
                            }
                        />
                    </section>

                    <div className={styles.status}>
                        <p
                            className={styles.statusMessage}
                            data-tone={status.tone}
                            role="status"
                            aria-atomic="true"
                        >
                            {status.tone === "done" && (
                                <Check size={14} aria-hidden />
                            )}
                            {status.tone === "error" && (
                                <CircleAlert size={14} aria-hidden />
                            )}
                            {status.tone === "busy" && (
                                <BrandMark
                                    width={14}
                                    height={14}
                                    aria-hidden="true"
                                />
                            )}
                            {status.text}
                        </p>
                        {status.progress !== undefined ? (
                            <span className={styles.preserved} aria-hidden>
                                <Progress
                                    value={status.progress}
                                    className={styles.statusProgress}
                                />
                                <span className={styles.percent}>
                                    {Math.round(status.progress)}%
                                </span>
                            </span>
                        ) : (
                            uploadedImage && (
                                <span className={styles.preserved}>
                                    <ShieldCheck size={14} aria-hidden />
                                    <span>Original preserved</span>
                                </span>
                            )
                        )}
                    </div>

                    <ToolRail
                        plan={userPlan}
                        balance={
                            !isAuthenticated
                                ? null
                                : usage
                                  ? usage.creditsRemaining
                                  : checkingAccess
                                    ? "loading"
                                    : null
                        }
                        activeEffects={activeEffects}
                        pendingToolId={promptTool ? promptTool.id : null}
                        disabled={!uploadedImage || busy}
                        collapsed={collapsedCategories}
                        onToggleCategory={toggleCategory}
                        onSelect={handleToolClick}
                    />

                    <EditPanel
                        image={uploadedImage || null}
                        fileName={fileName}
                        imageSize={
                            uploadedImage ? sizes[uploadedImage] : undefined
                        }
                        stack={Array.from(activeEffects, (id) => ({
                            id,
                            prompt: effectPrompts[id],
                        }))}
                        history={editHistory}
                        busy={busy || upload.isUploading}
                        canReplace={upload.canStartUpload}
                        usage={usage}
                        usageLoading={checkingAccess}
                        isAuthenticated={isAuthenticated}
                        onReplace={openPicker}
                        onRemovePhoto={clearImage}
                        onRemoveEffect={handleToolClick}
                    />
                </div>
            </div>

            <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                tabIndex={-1}
                aria-hidden
                disabled={!upload.canStartUpload}
                onClick={() => trackEvent("image_picker_opened")}
                onChange={(event) => {
                    const files = Array.from(event.target.files || []);
                    // Reset so choosing the same file again (to retry) fires.
                    event.target.value = "";
                    upload.handleFiles(files, "file_picker");
                }}
            />

            <Suspense fallback={null}>
                <UpgradeFromQuery
                    isAuthenticated={isAuthenticated}
                    onUsage={setUsage}
                    onUpgrade={upload.setSelectedPlan}
                />
            </Suspense>

            <PaymentModal
                isOpen={upload.selectedPlan !== null}
                onClose={upload.closePaymentModal}
                creditsRemaining={usage?.creditsRemaining ?? 0}
                uploadCount={usage?.uploadCount ?? 0}
                uploadLimit={usage?.uploadLimit ?? 3}
                plan={upload.selectedPlan ?? undefined}
                currentPlan={(usage?.plan as PlanType) || "Free"}
                isAuthenticated={isAuthenticated}
            />
        </main>
    );
}
