// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    clampRatio,
    clampSeekSeconds,
    secondsFromRatio,
} from "../playerMath";

describe("clampRatio", () => {
    it("限制到 [0, 1]", () => {
        expect(clampRatio(-1)).toBe(0);
        expect(clampRatio(0)).toBe(0);
        expect(clampRatio(0.5)).toBe(0.5);
        expect(clampRatio(1)).toBe(1);
        expect(clampRatio(2)).toBe(1);
    });

    it("NaN / Infinity 归零", () => {
        expect(clampRatio(NaN)).toBe(0);
        expect(clampRatio(Infinity)).toBe(0);
        expect(clampRatio(-Infinity)).toBe(0);
    });
});

describe("secondsFromRatio", () => {
    it("按时长换算", () => {
        expect(secondsFromRatio(200, 0.25)).toBe(50);
        expect(secondsFromRatio(200, 0)).toBe(0);
        expect(secondsFromRatio(200, 1)).toBe(200);
    });

    it("越界比例被裁剪", () => {
        expect(secondsFromRatio(100, 3)).toBe(100);
        expect(secondsFromRatio(100, -3)).toBe(0);
    });

    it("duration 非法时返回 null, 调用方跳过 seek", () => {
        expect(secondsFromRatio(0, 0.5)).toBe(null);
        expect(secondsFromRatio(NaN, 0.5)).toBe(null);
        expect(secondsFromRatio(-10, 0.5)).toBe(null);
    });
});

describe("clampSeekSeconds", () => {
    it("限制在 [0, duration]", () => {
        expect(clampSeekSeconds(180, 90)).toBe(90);
        expect(clampSeekSeconds(180, -5)).toBe(0);
        expect(clampSeekSeconds(180, 500)).toBe(180);
    });

    it("NaN 秒数回到 0", () => {
        expect(clampSeekSeconds(180, NaN)).toBe(0);
    });

    it("duration 非法时返回 null", () => {
        expect(clampSeekSeconds(0, 10)).toBe(null);
        expect(clampSeekSeconds(NaN, 10)).toBe(null);
    });
});