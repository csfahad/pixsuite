"use client";

import { useId, useSyncExternalStore, type KeyboardEvent } from "react";
import { Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { numberFormat, type ToolItem } from "./tools";
import styles from "./editor.module.css";

interface PromptComposerProps {
    tool: ToolItem;
    value: string;
    disabled: boolean;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onCancel: () => void;
}

const noop = () => () => {};
const isApplePlatform = () =>
    /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);

export default function PromptComposer({
    tool,
    value,
    disabled,
    onChange,
    onSubmit,
    onCancel,
}: PromptComposerProps) {
    const fieldId = useId();
    const hintId = useId();
    const apple = useSyncExternalStore(noop, isApplePlatform, () => false);
    const Icon = tool.icon;
    const canSubmit = !!value.trim() && !disabled;

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
            return;
        }
        if (
            event.key === "Enter" &&
            (event.metaKey || event.ctrlKey) &&
            !event.nativeEvent.isComposing
        ) {
            event.preventDefault();
            if (canSubmit) onSubmit();
        }
    };

    return (
        <form
            className={styles.composer}
            onSubmit={(event) => {
                event.preventDefault();
                if (canSubmit) onSubmit();
            }}
        >
            <div className={styles.composerHead}>
                <label htmlFor={fieldId}>
                    <Icon size={15} aria-hidden />
                    {tool.prompt?.label ?? "Describe your edit"}
                </label>
                <span className={styles.cost}>
                    <Zap size={11} aria-hidden />
                    {numberFormat.format(tool.credits)} credits
                </span>
            </div>
            <textarea
                id={fieldId}
                name="prompt"
                value={value}
                rows={2}
                autoFocus
                autoComplete="off"
                enterKeyHint="done"
                placeholder={`${tool.prompt?.placeholder ?? "Describe the change"}…`}
                aria-describedby={hintId}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={handleKeyDown}
            />
            <div className={styles.composerFoot}>
                <p id={hintId} className={styles.shortcut}>
                    <span className={styles.finePointerOnly}>
                        <kbd>{apple ? "⌘" : "Ctrl"}</kbd> <kbd>↵</kbd> to apply
                        · <kbd>Esc</kbd> to cancel
                    </span>
                </p>
                <Button
                    type="button"
                    variant="ghost"
                    className={styles.button}
                    onClick={onCancel}
                >
                    Cancel
                </Button>
                <Button
                    type="submit"
                    className={styles.button}
                    disabled={!canSubmit}
                >
                    Apply edit
                </Button>
            </div>
        </form>
    );
}
