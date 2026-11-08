import { RequestStateCode } from "@/constants/commonConst";
import PluginManager from "@/core/pluginManager";
import { produce } from "immer";
import { getDefaultStore, useSetAtom } from "jotai";
import { useCallback } from "react";
import { pluginsTopListAtom } from "../store/atoms";

export default function useGetTopList() {
    const setPluginsTopList = useSetAtom(pluginsTopListAtom);

    const getTopList = useCallback(
        async (pluginHash: string) => {
            try {
                // 直接读 store, 避免 render 快照过期导致的重复请求
                const current =
                    getDefaultStore().get(pluginsTopListAtom)[pluginHash];
                // 有数据/加载中直接返回
                if (
                    current?.data?.length ||
                    current?.state === RequestStateCode.PENDING_REST_PAGE
                ) {
                    return;
                }
                // 获取plugin
                const plugin = PluginManager.getByHash(pluginHash);
                if (!plugin) {
                    return;
                }

                setPluginsTopList(
                    produce(draft => {
                        draft[pluginHash] = {
                            state: RequestStateCode.PENDING_REST_PAGE,
                            data: [],
                        };
                    }),
                );
                const result = await plugin?.methods?.getTopLists();
                setPluginsTopList(
                    produce(draft => {
                        draft[pluginHash] = {
                            data: result,
                            state: RequestStateCode.FINISHED,
                        };
                    }),
                );
            } catch {
                setPluginsTopList(
                    produce(draft => {
                        if (draft[pluginHash]) {
                            draft[pluginHash].state = RequestStateCode.ERROR;
                        }
                    }),
                );
            }
        },
        [setPluginsTopList],
    );

    return getTopList;
}