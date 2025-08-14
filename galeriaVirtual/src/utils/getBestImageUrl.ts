export function getBestImageUrl(
    versions: Array<{ type: string; filePath?: string | null }> = [],
    prefer: string[] = ['thumbnail', 'preview']
): string {
    if (!Array.isArray(versions) || versions.length === 0) {
        return '/placeholder-artwork.webp';
    }

    for (const type of prefer) {
        const match = versions.find(
            (v) => v?.type === type && typeof v.filePath === 'string' && v.filePath.trim() !== ''
        );
        if (match?.filePath) {
            return match.filePath.trim();
        }
    }

    return '/placeholder-artwork.webp';
}
