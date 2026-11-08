// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    artistNamesOf,
    MAX_PER_ARTIST,
    normalizeName,
    shouldSkipCandidate,
    signatureOf,
} from "../aiDailyFilters";

function item(title: string, artist: string): IMusic.IMusicItem {
    return {
        id: `${title}-${artist}`,
        platform: "test",
        title,
        artist,
    } as IMusic.IMusicItem;
}

function context(overrides: Partial<{
    dislikedArtists: string[];
    knownSignatures: string[];
    usedSigs: string[];
    artistCounts: Array<[string, number]>;
}> = {}) {
    return {
        dislikedArtists: new Set(overrides.dislikedArtists ?? []),
        knownSignatures: new Set(overrides.knownSignatures ?? []),
        usedSigs: new Set(overrides.usedSigs ?? []),
        artistCounts: new Map(overrides.artistCounts ?? []),
    };
}

describe("normalizeName / signatureOf", () => {
    it("忽略大小写与空白", () => {
        expect(normalizeName("  Jay  Chou ")).toBe("jaychou");
    });

    it("签名由规范化标题与歌手组成", () => {
        expect(signatureOf(item("晴天", "周杰伦"))).toBe("晴天|周杰伦");
    });

    it("缺少歌手时不生成签名", () => {
        expect(signatureOf(item("晴天", ""))).toBe("");
    });

    it("多歌手按分隔符拆分", () => {
        expect(artistNamesOf(item("歌", "A / B、C,D;E&F"))).toEqual([
            "A",
            "B",
            "C",
            "D",
            "E",
            "F",
        ]);
    });
});

describe("shouldSkipCandidate", () => {
    it("跳过缺少歌手的候选", () => {
        expect(shouldSkipCandidate(item("歌", ""), context())).toBe(true);
    });

    it("跳过拉黑歌手 (大小写/空格不敏感)", () => {
        expect(
            shouldSkipCandidate(
                item("歌", "Bad Artist"),
                context({ dislikedArtists: ["badartist"] }),
            ),
        ).toBe(true);
    });

    it("跳过已收藏/已听过的歌曲签名", () => {
        expect(
            shouldSkipCandidate(
                item("晴天", "周杰伦"),
                context({ knownSignatures: ["晴天|周杰伦"] }),
            ),
        ).toBe(true);
    });

    it("跳过本批已出现的歌曲 (批内去重)", () => {
        expect(
            shouldSkipCandidate(
                item("晴天", "周杰伦"),
                context({ usedSigs: ["晴天|周杰伦"] }),
            ),
        ).toBe(true);
    });

    it("单歌手最多保留 MAX_PER_ARTIST 首", () => {
        const ctx = context({ artistCounts: [["周杰伦", MAX_PER_ARTIST]] });
        expect(shouldSkipCandidate(item("新歌", "周杰伦"), ctx)).toBe(true);
        const ctx2 = context({
            artistCounts: [["周杰伦", MAX_PER_ARTIST - 1]],
        });
        expect(shouldSkipCandidate(item("新歌", "周杰伦"), ctx2)).toBe(false);
    });

    it("跳过与搜索关键词同名的候选(防止把歌名当关键词搜回同名垃圾)", () => {
        expect(
            shouldSkipCandidate(item("深夜", "某人"), context(), "深夜"),
        ).toBe(true);
    });

    it("正常候选通过", () => {
        expect(shouldSkipCandidate(item("新歌", "新歌手"), context())).toBe(
            false,
        );
    });
});