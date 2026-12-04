const IMAGE_ACCEPT = "image/avif,image/webp,image/apng,image/*,*/*;q=0.8";

export type ImageWaitResult =
    | { status: "ready"; response: Response }
    | { status: "failed"; message: string }
    | { status: "timeout" };

const sleep = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        signal?.addEventListener(
            "abort",
            () => {
                clearTimeout(timer);
                reject(signal.reason);
            },
            { once: true },
        );
    });

export async function waitForImage(
    url: string,
    {
        timeoutMs,
        intervalMs = 2500,
        signal,
        accept = IMAGE_ACCEPT,
        onAttempt,
    }: {
        timeoutMs: number;
        intervalMs?: number;
        signal?: AbortSignal;
        accept?: string;
        onAttempt?: (attempt: number) => void;
    },
): Promise<ImageWaitResult> {
    const deadline = Date.now() + timeoutMs;
    for (let attempt = 1; ; attempt++) {
        try {
            const response = await fetch(url, {
                cache: "no-cache",
                headers: { Accept: accept },
                signal,
            });
            const type = response.headers.get("content-type") ?? "";
            if (response.ok && type.startsWith("image/"))
                return { status: "ready", response };
            if (!response.ok)
                return {
                    status: "failed",
                    message:
                        response.headers.get("ik-error-description") ||
                        response.headers.get("ik-error") ||
                        `HTTP ${response.status}`,
                };
        } catch (error) {
            if (signal?.aborted) throw error;
            // Network hiccup: keep polling until the deadline.
        }
        onAttempt?.(attempt);
        if (Date.now() + intervalMs > deadline) return { status: "timeout" };
        await sleep(intervalMs, signal);
    }
}
