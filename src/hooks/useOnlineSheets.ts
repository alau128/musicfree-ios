import { useEffect, useState } from "react";
import pluginManager, { usePlugins } from "@/core/pluginManager";

export interface IOnlineSheet {
    pluginHash: string;
    item: IMusic.IMusicSheetItemBase;
}

const CACHE_TTL = 5 * 60 * 1000;
const CACHE_LIMIT = 12;

let cache: { ts: number; data: IOnlineSheet[] } | null = null;

async function loadOnlineSheets(): Promise<IOnlineSheet[]> {
    const plugins = pluginManager.getSortedPluginsWithAbility(
        "getRecommendSheetsByTag",
    );
    for (const plugin of plugins) {
        try {
            const result = await plugin.methods.getRecommendSheetsByTag?.(
                { id: "", title: "默认" },
                1,
            );
            const items = (result?.data ?? [])
                .filter(item => item?.id)
                .slice(0, CACHE_LIMIT);
            if (items.length) {
                return items.map(item => ({
                    pluginHash: plugin.hash,
                    item,
                }));
            }
        } catch {}
    }
    return [];
}

/** 在线推荐歌单（网易云插件优先），5 分钟内存缓存 */
export function useOnlineSheets(limit = 8) {
    const plugins = usePlugins();
    const [data, setData] = useState<IOnlineSheet[]>(cache?.data ?? []);

    useEffect(() => {
        let mounted = true;
        if (!plugins.length) {
            return;
        }
        if (cache && Date.now() - cache.ts < CACHE_TTL) {
            setData(cache.data);
            return;
        }
        loadOnlineSheets().then(next => {
            if (!mounted) {
                return;
            }
            cache = { ts: Date.now(), data: next };
            setData(next);
        });
        return () => {
            mounted = false;
        };
    }, [plugins]);

    return data.slice(0, limit);
}