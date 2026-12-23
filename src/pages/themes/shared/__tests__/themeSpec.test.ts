// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    getThemeSpec,
    THEME_SPECS,
    ThemeSpecId,
} from "../themeSpecData";

const IDS: ThemeSpecId[] = [
    "cupertino-records",
    "after-hours-orbit",
    "picture-palace",
    "paper-record-store",
    "al-disc",
    "al-pod",
    "al-folio",
];

describe("getThemeSpec", () => {
    it("七套主题 ID 映射到自身", () => {
        IDS.forEach(id => {
            expect(getThemeSpec(id).id).toBe(id);
        });
    });

    it("每套主题保留独立的播放器规格", () => {
        expect(getThemeSpec("cupertino-records").player.controls).toBe(
            "circle",
        );
        expect(getThemeSpec("after-hours-orbit").player.controls).toBe(
            "glass",
        );
        expect(getThemeSpec("picture-palace").player.controls).toBe(
            "brass",
        );
        expect(getThemeSpec("paper-record-store").player.controls).toBe(
            "paper",
        );
        expect(getThemeSpec("paper-record-store").font.display).toBe(
            "NotoSerifSC",
        );
        expect(getThemeSpec("al-disc").player.controls).toBe("disc");
        expect(getThemeSpec("al-pod").player.controls).toBe("wheel");
        expect(getThemeSpec("al-folio").player.controls).toBe("folio");
    });

    it("未知 / 空 ID 回退 mono", () => {
        expect(getThemeSpec("unknown").id).toBe("mono");
        expect(getThemeSpec(null).id).toBe("mono");
        expect(getThemeSpec(undefined).id).toBe("mono");
    });

    it("所有主题的尺寸 token 完整", () => {
        Object.values(THEME_SPECS).forEach(spec => {
            expect(spec.space.pageX).toBeGreaterThan(0);
            expect(spec.radius.pill).toBe(999);
            expect(spec.type.body.size).toBeGreaterThan(0);
            expect(spec.motion.sheet).toBeGreaterThan(0);
        });
    });
});