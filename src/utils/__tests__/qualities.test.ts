// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { getQualityOrder, qualityKeys, qualityText } from "../qualities";

describe("qualities", () => {
    it("包含母带档位且顺序从低到高", () => {
        expect(qualityKeys).toEqual([
            "low",
            "standard",
            "high",
            "super",
            "master",
        ]);
        expect(qualityText.master).toBe("母带音质");
    });

    it("母带缺失时优先回退到其它高音质", () => {
        expect(getQualityOrder("master", "asc")).toEqual([
            "master",
            "super",
            "high",
            "standard",
            "low",
        ]);
    });

    it("标准音质缺失时按偏好向上或向下回退", () => {
        expect(getQualityOrder("standard", "asc")).toEqual([
            "standard",
            "high",
            "super",
            "master",
            "low",
        ]);
        expect(getQualityOrder("standard", "desc")).toEqual([
            "standard",
            "low",
            "high",
            "super",
            "master",
        ]);
    });
});