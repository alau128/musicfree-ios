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

export interface IScoreContext {
    /** 规范化歌手名 → 收藏/历史/反馈综合分 */
    artistScores: Map<string, number>;
    /** 30 天内被提前跳过的规范化歌手名 */
    skippedArtists: Set<string>;
    /** 30 天内被提前跳过的歌曲签名 */
    skippedSignatures: Set<string>;
    /** 本批已选歌手计数 */
    artistCounts: Map<string, number>;
}

/**
 * 推荐 v2 统一打分（纯函数）：
 * 常听歌手亲和 + 歌单共现基础分 - skip 惩罚 - 单歌手疲劳。
 */
export function scoreCandidate(
    item: IMusic.IMusicItem,
    baseScore: number,
    ctx: IScoreContext,
) {
    const names = artistNamesOf(item).map(normalizeName);
    const affinity = names.reduce(
        (sum, name) => sum + (ctx.artistScores.get(name) ?? 0),
        0,
    );
    const skipPenalty = names.reduce(
        (sum, name) => sum + (ctx.skippedArtists.has(name) ? 1.5 : 0),
        0,
    );
    const exactSkip = ctx.skippedSignatures.has(signatureOf(item)) ? 3 : 0;
    const fatigue =
        names.reduce(
            (max, name) => Math.max(max, ctx.artistCounts.get(name) ?? 0),
            0,
        ) * 0.3;

    return baseScore + affinity * 0.35 - skipPenalty - exactSkip - fatigue;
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