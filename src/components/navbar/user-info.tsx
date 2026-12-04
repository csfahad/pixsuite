"use client";

import { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import {
    ChevronDown,
    CreditCard,
    ImagePlus,
    LogOut,
    Monitor,
    Moon,
    SunMoon,
    Sun,
    UserRound,
} from "lucide-react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "@/components/navigation-link";
import { trackEvent, trackSignOut } from "@/lib/analytics";
import home from "@/modules/home/home.module.css";
import styles from "./user-info.module.css";

const destinations = [
    { href: "/editor", label: "Open editor", Icon: ImagePlus },
    { href: "/account", label: "Account settings", Icon: UserRound },
    { href: "/account?tab=plan", label: "Usage and billing", Icon: CreditCard },
];

const THEMES = [
    { value: "system", label: "System", Icon: Monitor },
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
] as const;

function getInitials(name: string, email: string) {
    const words = name.split(/\s+/);
    const initials =
        words.length > 1
            ? words.slice(0, 2).map((word) => Array.from(word)[0])
            : Array.from(name || email.split("@")[0]).slice(0, 2);
    return initials.join("").toUpperCase() || "U";
}

function useThemeChoice() {
    const { theme, setTheme } = useTheme();
    const choose = (value: string) => {
        if (value === (theme ?? "system")) return;
        trackEvent("theme_changed", { theme: value });
        setTheme(value);
    };
    return { value: theme ?? "system", choose };
}

function MenuThemeSwitch() {
    const { value, choose } = useThemeChoice();
    return (
        <div className={styles.themeRow}>
            <span className={styles.themeLabel} id="account-theme-label">
                <SunMoon aria-hidden />
                Theme
            </span>
            <DropdownMenuPrimitive.RadioGroup
                value={value}
                onValueChange={choose}
                className={styles.segment}
                aria-labelledby="account-theme-label"
            >
                {THEMES.map(({ value: option, label, Icon }) => (
                    <DropdownMenuPrimitive.RadioItem
                        key={option}
                        value={option}
                        aria-label={label}
                        title={label}
                        className={styles.segmentItem}
                        // Keep the menu open so the change is visible.
                        onSelect={(event) => event.preventDefault()}
                    >
                        <Icon aria-hidden />
                    </DropdownMenuPrimitive.RadioItem>
                ))}
            </DropdownMenuPrimitive.RadioGroup>
        </div>
    );
}

function InlineThemeSwitch() {
    const { value, choose } = useThemeChoice();
    return (
        <div className={styles.themeRow}>
            <span className={styles.themeLabel} id="mobile-theme-label">
                <SunMoon aria-hidden />
                Theme
            </span>
            <div
                role="radiogroup"
                aria-labelledby="mobile-theme-label"
                className={styles.segment}
            >
                {THEMES.map(({ value: option, label, Icon }) => (
                    <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={value === option}
                        aria-label={label}
                        className={styles.segmentItem}
                        onClick={() => choose(option)}
                    >
                        <Icon aria-hidden />
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function UserInfo({
    onMobileNavigate,
}: {
    onMobileNavigate?: () => void;
}) {
    const { data: session } = useSession();
    const [signingOut, setSigningOut] = useState(false);
    const mobile = !!onMobileNavigate;

    const handleSignOut = async () => {
        if (signingOut) return;
        setSigningOut(true);
        trackSignOut();
        try {
            await signOut({ callbackUrl: "/" });
        } catch {
            setSigningOut(false);
            toast.error("Couldn’t sign out", {
                description: "Try signing out again.",
            });
        }
    };

    const source = mobile ? "mobile_menu" : "user_menu";
    const track = (destination: string) =>
        trackEvent("navigation_selected", { destination, source });

    const name = session?.user?.name?.trim() ?? "";
    const email = session?.user?.email?.trim() ?? "";
    const avatar = (
        <>
            <AvatarImage
                src={session?.user?.image || session?.user?.avatar || undefined}
                alt=""
                referrerPolicy="no-referrer"
                className="object-cover"
            />
            <AvatarFallback className={styles.initials}>
                {getInitials(name, email)}
            </AvatarFallback>
        </>
    );
    const profile = (
        <div className={styles.profile}>
            <Avatar className={styles.profileAvatar} aria-hidden="true">
                {avatar}
            </Avatar>
            <div className={styles.identity}>
                <p className={styles.name} title={name || email || undefined}>
                    {name || email || "Your account"}
                </p>
                {name && email && (
                    <p className={styles.email} title={email}>
                        {email}
                    </p>
                )}
            </div>
        </div>
    );

    const links = destinations.map(({ href, label, Icon }) => {
        const link = (
            <Link
                key={href}
                href={href}
                className={styles.item}
                onNavigate={onMobileNavigate}
                onClick={() => track(href)}
            >
                <Icon aria-hidden />
                {label}
            </Link>
        );
        return mobile ? (
            link
        ) : (
            <DropdownMenuItem key={href} asChild>
                {link}
            </DropdownMenuItem>
        );
    });
    const signOutLabel = signingOut ? "Signing out…" : "Sign out";

    if (mobile) {
        return (
            <section
                aria-label="Signed-in account"
                className={`${home.surface} ${styles.mobileSection}`}
            >
                {profile}
                <hr className={styles.separator} />
                <div className={styles.links}>{links}</div>
                <hr className={styles.separator} />
                <InlineThemeSwitch />
                <hr className={styles.separator} />
                <button
                    type="button"
                    className={`${styles.item} ${styles.signOut}`}
                    disabled={signingOut}
                    aria-busy={signingOut}
                    onClick={handleSignOut}
                >
                    <LogOut aria-hidden />
                    {signOutLabel}
                </button>
            </section>
        );
    }

    return (
        <DropdownMenu
            modal={false}
            onOpenChange={(open) => trackEvent("user_menu_toggled", { open })}
        >
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label="Account menu"
                    aria-busy={signingOut}
                    variant="ghost"
                    className={`${home.surface} ${styles.trigger}`}
                >
                    <Avatar className={styles.triggerAvatar} aria-hidden="true">
                        {avatar}
                    </Avatar>
                    <ChevronDown className={styles.chevron} aria-hidden />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className={`${home.surface} ${styles.menu}`}
            >
                {profile}
                <DropdownMenuSeparator className={styles.separator} />
                <DropdownMenuGroup className={styles.links}>
                    {links}
                </DropdownMenuGroup>
                <DropdownMenuSeparator className={styles.separator} />
                <MenuThemeSwitch />
                <DropdownMenuSeparator className={styles.separator} />
                <DropdownMenuItem
                    className={`${styles.item} ${styles.signOut}`}
                    disabled={signingOut}
                    onSelect={(event) => {
                        // Keep the menu open so the pending label stays visible.
                        event.preventDefault();
                        void handleSignOut();
                    }}
                >
                    <LogOut aria-hidden />
                    {signOutLabel}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function UserInfoSkeleton({ mobile = false }: { mobile?: boolean }) {
    if (mobile)
        return (
            <div className={`${home.surface} ${styles.mobileSection}`}>
                <div className={styles.profile}>
                    <Skeleton className={styles.avatarSkeleton} />
                    <div className={styles.identity}>
                        <Skeleton className={styles.lineSkeleton} />
                        <Skeleton className={styles.shortLineSkeleton} />
                    </div>
                </div>
            </div>
        );
    return (
        <span className={styles.triggerSkeleton}>
            <Skeleton className={styles.avatarSkeleton} />
        </span>
    );
}
