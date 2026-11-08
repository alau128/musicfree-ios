import React from "react";
import { CupertinoTopList, CupertinoRecommendSheets, CupertinoArtistDetail, CupertinoLocalMusic, CupertinoDownloading } from "./cupertino/secondary";
import { CupertinoTopListDetail, CupertinoAlbumDetail, CupertinoHistory, CupertinoPluginSheetDetail } from "./cupertino/details";
import { OrbitTopList, OrbitRecommendSheets, OrbitArtistDetail, OrbitLocalMusic, OrbitDownloading } from "./orbit/secondary";
import { OrbitTopListDetail, OrbitAlbumDetail, OrbitHistory, OrbitPluginSheetDetail } from "./orbit/details";
import { PalaceTopList, PalaceRecommendSheets, PalaceArtistDetail, PalaceLocalMusic, PalaceDownloading } from "./palace/secondary";
import { PalaceTopListDetail, PalaceAlbumDetail, PalaceHistory, PalacePluginSheetDetail } from "./palace/details";
import PaperTopList from "./paper/topList";
import PaperRecommendSheets from "./paper/recommendSheets";
import PaperArtistDetail from "./paper/artistDetail";
import PaperLocalMusic from "./paper/localMusic";
import PaperDownloading from "./paper/downloading";
import {
    PaperAlbumDetail,
    PaperHistory,
    PaperTopListDetail,
} from "./paper/collectionRoutes";
import { PaperPluginSheetDetail } from "./paper/sheetDetail";

export type SecondaryPageKey =
    | "topList"
    | "recommendSheets"
    | "artistDetail"
    | "localMusic"
    | "downloading"
    | "topListDetail"
    | "albumDetail"
    | "history"
    | "pluginSheetDetail";

type PageMap = Record<string, React.ComponentType<any>>;

const REGISTRY: Record<SecondaryPageKey, PageMap> = {
    topList: {
        "cupertino-records": CupertinoTopList,
        "after-hours-orbit": OrbitTopList,
        "picture-palace": PalaceTopList,
        "paper-record-store": PaperTopList,
    },
    recommendSheets: {
        "cupertino-records": CupertinoRecommendSheets,
        "after-hours-orbit": OrbitRecommendSheets,
        "picture-palace": PalaceRecommendSheets,
        "paper-record-store": PaperRecommendSheets,
    },
    artistDetail: {
        "cupertino-records": CupertinoArtistDetail,
        "after-hours-orbit": OrbitArtistDetail,
        "picture-palace": PalaceArtistDetail,
        "paper-record-store": PaperArtistDetail,
    },
    localMusic: {
        "cupertino-records": CupertinoLocalMusic,
        "after-hours-orbit": OrbitLocalMusic,
        "picture-palace": PalaceLocalMusic,
        "paper-record-store": PaperLocalMusic,
    },
    downloading: {
        "cupertino-records": CupertinoDownloading,
        "after-hours-orbit": OrbitDownloading,
        "picture-palace": PalaceDownloading,
        "paper-record-store": PaperDownloading,
    },
    topListDetail: {
        "cupertino-records": CupertinoTopListDetail,
        "after-hours-orbit": OrbitTopListDetail,
        "picture-palace": PalaceTopListDetail,
        "paper-record-store": PaperTopListDetail,
    },
    albumDetail: {
        "cupertino-records": CupertinoAlbumDetail,
        "after-hours-orbit": OrbitAlbumDetail,
        "picture-palace": PalaceAlbumDetail,
        "paper-record-store": PaperAlbumDetail,
    },
    history: {
        "cupertino-records": CupertinoHistory,
        "after-hours-orbit": OrbitHistory,
        "picture-palace": PalaceHistory,
        "paper-record-store": PaperHistory,
    },
    pluginSheetDetail: {
        "cupertino-records": CupertinoPluginSheetDetail,
        "after-hours-orbit": OrbitPluginSheetDetail,
        "picture-palace": PalacePluginSheetDetail,
        "paper-record-store": PaperPluginSheetDetail,
    },
};

export function getSecondaryPage(
    key: SecondaryPageKey,
    themeId: string,
): React.ComponentType<any> | undefined {
    return REGISTRY[key][themeId];
}
