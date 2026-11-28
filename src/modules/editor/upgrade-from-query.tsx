"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useAppRouter as useRouter } from "@/components/navigation-feedback";
import { isPaidPlan, isUpgrade, type PaidPlan } from "@/lib/plans";
import type { UsageData } from "./use-upload-access";

export default function UpgradeFromQuery({
    isAuthenticated,
    onUsage,
    onUpgrade,
}: {
    isAuthenticated: boolean;
    onUsage: (usage: UsageData) => void;
    onUpgrade: (plan: PaidPlan) => void;
}) {
    const searchParams = useSearchParams();
    const router = useRouter();

    useEffect(() => {
        const upgradePlan = searchParams.get("showUpgrade");
        if (isAuthenticated && isPaidPlan(upgradePlan)) {
            router.replace("/editor", { scroll: false });

            fetch("/api/usage")
                .then((res) => (res.ok ? res.json() : null))
                .then((data) => {
                    if (!data) return;
                    onUsage(data);
                    if (isUpgrade(data.plan, upgradePlan)) {
                        onUpgrade(upgradePlan);
                    }
                })
                .catch(console.error);
        }
    }, [searchParams, isAuthenticated, router, onUsage, onUpgrade]);

    return null;
}
