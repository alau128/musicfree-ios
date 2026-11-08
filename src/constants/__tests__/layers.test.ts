// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { ELEVATION, Z_INDEX } from "../layers";

describe("层级常量", () => {
    it("Panel / Dialog 必须高于纸本 WebView 宿主", () => {
        expect(ELEVATION.panel).toBeGreaterThan(ELEVATION.paperPlayerHost);
        expect(ELEVATION.dialog).toBeGreaterThan(ELEVATION.panel);
    });

    it("迷你播放器低于播放器宿主, 抽屉高于宿主", () => {
        expect(ELEVATION.paperMiniPlayer).toBeLessThan(
            ELEVATION.paperPlayerHost,
        );
        expect(ELEVATION.paperDrawer).toBeGreaterThan(
            ELEVATION.paperPlayerHost,
        );
    });

    it("zIndex 顺序: 宿主 < Panel < Dialog < Portal", () => {
        expect(Z_INDEX.paperPlayerHost).toBeLessThan(Z_INDEX.panelMask);
        expect(Z_INDEX.panelMask).toBeLessThan(Z_INDEX.dialogMask);
        expect(Z_INDEX.dialogMask).toBeLessThan(Z_INDEX.portal);
    });

    it("Toast 与 Portal 位于最顶层", () => {
        expect(Z_INDEX.toast).toBeGreaterThanOrEqual(Z_INDEX.dialog);
        expect(ELEVATION.toast).toBeGreaterThan(ELEVATION.dialog);
    });
});