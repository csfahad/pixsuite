import type { Metadata } from "next";
import { Suspense } from "react";
import SignInScreen, { SignInView } from "./sign-in-screen";

export const metadata: Metadata = {
    title: "Sign in | PixSuite",
};

export default function SignInPage() {
    return (
        <Suspense
            fallback={<SignInView busy actionLabel="Checking your session…" />}
        >
            <SignInScreen />
        </Suspense>
    );
}
