export type ExportFormat = "png" | "jpg";

export function withExportFormat(url: string, format: ExportFormat): string {
    const step = `f-${format}`;
    const hashAt = url.indexOf("#");
    const base = hashAt === -1 ? url : url.slice(0, hashAt);
    const hash = hashAt === -1 ? "" : url.slice(hashAt);
    const tr = /([?&])tr=([^&]*)/.exec(base);
    if (tr) {
        const end = tr.index + tr[0].length;
        const joined = tr[2] ? `${tr[2]}:${step}` : step;
        return `${base.slice(0, tr.index)}${tr[1]}tr=${joined}${base.slice(end)}${hash}`;
    }
    return `${base}${base.includes("?") ? "&" : "?"}tr=${step}${hash}`;
}
