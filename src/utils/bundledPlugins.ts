import pathConst from "@/constants/pathConst";
import { readDir, readFile, unlink, writeFile } from "react-native-fs";
import axios from "axios";
import * as CryptoJS from "crypto-js";
import { compare } from "compare-versions";
import { errorLog } from "@/utils/log";
import { BUNDLED_NETEASE_PLUGIN_SOURCE } from "./bundledPluginSource";

/**
 * 内置插件: 启动时从 APK assets 落到插件目录 (PluginManager.setup 前)
 * marker 用于识别同一插件的副本 (含应用内自动更新生成的随机文件名)
 * 版本比较: 本地已是更新版本 (含热更新) 时不覆盖; 启动时静默检查远程清单并下载新版
 */
const BUNDLED_PLUGINS = [
    {
        asset: "plugins/netease-clean.js",
        filename: "netease-clean.js",
        marker: "自建网易云插件",
    },
];

const PLUGIN_MANIFEST_URL =
    "https://modelscope.cn/models/again121212/almusic-desktop-builds/resolve/master/netease-clean.json";

function extractVersion(code: string) {
    const m = /version\s*:\s*["']([0-9][^"']*)["']/.exec(code);
    return m ? m[1] : "";
}

function isNewer(a: string, b: string) {
    if (!a || !b) return false;
    try {
        return compare(a, b, ">");
    } catch {
        return false;
    }
}

async function fetchRemotePlugin(item: { marker: string }) {
    try {
        const res = await axios.get(PLUGIN_MANIFEST_URL, {
            timeout: 4000,
            headers: { "Cache-Control": "no-cache" },
        });
        const manifest = res.data;
        if (!manifest || !manifest.url || !manifest.version) return null;
        const dl = await axios.get(manifest.url, {
            timeout: 10000,
            responseType: "text",
            transformResponse: [d => d],
            headers: { "Cache-Control": "no-cache" },
        });
        const code = typeof dl.data === "string" ? dl.data : "";
        const version = String(manifest.version);
        if (!code.includes(item.marker)) return null;
        if (extractVersion(code) !== version) return null;
        if (
            manifest.sha256 &&
            CryptoJS.SHA256(code).toString(CryptoJS.enc.Hex).toLowerCase() !==
                String(manifest.sha256).toLowerCase()
        ) {
            return null;
        }
        return { code, version };
    } catch {
        return null;
    }
}

export async function ensureBundledPlugins() {
    for (const item of BUNDLED_PLUGINS) {
        const target = `${pathConst.pluginPath}${item.filename}`;
        // 候选：优先内置源码，其次插件目录中已有的同 marker 副本（保留更新的热更新版本）
        let bestSource = BUNDLED_NETEASE_PLUGIN_SOURCE;
        let bestVersion = extractVersion(bestSource);

        try {
            const files = await readDir(pathConst.pluginPath);
            for (const file of files) {
                if (!file.isFile() || !file.name.endsWith(".js")) continue;
                try {
                    const content = await readFile(file.path, "utf8");
                    if (!content.includes(item.marker)) continue;
                    const ver = extractVersion(content);
                    if (isNewer(ver, bestVersion)) {
                        bestVersion = ver;
                        bestSource = content;
                    }
                } catch {}
            }
        } catch {}

        // 远程热更新：清单版本更高则下载并校验
        const remote = await fetchRemotePlugin(item);
        if (remote && isNewer(remote.version, bestVersion)) {
            bestVersion = remote.version;
            bestSource = remote.code;
        }

        try {
            let current = "";
            try {
                current = await readFile(target, "utf8");
            } catch {}
            if (current !== bestSource) {
                await writeFile(target, bestSource, "utf8");
            }
        } catch (e: any) {
            errorLog("内置插件写入失败", e?.message ?? e);
            continue;
        }

        // 清理其它副本（应用内 srcUrl 自动更新生成的随机文件名文件等）
        try {
            const files = await readDir(pathConst.pluginPath);
            for (const file of files) {
                if (
                    !file.isFile() ||
                    !file.name.endsWith(".js") ||
                    file.name === item.filename
                ) {
                    continue;
                }
                try {
                    const content = await readFile(file.path, "utf8");
                    if (content.includes(item.marker)) {
                        await unlink(file.path);
                    }
                } catch {}
            }
        } catch {}
    }
}
