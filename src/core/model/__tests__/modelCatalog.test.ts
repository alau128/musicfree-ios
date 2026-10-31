// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    DEFAULT_MODEL,
    IModelInfo,
    recommendModel,
    transitionSetup,
    validateModelFile,
} from "../modelCatalog";

function makeModel(
    id: string,
    quality: number,
    sizeBytes: number,
    minRamGB: number,
): IModelInfo {
    return {
        ...DEFAULT_MODEL,
        id,
        name: id,
        fileName: `${id}.gguf`,
        sizeBytes,
        minRamGB,
        quality,
    };
}

const MODELS = [
    makeModel("q6", 3, 2.7e9, 12),
    makeModel("q4", 2, 1.93e9, 8),
    makeModel("q2", 1, 1.3e9, 6),
];

const GB = 1024 ** 3;

describe("recommendModel", () => {
    it("存储连最轻量档都不够时拦截", () => {
        const result = recommendModel(
            { totalRamBytes: 16 * GB, freeStorageBytes: 2e9 },
            MODELS,
        );
        expect(result.level).toBe("insufficient_storage");
    });

    it("存储读数未知时不拦截", () => {
        const result = recommendModel(
            { totalRamBytes: 16 * GB, freeStorageBytes: 0 },
            MODELS,
        );
        expect(result.level).toBe("recommended");
        expect(result.model.id).toBe("q6");
    });

    it("16GB 内存推荐最高质量档", () => {
        const result = recommendModel(
            { totalRamBytes: 16 * GB, freeStorageBytes: 64 * GB },
            MODELS,
        );
        expect(result.level).toBe("recommended");
        expect(result.model.id).toBe("q6");
    });

    it("8GB 内存推荐标准档", () => {
        const result = recommendModel(
            { totalRamBytes: 8 * GB, freeStorageBytes: 64 * GB },
            MODELS,
        );
        expect(result.model.id).toBe("q4");
    });

    it("8GB 机型实际 7.4GiB 仍推荐标准档", () => {
        const result = recommendModel(
            { totalRamBytes: 7.4 * GB, freeStorageBytes: 64 * GB },
            MODELS,
        );
        expect(result.model.id).toBe("q4");
    });

    it("6GB 内存推荐轻量档", () => {
        const result = recommendModel(
            { totalRamBytes: 6 * GB, freeStorageBytes: 64 * GB },
            MODELS,
        );
        expect(result.model.id).toBe("q2");
    });

    it("4GB 内存时提示先用基础功能", () => {
        const result = recommendModel(
            { totalRamBytes: 4 * GB, freeStorageBytes: 64 * GB },
            MODELS,
        );
        expect(result.level).toBe("low_ram");
        expect(result.message).toContain("内存");
    });

    it("存储只够轻量档时降级推荐", () => {
        const result = recommendModel(
            { totalRamBytes: 16 * GB, freeStorageBytes: 3.4e9 },
            MODELS,
        );
        expect(result.level).toBe("recommended");
        expect(result.model.id).toBe("q2");
    });

    it("真实目录: 16GB 推荐 Q6", () => {
        const result = recommendModel({
            totalRamBytes: 16 * GB,
            freeStorageBytes: 300e9,
        });
        expect(result.model.id).toBe("qwen2.5-3b-music-q6_k");
    });

    it("真实目录: 8GB 推荐 Q4", () => {
        const result = recommendModel({
            totalRamBytes: 8 * GB,
            freeStorageBytes: 300e9,
        });
        expect(result.model.id).toBe("qwen2.5-3b-music-q4_k_m");
    });

    it("真实目录: 6GB 推荐 Q2", () => {
        const result = recommendModel({
            totalRamBytes: 6 * GB,
            freeStorageBytes: 300e9,
        });
        expect(result.model.id).toBe("qwen2.5-3b-music-q2_k");
    });
});

describe("transitionSetup", () => {
    it("下载/校验/完成主链路", () => {
        let state = transitionSetup("none", "start");
        expect(state).toBe("downloading");
        state = transitionSetup(state, "verifying");
        expect(state).toBe("verifying");
        state = transitionSetup(state, "ready");
        expect(state).toBe("installed");
    });

    it("取消回到 none, 失败进入 failed", () => {
        expect(transitionSetup("downloading", "cancel")).toBe("none");
        expect(transitionSetup("verifying", "fail")).toBe("failed");
    });

    it("跳过与删除进入 skipped", () => {
        expect(transitionSetup("none", "skip")).toBe("skipped");
        expect(transitionSetup("installed", "delete")).toBe("skipped");
    });

});

describe("validateModelFile", () => {
    it("大小不符时报错", () => {
        const error = validateModelFile(DEFAULT_MODEL.sizeBytes - 1, null);
        expect(error).toContain("大小校验失败");
    });

    it("SHA-256 不符时报错", () => {
        const error = validateModelFile(
            DEFAULT_MODEL.sizeBytes,
            "deadbeef",
        );
        expect(error).toContain("SHA-256");
    });

    it("大小与 SHA-256 均匹配时通过", () => {
        expect(
            validateModelFile(
                DEFAULT_MODEL.sizeBytes,
                DEFAULT_MODEL.sha256.toUpperCase(),
            ),
        ).toBeNull();
    });
});
