import { RequestStateCode } from "@/constants/commonConst";
import PluginManager from "@/core/pluginManager";
import { useCallback, useEffect, useRef, useState } from "react";

export default function useTopListDetail(
    topListItem: IMusic.IMusicSheetItemBase | null,
    pluginHash: string,
) {
    const [mergedTopListItem, setMergedTopListItem] =
        useState<ICommon.WithMusicList<IMusic.IMusicSheetItemBase> | null>(
            topListItem,
        );

    const pageRef = useRef(1);
    const requestStateRef = useRef<RequestStateCode>(RequestStateCode.IDLE);
    const requestIdRef = useRef(0);
    const mountedRef = useRef(true);

    const [requestState, setRequestState] = useState(RequestStateCode.IDLE);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            requestIdRef.current += 1;
        };
    }, []);

    const updateState = useCallback((state: RequestStateCode) => {
        requestStateRef.current = state;
        if (mountedRef.current) {
            setRequestState(state);
        }
    }, []);

    const loadMore = useCallback(async () => {
        if (!topListItem) {
            return;
        }
        const currentState = requestStateRef.current;
        if (
            currentState === RequestStateCode.PENDING_FIRST_PAGE ||
            currentState === RequestStateCode.PENDING_REST_PAGE ||
            currentState === RequestStateCode.FINISHED
        ) {
            return;
        }
        const page = pageRef.current;
        const requestId = ++requestIdRef.current;
        updateState(
            page === 1
                ? RequestStateCode.PENDING_FIRST_PAGE
                : RequestStateCode.PENDING_REST_PAGE,
        );

        try {
            const result = await PluginManager.getByHash(
                pluginHash,
            )?.methods?.getTopListDetail(topListItem, page);
            if (!result) {
                throw new Error();
            }
            if (requestId !== requestIdRef.current || !mountedRef.current) {
                return;
            }
            setMergedTopListItem(
                prev =>
                    ({
                        ...prev,
                        ...result.topListItem,
                        musicList:
                            page === 1
                                ? result.musicList ?? []
                                : [
                                    ...(prev?.musicList ?? []),
                                    ...(result.musicList ?? []),
                                ],
                    } as IMusic.IMusicSheetItem),
            );

            updateState(
                result.isEnd === false
                    ? RequestStateCode.PARTLY_DONE
                    : RequestStateCode.FINISHED,
            );
            pageRef.current = page + 1;
        } catch {
            if (requestId === requestIdRef.current) {
                updateState(RequestStateCode.ERROR);
            }
        }
    }, [pluginHash, topListItem, updateState]);

    useEffect(() => {
        if (topListItem === null) {
            return;
        }
        pageRef.current = 1;
        requestIdRef.current += 1;
        updateState(RequestStateCode.IDLE);
        loadMore();
    }, [loadMore, topListItem, updateState]);

    return [mergedTopListItem, requestState, loadMore] as const;
}