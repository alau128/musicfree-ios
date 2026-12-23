// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    getThemePreset,
    isRetiredThemeId,
    RETIRED_FALLBACK_THEME_ID,
    RETIRED_THEME_IDS,
    THEME_PRESETS,
} from "../themePresets";

const PRESET_IDS = [
    "cupertino-records",
    "al-disc",
    "al-pod",
];

describe("THEME_PRESETS", () => {
    it("三套主题 ID 唯一且完整", () => {
        expect(THEME_PRESETS.map(preset => preset.id)).toEqual(PRESET_IDS);
    });

    it("已下架主题不在列表且不可解析", () => {
        RETIRED_THEME_IDS.forEach(id => {
            expect(isRetiredThemeId(id)).toBe(true);
            expect(getThemePreset(id)).toBe(undefined);
            expect(PRESET_IDS.includes(id)).toBe(false);
        });
        expect(isRetiredThemeId(RETIRED_FALLBACK_THEME_ID)).toBe(false);
    });

    it("每个主题都有完整 scene 调色板 (主题不是单纯换色)", () => {
        THEME_PRESETS.forEach(preset => {
            expect(preset.scene.bg).toBeTruthy();
            expect(preset.scene.surface).toBeTruthy();
            expect(preset.scene.text).toBeTruthy();
            expect(preset.scene.lime).toBeTruthy();
            expect(preset.scene.rail.starred).toBeTruthy();
            expect(preset.colors.primary).toBeTruthy();
            expect(preset.colors.backdrop).toBeTruthy();
        });
    });

    it("按 ID 获取主题", () => {
        PRESET_IDS.forEach(id => {
            expect(getThemePreset(id)?.id).toBe(id);
        });
    });

    it("未知 / 空主题返回 undefined (由调用方回退 mono)", () => {
        expect(getThemePreset("unknown-theme")).toBe(undefined);
        expect(getThemePreset("")).toBe(undefined);
        expect(getThemePreset(undefined)).toBe(undefined);
    });
});