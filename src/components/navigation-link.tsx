"use client";

import NextLink, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

// Instant pages: never show a pending state for these.
const QUIET_PATHS = new Set(["/", "/terms", "/privacy", "/signin"]);

function PendingMarker() {
    const { pending } = useLinkStatus();
    return pending ? <span data-link-pending hidden /> : null;
}

export default function NavigationLink({
    href,
    children,
    ...props
}: ComponentProps<typeof NextLink>) {
    const path =
        (typeof href === "string" ? href.split(/[?#]/)[0] : href.pathname) ||
        "/";
    return (
        <NextLink href={href} {...props}>
            {children}
            {!QUIET_PATHS.has(path) && <PendingMarker />}
        </NextLink>
    );
}
