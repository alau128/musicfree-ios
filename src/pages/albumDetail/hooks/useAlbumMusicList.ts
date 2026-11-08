import { RequestStateCode } from "@/constants/commonConst";
import PluginManager from "@/core/pluginManager";
import { useCallback, useEffect, useRef, useState } from "react";

export default function useAlbumDetail(
    originalAlbumItem: IAlbum.IAlbumItem | null,
) {
    const currentPageRef = useRef(1);
    const requestStateRef = useRef<RequestStateCode>(RequestStateCode.IDLE);
    const requestIdRef = useRef(0);
    const mountedRef = useRef(true);

    const [requestState, setRequestState] = useState<RequestStateCode>(RequestStateCode.IDLE);
    const [albumItem, setAlbumItem] = useState<IAlbum.IAlbumItemBase | null>(
        originalAlbumItem,
    );
    const [musicList, setMusicList] = useState<IMusic.IMusicItem[]>(
        originalAlbumItem?.musicList ?? [],
    );

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            // 让仍在飞行的请求结果失效
            requestIdRef.current += 1;
        };
    }, []);

    const updateState = useCallback((state: RequestStateCode) => {
        requestStateRef.current = state;
        if (mountedRef.current) {
            setRequestState(state);
        }
    }, []);

    const getAlbumDetail = useCallback(
        async function () {
            const item = originalAlbumItem;
            const currentState = requestStateRef.current;
            // 加载中 / 已结束：直接退出
            if (item === null ||
                currentState === RequestStateCode.FINISHED ||
                currentState === RequestStateCode.PENDING_FIRST_PAGE ||
                currentState === RequestStateCode.PENDING_REST_PAGE) {
                return;
            }

            const page = currentPageRef.current;
            const requestId = ++requestIdRef.current;
            updateState(
                page === 1
                    ? RequestStateCode.PENDING_FIRST_PAGE
                    : RequestStateCode.PENDING_REST_PAGE,
            );

            try {
                const result = await PluginManager.getByMedia(
                    item,
                )?.methods?.getAlbumInfo?.(item, page);
                if (!result) {
                    throw new Error();
                }
                if (
                    requestId !== requestIdRef.current ||
                    !mountedRef.current
                ) {
                    return;
                }
                if (result?.albumItem) {
                    setAlbumItem(prev => ({
                        ...(prev ?? {}),
                        ...(result.albumItem as IAlbum.IAlbumItemBase),
                        platform: item.platform,
                    }));
                }
                if (result?.musicList) {
                    setMusicList(prev => {
                        if (page === 1) {
                            return result?.musicList ?? prev;
                        } else {
                            return [...prev, ...(result.musicList ?? [])];
                        }
                    });
                }
                updateState(
                    result.isEnd
                        ? RequestStateCode.FINISHED
                        : RequestStateCode.PARTLY_DONE,
                );
                currentPageRef.current = page + 1;
            } catch {
                if (requestId === requestIdRef.current) {
                    updateState(RequestStateCode.ERROR);
                }
            }
        },
        [originalAlbumItem, updateState],
    );

    useEffect(() => {
        // 换专辑时重置分页和失效旧请求
        currentPageRef.current = 1;
        requestIdRef.current += 1;
        updateState(RequestStateCode.IDLE);
        getAlbumDetail();
    }, [getAlbumDetail, updateState]);

    return [requestState, albumItem, musicList, getAlbumDetail] as const;
}