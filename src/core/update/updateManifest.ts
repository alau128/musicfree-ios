/**
 * 在线更新清单解析与版本判断 (无 RN 依赖, 可单测)
 */

import { compare } from "compare-versions";

export interface IUpdateManifest {
    version: string;
    versionCode?: number;
    changeLog: string[];
    download: string[];
    sha256: string;
    sizeBytes: number;
}

export interface ICurrentVersion {
    version: string;
    versionCode?: number;
}

export type ParseUpdateManifestResult =
    | { ok: true; manifest: IUpdateManifest }
    | { ok: false; reason: string };

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const SHA256_PATTERN = /^[a-fA-F0-9]{64}$/;
const URL_PATTERN = /^https?:\/\//i;
const MAX_VERSION_CODE = 2147483647;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRaw(raw: unknown): unknown {
    if (typeof raw !== "string") {
        return raw;
    }
    try {
        return JSON.parse(raw);
    } catch {
        return undefined;
    }
}

export function parseUpdateManifest(raw: unknown): ParseUpdateManifestResult {
    const value = parseRaw(raw);
    if (!isRecord(value)) {
        return { ok: false, reason: "更新清单格式错误" };
    }

    const version = value.version;
    if (typeof version !== "string" || !VERSION_PATTERN.test(version)) {
        return { ok: false, reason: "更新清单版本号无效" };
    }

    let versionCode: number | undefined;
    if (value.versionCode !== undefined && value.versionCode !== null) {
        if (
            typeof value.versionCode !== "number" ||
            !Number.isInteger(value.versionCode) ||
            value.versionCode <= 0 ||
            value.versionCode > MAX_VERSION_CODE
        ) {
            return { ok: false, reason: "更新清单 versionCode 无效" };
        }
        versionCode = value.versionCode;
    }

    let changeLog: string[] = [];
    if (value.changeLog !== undefined && value.changeLog !== null) {
        if (
            !Array.isArray(value.changeLog) ||
            value.changeLog.some(it => typeof it !== "string")
        ) {
            return { ok: false, reason: "更新清单更新日志无效" };
        }
        changeLog = value.changeLog as string[];
    }

    if (
        !Array.isArray(value.download) ||
        !value.download.length ||
        value.download.some(
            it => typeof it !== "string" || !URL_PATTERN.test(it),
        )
    ) {
        return { ok: false, reason: "更新清单下载地址无效" };
    }
    const download = value.download as string[];

    if (
        typeof value.sha256 !== "string" ||
        !SHA256_PATTERN.test(value.sha256)
    ) {
        return { ok: false, reason: "更新清单 SHA-256 无效" };
    }

    if (
        typeof value.sizeBytes !== "number" ||
        !Number.isInteger(value.sizeBytes) ||
        value.sizeBytes <= 0
    ) {
        return { ok: false, reason: "更新清单文件大小无效" };
    }

    return {
        ok: true,
        manifest: {
            version,
            versionCode,
            changeLog,
            download,
            sha256: value.sha256.toLowerCase(),
            sizeBytes: value.sizeBytes,
        },
    };
}

/**
 * Android 优先比较 versionCode; manifest 未提供时回退到语义版本
 */
export function shouldUpdate(
    manifest: IUpdateManifest,
    current: ICurrentVersion,
): boolean {
    if (
        Number.isInteger(manifest.versionCode) &&
        Number.isInteger(current.versionCode)
    ) {
        return manifest.versionCode! > current.versionCode!;
    }
    try {
        return compare(manifest.version, current.version, ">");
    } catch {
        return false;
    }
}

export function formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0 || !Number.isFinite(bytes)) {
        return "0 MB";
    }
    const gb = bytes / 1e9;
    if (gb >= 1) {
        return `${gb.toFixed(2)}GB`;
    }
    return `${Math.round(bytes / 1e6)}MB`;
}
