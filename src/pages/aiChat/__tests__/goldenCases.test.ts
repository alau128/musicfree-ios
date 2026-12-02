// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { parseFirstJsonObject } from "../../../utils/aiJsonParse";
import {
    scoreCandidate,
    shouldSkipCandidate,
} from "../../aiDaily/aiDailyFilters";
import { JSON_GOLDEN_CASES, TOOL_GOLDEN_CASES } from "../goldenCases";
import { detectToolCalls } from "../toolRouter";

function item(title: string, artist: string): IMusic.IMusicItem {
    return {
        id: `${title}-${artist}`,
        platform: "test",
        title,
        artist,
    } as IMusic.IMusicItem;
}

function parseChat(content: string) {
    const parsed = parseFirstJsonObject<any>(content);
    if (
        !parsed ||
        typeof parsed.text !== "string" ||
        !Array.isArray(parsed.songs) ||
        !Array.isArray(parsed.keywords)
    ) {
        return null;
    }
    return parsed;
}

describe("AI golden cases", () => {
    it("工具路由（40+ 条中文指令）", () => {
        const failures: string[] = [];
        TOOL_GOLDEN_CASES.forEach(testCase => {
            const actual = detectToolCalls(testCase.input);
            const ok =
                JSON.stringify(actual) === JSON.stringify(testCase.expected);
            if (!ok) {
                failures.push(
                    `${testCase.input} => ${JSON.stringify(
                        actual,
                    )}，期望 ${JSON.stringify(testCase.expected)}`,
                );
            }
        });
        console.log(
            `[golden] tool ${TOOL_GOLDEN_CASES.length - failures.length}/${
                TOOL_GOLDEN_CASES.length
            }`,
        );
        expect(failures).toEqual([]);
    });

    it("聊天 JSON 解析（markdown/前后缀/转义/非法结构）", () => {
        const failures: string[] = [];
        JSON_GOLDEN_CASES.forEach(testCase => {
            const parsed = parseChat(testCase.content);
            const actualValid = parsed !== null;
            let ok = actualValid === testCase.valid;
            if (ok && parsed) {
                if (
                    testCase.text !== undefined &&
                    parsed.text !== testCase.text
                ) {
                    ok = false;
                }
                if (
                    testCase.songCount !== undefined &&
                    parsed.songs.length !== testCase.songCount
                ) {
                    ok = false;
                }
            }
            if (!ok) {
                failures.push(
                    `${JSON.stringify(testCase.content).slice(0, 60)} => valid=${actualValid}，期望 valid=${testCase.valid}`,
                );
            }
        });
        console.log(
            `[golden] json ${JSON_GOLDEN_CASES.length - failures.length}/${
                JSON_GOLDEN_CASES.length
            }`,
        );
        expect(failures).toEqual([]);
    });

    it("候选过滤（拉黑/已听/重复/配额/同名烂歌）", () => {
        const filterCases: Array<{
            title: string;
            artist: string;
            ctx: {
                dislikedArtists?: string[];
                knownSignatures?: string[];
                usedSigs?: string[];
                artistCounts?: Array<[string, number]>;
            };
            keyword?: string;
            expected: boolean;
        }> = [
            {
                title: "歌",
                artist: "",
                ctx: {},
                expected: true,
            },
            {
                title: "歌",
                artist: "Bad Artist",
                ctx: { dislikedArtists: ["badartist"] },
                expected: true,
            },
            {
                title: "晴天",
                artist: "周杰伦",
                ctx: { knownSignatures: ["晴天|周杰伦"] },
                expected: true,
            },
            {
                title: "晴天",
                artist: "周杰伦",
                ctx: { usedSigs: ["晴天|周杰伦"] },
                expected: true,
            },
            {
                title: "新歌",
                artist: "周杰伦",
                ctx: { artistCounts: [["周杰伦", 2]] },
                expected: true,
            },
            {
                title: "新歌",
                artist: "周杰伦",
                ctx: { artistCounts: [["周杰伦", 1]] },
                expected: false,
            },
            {
                title: "深夜",
                artist: "某人",
                ctx: {},
                keyword: "深夜",
                expected: true,
            },
            {
                title: "新歌",
                artist: "新歌手",
                ctx: {},
                expected: false,
            },
            {
                title: "新歌",
                artist: "A / B",
                ctx: { dislikedArtists: ["b"] },
                expected: true,
            },
            {
                title: "新歌",
                artist: "A、B",
                ctx: { artistCounts: [["b", 2]] },
                expected: true,
            },
        ];

        const failures: string[] = [];
        filterCases.forEach(testCase => {
            const actual = shouldSkipCandidate(
                item(testCase.title, testCase.artist),
                {
                    dislikedArtists: new Set(
                        testCase.ctx.dislikedArtists ?? [],
                    ),
                    knownSignatures: new Set(
                        testCase.ctx.knownSignatures ?? [],
                    ),
                    usedSigs: new Set(testCase.ctx.usedSigs ?? []),
                    artistCounts: new Map(
                        testCase.ctx.artistCounts ?? [],
                    ),
                },
                testCase.keyword,
            );
            if (actual !== testCase.expected) {
                failures.push(
                    `${testCase.title}-${testCase.artist} => ${actual}，期望 ${testCase.expected}`,
                );
            }
        });
        console.log(
            `[golden] filter ${filterCases.length - failures.length}/${
                filterCases.length
            }`,
        );
        expect(failures).toEqual([]);
    });

    it("推荐 v2 打分（亲和/skip/疲劳）", () => {
        const score = (
            title: string,
            artist: string,
            base: number,
            opts: {
                artistScores?: Array<[string, number]>;
                skippedArtists?: string[];
                skippedSignatures?: string[];
                artistCounts?: Array<[string, number]>;
            } = {},
        ) =>
            scoreCandidate(item(title, artist), base, {
                artistScores: new Map(opts.artistScores ?? []),
                skippedArtists: new Set(opts.skippedArtists ?? []),
                skippedSignatures: new Set(
                    opts.skippedSignatures ?? [],
                ),
                artistCounts: new Map(opts.artistCounts ?? []),
            });

        expect(
            score("新歌", "周杰伦", 1, {
                artistScores: [["周杰伦", 4]],
            }),
        ).toBeGreaterThan(score("新歌", "周杰伦", 1));

        expect(
            score("新歌", "周杰伦", 1, {
                skippedArtists: ["周杰伦"],
            }),
        ).toBeLessThan(score("新歌", "周杰伦", 1));

        expect(
            score("新歌", "周杰伦", 1, {
                skippedSignatures: ["新歌|周杰伦"],
            }),
        ).toBeLessThan(score("新歌", "周杰伦", 1));

        expect(
            score("新歌", "周杰伦", 1, {
                artistCounts: [["周杰伦", 2]],
            }),
        ).toBeLessThan(score("新歌", "周杰伦", 1));

        expect(score("新歌", "周杰伦", 3)).toBe(3);
    });
});