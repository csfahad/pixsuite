"use client";

import { ChevronDown, Download, FileImage } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import home from "@/modules/home/home.module.css";
import type { ExportFormat } from "./export-format";
import styles from "./editor.module.css";

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
    { id: "png", label: "PNG", hint: "Keeps transparency" },
    { id: "jpg", label: "JPG", hint: "Smaller file" },
];

export default function ExportMenu({
    disabled,
    exporting,
    onExport,
}: {
    disabled: boolean;
    exporting: ExportFormat | null;
    onExport: (format: ExportFormat) => void;
}) {
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild disabled={disabled}>
                <Button
                    type="button"
                    className={styles.button}
                    aria-busy={exporting !== null}
                >
                    <Download aria-hidden />
                    <span className={styles.downloadLabel}>
                        {exporting
                            ? `Preparing ${exporting.toUpperCase()}…`
                            : "Download"}
                    </span>
                    <ChevronDown
                        size={14}
                        className={styles.downloadChevron}
                        aria-hidden
                    />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className={`${home.surface} ${styles.menu}`}
            >
                {FORMATS.map((format) => (
                    <DropdownMenuItem
                        key={format.id}
                        className={styles.menuItem}
                        onSelect={() => onExport(format.id)}
                    >
                        <FileImage size={16} aria-hidden />
                        <span className={styles.menuLabel}>
                            Download {format.label}
                        </span>
                        <span className={styles.menuHint}>{format.hint}</span>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
