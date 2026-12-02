/**
 * AI 本地评测 Golden Cases（C1）
 *
 * 这里放确定性的用例：工具路由、JSON 解析。
 * 推荐过滤/打分的用例在 goldenCases.test.ts 里就地构造。
 * 运行：npm run test:ai-golden
 */
import type { IAiToolCall } from "./toolRouter";

export interface IToolGoldenCase {
    input: string;
    expected: IAiToolCall[] | null;
    note?: string;
}

export const TOOL_GOLDEN_CASES: IToolGoldenCase[] = [
    { input: "暂停", expected: [{ tool: "pause" }] },
    { input: "暂停播放", expected: [{ tool: "pause" }] },
    { input: "暂停一下", expected: [{ tool: "pause" }] },
    { input: "停一下", expected: [{ tool: "pause" }] },
    { input: "别放了", expected: [{ tool: "pause" }] },
    { input: "继续", expected: [{ tool: "resume" }] },
    { input: "继续播放", expected: [{ tool: "resume" }] },
    { input: "接着放", expected: [{ tool: "resume" }] },
    { input: "恢复播放", expected: [{ tool: "resume" }] },
    { input: "播放", expected: [{ tool: "resume" }] },
    { input: "播放这首歌", expected: [{ tool: "resume" }] },
    { input: "播放当前歌曲", expected: [{ tool: "resume" }] },
    { input: "下一首", expected: [{ tool: "next" }] },
    { input: "切歌", expected: [{ tool: "next" }] },
    { input: "换一首", expected: [{ tool: "next" }] },
    { input: "上一首", expected: [{ tool: "previous" }] },
    { input: "上一曲", expected: [{ tool: "previous" }] },
    {
        input: "播放晴天",
        expected: [{ tool: "play", arg: "晴天" }],
    },
    {
        input: "放一首周杰伦的晴天",
        expected: [{ tool: "play", arg: "周杰伦的晴天" }],
    },
    {
        input: "来一首 City Pop",
        expected: [{ tool: "play", arg: "City Pop" }],
    },
    {
        input: "我想听林俊杰",
        expected: [{ tool: "play", arg: "林俊杰" }],
    },
    {
        input: "听一下稻香",
        expected: [{ tool: "play", arg: "稻香" }],
    },
    {
        input: "搜索周杰伦 晴天",
        expected: [{ tool: "search", arg: "周杰伦 晴天" }],
    },
    {
        input: "搜一下 稻香",
        expected: [{ tool: "search", arg: "稻香" }],
    },
    {
        input: "找一下 起风了",
        expected: [{ tool: "search", arg: "起风了" }],
    },
    {
        input: "定时30分钟",
        expected: [{ tool: "set_timer", minutes: 30 }],
    },
    {
        input: "30分钟后关闭",
        expected: [{ tool: "set_timer", minutes: 30 }],
    },
    {
        input: "过10分钟停止",
        expected: [{ tool: "set_timer", minutes: 10 }],
    },
    {
        input: "定时 5 分钟",
        expected: [{ tool: "set_timer", minutes: 5 }],
    },
    {
        input: "定时关闭20分钟",
        expected: [{ tool: "set_timer", minutes: 20 }],
    },
    {
        input: "20 分钟后关掉",
        expected: [{ tool: "set_timer", minutes: 20 }],
    },
    { input: "取消定时", expected: [{ tool: "cancel_timer" }] },
    { input: "关闭定时", expected: [{ tool: "cancel_timer" }] },
    { input: "取消倒计时", expected: [{ tool: "cancel_timer" }] },
    { input: "收藏这首歌", expected: [{ tool: "favorite" }] },
    { input: "下载这首歌", expected: [{ tool: "download" }] },
    { input: "播放音乐", expected: null },
    {
        input: "推荐几首适合跑步的歌",
        expected: null,
        note: "场景推荐交给模型",
    },
    {
        input: "播放列表怎么用",
        expected: null,
        note: "问功能，不是点歌",
    },
    {
        input: "下一首是什么歌",
        expected: null,
        note: "不是精确的下一首指令",
    },
    { input: "今天天气怎么样", expected: null },
    {
        input: "我想听点安静的",
        expected: null,
        note: "氛围描述交给模型",
    },
    { input: "放点适合下雨天的歌", expected: null },
    { input: "给我来一首晴天", expected: null },
    { input: "播放周杰伦", expected: [{ tool: "play", arg: "周杰伦" }] },
    { input: "来首陈奕迅", expected: [{ tool: "play", arg: "陈奕迅" }] },
];

export interface IJsonGoldenCase {
    content: string;
    valid: boolean;
    text?: string;
    songCount?: number;
    note?: string;
}

export const JSON_GOLDEN_CASES: IJsonGoldenCase[] = [
    {
        content: "{\"text\":\"hi\",\"songs\":[],\"keywords\":[]}",
        valid: true,
        text: "hi",
        songCount: 0,
    },
    {
        content:
            "```json\n{\"text\":\"你好\",\"songs\":[{\"title\":\"晴天\",\"artist\":\"周杰伦\"}],\"keywords\":[\"华语\"]}\n```",
        valid: true,
        text: "你好",
        songCount: 1,
    },
    {
        content:
            "好的，这是结果：{\"text\":\"来了\",\"songs\":[],\"keywords\":[]} 希望你喜欢",
        valid: true,
        text: "来了",
        songCount: 0,
    },
    {
        content:
            "{\"text\":\"包含\\\"引号\\\"的回复\",\"songs\":[],\"keywords\":[]}",
        valid: true,
        text: "包含\"引号\"的回复",
        songCount: 0,
    },
    {
        content:
            "{\"text\":\"带括号 { 的文本\",\"songs\":[{\"title\":\"A\",\"artist\":\"B\"}],\"keywords\":[]}",
        valid: true,
        text: "带括号 { 的文本",
        songCount: 1,
    },
    {
        content: "{\"text\":123,\"songs\":[],\"keywords\":[]}",
        valid: false,
        note: "text 不是字符串",
    },
    {
        content: "{\"text\":\"hi\",\"songs\":\"bad\",\"keywords\":[]}",
        valid: false,
        note: "songs 不是数组",
    },
    {
        content: "",
        valid: false,
    },
    {
        content: "not json at all",
        valid: false,
    },
    {
        content:
            "{\"text\":\"a\",\"songs\":[],\"keywords\":[]}{\"text\":\"b\",\"songs\":[],\"keywords\":[]}",
        valid: false,
        note: "多个对象无法整体解析",
    },
    {
        content: "{\"text\":\"缺 songs\",\"keywords\":[]}",
        valid: false,
    },
    {
        content: "{\"text\":\"缺 keywords\",\"songs\":[]}",
        valid: false,
    },
];