import { BrandMark } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import home from "@/modules/home/home.module.css";
import styles from "./editor.module.css";

// Tool counts per category and label widths, mirroring the real rail.
const RAIL = [
    [132, 150, 128, 72, 116],
    [92, 64, 86, 140],
    [76, 80],
];

export default function EditorSkeleton() {
    return (
        <main className={`${home.surface} ${styles.page}`} aria-busy="true">
            <p className="sr-only" role="status">
                Loading the editor…
            </p>
            <div className={styles.container}>
                <div className={styles.workbench}>
                    <div className={styles.bar}>
                        <span className={styles.document}>
                            <BrandMark
                                className={styles.documentMark}
                                aria-hidden="true"
                            />
                            <span className={styles.documentEmpty}>
                                Untitled
                            </span>
                        </span>
                        <div className={styles.barActions}>
                            <Skeleton className={styles.skButton} />
                        </div>
                    </div>

                    <div className={styles.stageColumn}>
                        <div className={styles.canvasToolbar} />
                        <div className={styles.stage}>
                            <div className={styles.dropzone}>
                                <div className={styles.dropzoneBody}>
                                    <Skeleton className={styles.skIcon} />
                                    <Skeleton className={styles.skTitle} />
                                    <Skeleton className={styles.skText} />
                                    <Skeleton className={styles.skAction} />
                                </div>
                            </div>
                        </div>
                        <div className={styles.canvasFooter} />
                    </div>

                    <div className={styles.status}>
                        <Skeleton className={styles.skStatus} />
                    </div>

                    <div className={styles.tools}>
                        <div className={styles.railHeader}>
                            <span className={styles.railTitle}>Tools</span>
                        </div>
                        {RAIL.map((widths, category) => (
                            <div key={category} className={styles.category}>
                                <div className={styles.skCategory}>
                                    <Skeleton
                                        className={styles.skCategoryLabel}
                                    />
                                </div>
                                <div className={styles.toolList}>
                                    {widths.map((width, index) => (
                                        <div
                                            key={index}
                                            className={styles.skToolRow}
                                        >
                                            <Skeleton
                                                className={styles.skToolIcon}
                                            />
                                            <Skeleton
                                                className={styles.skLine}
                                                style={{ width }}
                                            />
                                            <Skeleton
                                                className={styles.skToolMeta}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className={styles.edits}>
                        <div className={styles.section}>
                            <span className={styles.sectionHead}>Photo</span>
                            <Skeleton className={styles.skLine} />
                            <Skeleton className={styles.skLineShort} />
                        </div>
                        <div className={styles.section}>
                            <span className={styles.sectionHead}>
                                Edit stack
                            </span>
                            <Skeleton className={styles.skLine} />
                            <Skeleton className={styles.skLineShort} />
                        </div>
                        <div className={styles.plan}>
                            <Skeleton className={styles.planSkeleton} />
                            <Skeleton className={styles.meterSkeleton} />
                            <Skeleton className={styles.meterSkeleton} />
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
