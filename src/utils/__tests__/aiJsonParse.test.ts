/* eslint-disable quotes -- 测试夹具大量使用 JSON 字符串 */
// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { extractStreamingText, parseFirstJsonObject } from "../aiJsonParse";

describe("parseFirstJsonObject", () => {
    it("解析纯 JSON", () => {
        const parsed = parseFirstJsonObject<{
            text: string;
            songs: Array<{ title: string }>;
        }>('{"text":"你好","songs":[{"title":"晴天"}]}');
        expect(parsed?.text).toBe("你好");
        expect(parsed?.songs?.[0]?.title).toBe("晴天");
    });

    it("剥掉 markdown 代码块", () => {
        const parsed = parseFirstJsonObject<{ text: string }>(
            '```json\n{"text":"夜晚适合听爵士"}\n```',
        );
        expect(parsed?.text).toBe("夜晚适合听爵士");
    });

    it("忽略 JSON 前后的解释文字", () => {
        const parsed = parseFirstJsonObject<{ text: string }>(
            '好的，这是推荐：{"text":"出发"} 希望你喜欢',
        );
        expect(parsed?.text).toBe("出发");
    });

    it("不完整 JSON 返回 null", () => {
        expect(parseFirstJsonObject('{"text":"还没写完')).toBe(null);
    });

    it("非 JSON 文本返回 null", () => {
        expect(parseFirstJsonObject("今天天气不错")).toBe(null);
    });

    it("缺少字段时由调用方校验 (parser 不补默认值)", () => {
        const parsed = parseFirstJsonObject<{ text?: string }>("{}");
        expect(parsed).toEqual({});
        expect(parsed?.text).toBeUndefined();
    });
});

describe("extractStreamingText", () => {
    it("从流式片段提取 text 字段, 不暴露 JSON 原文", () => {
        expect(extractStreamingText('{"text":"深')).toBe("深");
        expect(extractStreamingText('{"text":"深夜适合')).toBe("深夜适合");
    });

    it("处理转义字符与 unicode", () => {
        expect(extractStreamingText('{"text":"第一行\\n第二行')).toBe(
            "第一行\n第二行",
        );
        expect(extractStreamingText('{"text":"\\u4f60\\u597d')).toBe("你好");
        expect(extractStreamingText('{"text":"他说\\"走\\""}')).toBe(
            '他说"走"',
        );
    });

    it("字段未出现或非字符串时返回空串", () => {
        expect(extractStreamingText("")).toBe("");
        expect(extractStreamingText('{"songs":[]}')).toBe("");
        expect(extractStreamingText('{"text":123}')).toBe("");
    });

    it("JSON 原文不会出现在输出中", () => {
        const raw = '{"text":"推荐三首","songs":[{"title":"A"}]}';
        const text = extractStreamingText(raw);
        expect(text).toBe("推荐三首");
        expect(text.includes("{")).toBe(false);
        expect(text.includes("songs")).toBe(false);
    });
});