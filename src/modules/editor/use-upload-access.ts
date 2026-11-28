"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
    ImageKitInvalidRequestError,
    ImageKitServerError,
    ImageKitUploadNetworkError,
    upload,
} from "@imagekit/next";
import {
    isUpgrade,
    PAID_PLANS,
    type PaidPlan,
    type PlanType,
} from "@/lib/plans";
import { setAnalyticsPlan, trackEvent } from "@/lib/analytics";

export interface UsageData {
    creditsUsed: number;
    creditLimit: number;
    creditsRemaining: number;
    uploadCount: number;
    uploadLimit: number;
    plan: string;
    canUpload: boolean;
    subscriptionExpiresAt?: string | null;
}

interface UploadAuthData {
    token: string;
    expire: number;
    signature: string;
    publicKey: string;
    usage: UsageData;
}

export type UploadSource = "drag_drop" | "file_picker";

export interface UploadedFile {
    url: string;
    name: string;
}

export function useUploadAccess({
    onUploaded,
    busy,
}: {
    onUploaded: (file: UploadedFile) => void;
    busy: boolean;
}) {
    const { data: session, status } = useSession();
    const isAuthenticated = !!session?.user;
    const hasTransferred = useRef<string | null>(null);
    const uploadInFlight = useRef(false);
    const [selectedPlan, setSelectedPlan] = useState<PaidPlan | null>(null);

    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [uploadingName, setUploadingName] = useState<string | null>(null);
    const [checkingUsage, setCheckingUsage] = useState(true);
    const [usageError, setUsageError] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [usage, setUsage] = useState<UsageData | null>(null);

    const checkUsage = useCallback(async () => {
        setCheckingUsage(true);
        setUsageError(null);
        try {
            const response = await fetch("/api/usage");
            if (!response.ok) {
                throw new Error("Failed to check usage");
            }
            const data = await response.json();
            setUsage(data);
            setAnalyticsPlan(data.plan as PlanType);
            return data;
        } catch (error) {
            setUsageError("Access check failed. You can try again.");
            throw error;
        } finally {
            setCheckingUsage(false);
        }
    }, []);

    const checkFreeUsage = useCallback(async () => {
        setCheckingUsage(true);
        setUsageError(null);
        try {
            const response = await fetch("/api/free-usage");
            if (!response.ok) {
                throw new Error("Failed to check free usage");
            }
            const data = await response.json();
            setUsage(data);
            setAnalyticsPlan("Free");
            return data;
        } catch (error) {
            setUsageError("Access check failed. You can try again.");
            throw error;
        } finally {
            setCheckingUsage(false);
        }
    }, []);

    useEffect(() => {
        if (status === "loading") return;
        if (isAuthenticated) {
            if (hasTransferred.current !== session?.user?.id) {
                hasTransferred.current = session?.user?.id ?? null;
                fetch("/api/transfer-usage", { method: "POST" })
                    .then(() => checkUsage())
                    .catch(console.error);
            } else {
                checkUsage()?.catch(console.error);
            }
        } else {
            hasTransferred.current = null;
            checkFreeUsage().catch(console.error);
        }
    }, [
        isAuthenticated,
        status,
        session?.user?.id,
        checkUsage,
        checkFreeUsage,
    ]);

    /** Re-reads the signed-in allowance without the blocking loader. */
    const refreshUsage = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const res = await fetch("/api/usage");
            if (res.ok) {
                const data = await res.json();
                setUsage(data);
                setAnalyticsPlan((data.plan || "Free") as PlanType);
            }
        } catch (e) {
            console.error("Failed to refresh credits:", e);
        }
    }, [isAuthenticated]);

    const retryUsage = () => {
        (isAuthenticated ? checkUsage() : checkFreeUsage()).catch(() => {});
    };

    const getUploadAuthParams = async (): Promise<UploadAuthData | null> => {
        const response = await fetch("/api/upload-auth", { method: "POST" });
        const data = await response.json();
        if (response.status === 403) {
            trackEvent("image_upload_blocked", {
                reason: isAuthenticated ? "upload_limit" : "free_upload_limit",
                plan: data.plan || "Free",
            });
            setUsage(data);
            const nextPlan = PAID_PLANS.find((plan) =>
                isUpgrade(data.plan ?? "Free", plan),
            );
            if (nextPlan) setSelectedPlan(nextPlan);
            else setUploadError("You’ve reached your monthly upload limit.");
            return null;
        }
        if (!response.ok) throw new Error("Failed to authorize upload");
        setUsage(data.usage);
        setAnalyticsPlan(data.usage.plan as PlanType);
        return data;
    };

    const uploadToImageKit = async (
        file: File,
        auth: UploadAuthData,
    ): Promise<string> => {
        try {
            const { token, expire, signature, publicKey } = auth;
            const result = await upload({
                file,
                fileName: file.name,
                folder: "pixsuite-uploads",
                expire,
                token,
                signature,
                publicKey,
                onProgress: (event) => {
                    if (!event.lengthComputable || !event.total) return;
                    setUploadProgress(
                        Math.round((event.loaded / event.total) * 100),
                    );
                },
            });
            if (!result.url) throw new Error("Upload returned no image URL");
            return result.url;
        } catch (err) {
            if (err instanceof ImageKitInvalidRequestError)
                throw new Error("Invalid upload request");
            if (err instanceof ImageKitServerError)
                throw new Error("ImageKit server error");
            if (err instanceof ImageKitUploadNetworkError)
                throw new Error("Network error during upload");
            throw err;
        }
    };

    const sessionLoading = status === "loading";
    const canStartUpload =
        !isUploading && !checkingUsage && !sessionLoading && !busy;

    const handleFiles = async (files: File[], source: UploadSource) => {
        if (uploadInFlight.current || sessionLoading || checkingUsage || busy)
            return;
        setUploadError(null);
        const imageFile = files?.find((file) => file.type.startsWith("image/"));
        if (imageFile) {
            const startedAt = performance.now();
            let stage = "upload_authorization";
            const properties = {
                source,
                file_name: imageFile.name,
                file_type: imageFile.type,
                size_bytes: imageFile.size,
                is_authenticated: isAuthenticated,
            };
            trackEvent("image_upload_started", properties);
            uploadInFlight.current = true;
            setIsUploading(true);
            setUploadingName(imageFile.name);
            setUploadProgress(null);

            try {
                const auth = await getUploadAuthParams();
                if (!auth) return;
                stage = "upload";
                const imageUrl = await uploadToImageKit(imageFile, auth);
                onUploaded({ url: imageUrl, name: imageFile.name });
                trackEvent("image_upload_completed", {
                    ...properties,
                    image_url: imageUrl,
                    plan: auth.usage.plan,
                    upload_count: auth.usage.uploadCount,
                    upload_limit: auth.usage.uploadLimit,
                    duration_ms: Math.round(performance.now() - startedAt),
                });
            } catch (err) {
                trackEvent("image_upload_failed", {
                    ...properties,
                    stage,
                    error: err instanceof Error ? err.message : String(err),
                    duration_ms: Math.round(performance.now() - startedAt),
                });
                console.error("Upload failed:", err);
                setUploadError(
                    "This photo couldn’t upload. Choose it again to retry.",
                );
            } finally {
                uploadInFlight.current = false;
                setIsUploading(false);
                setUploadingName(null);
                setUploadProgress(null);
            }
        } else if (files.length > 0) {
            trackEvent("image_upload_blocked", {
                reason: "unsupported_file_type",
                source,
            });
        }
    };

    const closePaymentModal = (reason: "dismissed" | "checkout") => {
        setSelectedPlan(null);
        if (reason === "checkout") return;
        if (isAuthenticated) {
            checkUsage().catch(console.error);
        } else {
            checkFreeUsage().catch(console.error);
        }
    };

    return {
        isAuthenticated,
        usage,
        setUsage,
        refreshUsage,
        retryUsage,
        checkingUsage,
        usageError,
        uploadError,
        isUploading,
        uploadProgress,
        uploadingName,
        sessionLoading,
        canStartUpload,
        handleFiles,
        selectedPlan,
        setSelectedPlan,
        closePaymentModal,
    };
}
