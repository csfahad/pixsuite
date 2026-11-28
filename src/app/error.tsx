"use client";
import { Button } from "@/components/ui/button";
import { useTransition } from "react";
export default function ErrorPage({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const [retrying, startRetry] = useTransition();
    return (
        <main className="min-h-screen px-6 pt-28">
            <div role="alert" className="mx-auto max-w-6xl space-y-4">
                <h1 className="text-2xl font-semibold">
                    This page couldn’t load.
                </h1>
                <p className="text-muted-foreground">Try loading it again.</p>
                <Button
                    onClick={() => startRetry(reset)}
                    disabled={retrying}
                    aria-busy={retrying}
                >
                    {retrying ? "Retrying…" : "Try again"}
                </Button>
            </div>
        </main>
    );
}
