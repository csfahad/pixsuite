import { Skeleton } from "@/components/ui/skeleton";
import home from "@/modules/home/home.module.css";
import styles from "./account.module.css";

export function AccountPanelSkeleton() {
    return (
        <div className={`${styles.panel} ${styles.skeleton}`} role="status">
            <p className="sr-only">Loading your account…</p>
            <span aria-hidden />
            <span aria-hidden />
            <span aria-hidden />
        </div>
    );
}

export default function AccountSkeleton() {
    return (
        <main className={`${home.surface} ${styles.page}`} aria-busy="true">
            <div className={styles.container}>
                <header className={styles.pageHeader}>
                    <h1>Account settings</h1>
                </header>
                <div className={styles.layout}>
                    <div className={styles.navigation}>
                        <Skeleton className={styles.navSkeleton} />
                        <Skeleton className={styles.navSkeleton} />
                    </div>
                    <div className={styles.content}>
                        <Skeleton className={styles.titleSkeleton} />
                        <AccountPanelSkeleton />
                    </div>
                </div>
            </div>
        </main>
    );
}
