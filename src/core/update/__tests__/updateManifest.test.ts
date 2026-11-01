declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import {
    formatBytes,
    IUpdateManifest,
    parseUpdateManifest,
    shouldUpdate,
} from "../updateManifest";

const SHA = "a".repeat(64);

function makeManifest(
    patch: Partial<IUpdateManifest> = {},
): IUpdateManifest {
    return {
        version: "0.6.4",
        versionCode: 400013,
        changeLog: ["修复问题"],
        download: ["https://example.com/update.apk"],
        sha256: SHA,
        sizeBytes: 39543249,
        ...patch,
    };
}

describe("parseUpdateManifest", () => {
    it("接受合法清单并统一小写 SHA", () => {
        const result = parseUpdateManifest({
            ...makeManifest(),
            sha256: SHA.toUpperCase(),
        });
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.manifest.sha256).toBe(SHA);
            expect(result.manifest.versionCode).toBe(400013);
        }
    });

    it("接受 JSON 字符串", () => {
        const result = parseUpdateManifest(JSON.stringify(makeManifest()));
        expect(result.ok).toBe(true);
    });

    it("拒绝无效 JSON 与非法版本号", () => {
        expect(parseUpdateManifest("{").ok).toBe(false);
        expect(
            parseUpdateManifest(makeManifest({ version: "v0.6.4" })).ok,
        ).toBe(false);
    });

    it("拒绝缺失或非法 SHA-256", () => {
        expect(parseUpdateManifest(makeManifest({ sha256: "deadbeef" })).ok).toBe(
            false,
        );
    });

    it("拒绝空下载地址、非 http(s) 地址", () => {
        expect(parseUpdateManifest(makeManifest({ download: [] })).ok).toBe(
            false,
        );
        expect(
            parseUpdateManifest(
                makeManifest({ download: ["file:///tmp/update.apk"] }),
            ).ok,
        ).toBe(false);
    });

    it("拒绝非法文件大小与 versionCode", () => {
        expect(parseUpdateManifest(makeManifest({ sizeBytes: 0 })).ok).toBe(
            false,
        );
        expect(
            parseUpdateManifest(makeManifest({ versionCode: 1.5 })).ok,
        ).toBe(false);
        expect(parseUpdateManifest(makeManifest({ changeLog: [1] as any })).ok).toBe(
            false,
        );
    });
});

describe("shouldUpdate", () => {
    it("versionCode 更大时更新", () => {
        expect(
            shouldUpdate(makeManifest(), {
                version: "0.6.3",
                versionCode: 400012,
            }),
        ).toBe(true);
    });

    it("versionCode 相同或更小时不更新", () => {
        expect(
            shouldUpdate(makeManifest({ versionCode: 400012 }), {
                version: "0.6.3",
                versionCode: 400012,
            }),
        ).toBe(false);
        expect(
            shouldUpdate(makeManifest({ versionCode: 400011 }), {
                version: "0.6.3",
                versionCode: 400012,
            }),
        ).toBe(false);
    });

    it("versionCode 优先于版本名", () => {
        expect(
            shouldUpdate(
                makeManifest({ version: "9.9.9", versionCode: 400011 }),
                { version: "0.6.3", versionCode: 400012 },
            ),
        ).toBe(false);
    });

    it("缺少 versionCode 时回退语义版本", () => {
        const manifest = makeManifest({ versionCode: undefined });
        expect(
            shouldUpdate(manifest, { version: "0.6.3", versionCode: 400012 }),
        ).toBe(true);
        expect(
            shouldUpdate(manifest, { version: "0.6.4", versionCode: 400013 }),
        ).toBe(false);
    });
});

describe("formatBytes", () => {
    it("按十进制 GB/MB 展示", () => {
        expect(formatBytes(39543249)).toBe("40MB");
        expect(formatBytes(1.93e9)).toBe("1.93GB");
        expect(formatBytes(0)).toBe("0 MB");
    });
});
