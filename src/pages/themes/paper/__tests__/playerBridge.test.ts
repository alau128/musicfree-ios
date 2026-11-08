/* eslint-disable quotes -- 测试夹具大量使用 JSON 字符串 */
// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { parsePaperPlayerMessage } from "../playerBridge";

describe("parsePaperPlayerMessage", () => {
    it("解析简单事件", () => {
        expect(parsePaperPlayerMessage('{"type":"toggle"}')).toEqual({
            type: "toggle",
        });
        expect(parsePaperPlayerMessage('{"type":"more"}')).toEqual({
            type: "more",
        });
    });

    it("seek 比例裁剪到 [0, 1]", () => {
        expect(
            parsePaperPlayerMessage('{"type":"seek","ratio":0.5}'),
        ).toEqual({ type: "seek", ratio: 0.5 });
        expect(
            parsePaperPlayerMessage('{"type":"seek","ratio":3}'),
        ).toEqual({ type: "seek", ratio: 1 });
        expect(
            parsePaperPlayerMessage('{"type":"seek","ratio":-2}'),
        ).toEqual({ type: "seek", ratio: 0 });
    });

    it("heroTarget 需要四个数字", () => {
        expect(
            parsePaperPlayerMessage(
                '{"type":"heroTarget","x":1,"y":2,"width":3,"height":4}',
            ),
        ).toEqual({ type: "heroTarget", x: 1, y: 2, width: 3, height: 4 });
        expect(
            parsePaperPlayerMessage('{"type":"heroTarget","x":1}'),
        ).toBe(null);
    });

    it("未知事件 / 非法 JSON / 非字符串返回 null", () => {
        expect(parsePaperPlayerMessage('{"type":"explode"}')).toBe(null);
        expect(parsePaperPlayerMessage("{")).toBe(null);
        expect(parsePaperPlayerMessage(undefined)).toBe(null);
        expect(parsePaperPlayerMessage(123)).toBe(null);
        expect(parsePaperPlayerMessage('{"ratio":0.5}')).toBe(null);
    });

    it("seek 比值非数字时拒绝", () => {
        expect(
            parsePaperPlayerMessage('{"type":"seek","ratio":"0.5"}'),
        ).toBe(null);
        expect(parsePaperPlayerMessage('{"type":"seek"}')).toBe(null);
    });
});