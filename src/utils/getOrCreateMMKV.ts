import pathConst from "@/constants/pathConst";
import { MMKV } from "react-native-mmkv";

const _mmkvCache: Record<string, MMKV> = {};

// 不要把 MMKV 缓存挂到 global：插件代码通过 Function 执行，可访问 globalThis，
// 会直接读走云端 Key、授权码、WebDAV 凭据和其他插件的 userVariables。

// Internal Method
const getOrCreateMMKV = (dbName: string, cachePath = false) => {
    if (_mmkvCache[dbName]) {
        return _mmkvCache[dbName];
    }

    const newStore = new MMKV({
        id: dbName,
        path: cachePath ? pathConst.mmkvCachePath : pathConst.mmkvPath,
    });

    _mmkvCache[dbName] = newStore;
    return newStore;
};

export default getOrCreateMMKV;
