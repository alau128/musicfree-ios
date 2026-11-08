/**
 * AI 日推候选过滤 (纯函数, 便于单测)。
 * 规则: 拉黑歌手 / 已收藏或已播放 / 本批重复 / 单歌手配额 / 关键词同名烂歌。
 */

export const MAX_PER_ARTIST = 2;

const ARTIST_SPLIT_RE = /[/、,;&]/;

export interface ICandidateFilterContext {
    dislikedArtists: Set<string>;
    knownSignatures: Set<string>;
    usedSigs: Set<string>;
    artistCounts: Map<string, number>;
}

export function normalizeName(value?: string | null) {
    return (value ?? "").toLowerCase().replace(/\s+/g, "");
}

export function artistNamesOf(item: IMusic.IMusicItem): string[] {
    return (item.artist ?? "")
        .split(ARTIST_SPLIT_RE)
        .map(it => it.trim())
        .filter(Boolean);
}

export function signatureOf(item: IMusic.IMusicItem) {
    const title = normalizeName(item.title);
    const artist = normalizeName(item.artist);
    return title && artist ? `${title}|${artist}` : "";
}

export function shouldSkipCandidate(
    item: IMusic.IMusicItem,
    ctx: ICandidateFilterContext,
    literalSearchTerm?: string,
) {
    const names = artistNamesOf(item);
    if (!names.length) {
        return true;
    }
    const normalizedNames = names.map(normalizeName);
    if (normalizedNames.some(name => ctx.dislikedArtists.has(name))) {
        return true;
    }
    const signature = signatureOf(item);
    if (
        !signature ||
        ctx.knownSignatures.has(signature) ||
        ctx.usedSigs.has(signature)
    ) {
        return true;
    }
    if (
        literalSearchTerm &&
        normalizeName(item.title) === normalizeName(literalSearchTerm)
    ) {
        return true;
    }
    const artistCount = normalizedNames.reduce(
        (max, name) => Math.max(max, ctx.artistCounts.get(name) ?? 0),
        0,
    );
    return artistCount >= MAX_PER_ARTIST;
}