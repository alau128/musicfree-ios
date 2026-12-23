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
import {
    DiscTopList,
    DiscRecommendSheets,
    DiscArtistDetail,
    DiscLocalMusic,
    DiscDownloading,
    DiscTopListDetail,
    DiscAlbumDetail,
    DiscHistory,
    DiscPluginSheetDetail,
} from "./disc/secondary";
import {
    PodTopList,
    PodRecommendSheets,
    PodArtistDetail,
    PodLocalMusic,
    PodDownloading,
    PodTopListDetail,
    PodAlbumDetail,
    PodHistory,
    PodPluginSheetDetail,
} from "./pod/secondary";
import {
    FolioTopList,
    FolioRecommendSheets,
    FolioArtistDetail,
    FolioLocalMusic,
    FolioDownloading,
    FolioTopListDetail,
    FolioAlbumDetail,
    FolioHistory,
    FolioPluginSheetDetail,
} from "./folio/secondary";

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
        "al-disc": DiscTopList,
        "al-pod": PodTopList,
        "al-folio": FolioTopList,
    },
    recommendSheets: {
        "cupertino-records": CupertinoRecommendSheets,
        "after-hours-orbit": OrbitRecommendSheets,
        "picture-palace": PalaceRecommendSheets,
        "paper-record-store": PaperRecommendSheets,
        "al-disc": DiscRecommendSheets,
        "al-pod": PodRecommendSheets,
        "al-folio": FolioRecommendSheets,
    },
    artistDetail: {
        "cupertino-records": CupertinoArtistDetail,
        "after-hours-orbit": OrbitArtistDetail,
        "picture-palace": PalaceArtistDetail,
        "paper-record-store": PaperArtistDetail,
        "al-disc": DiscArtistDetail,
        "al-pod": PodArtistDetail,
        "al-folio": FolioArtistDetail,
    },
    localMusic: {
        "cupertino-records": CupertinoLocalMusic,
        "after-hours-orbit": OrbitLocalMusic,
        "picture-palace": PalaceLocalMusic,
        "paper-record-store": PaperLocalMusic,
        "al-disc": DiscLocalMusic,
        "al-pod": PodLocalMusic,
        "al-folio": FolioLocalMusic,
    },
    downloading: {
        "cupertino-records": CupertinoDownloading,
        "after-hours-orbit": OrbitDownloading,
        "picture-palace": PalaceDownloading,
        "paper-record-store": PaperDownloading,
        "al-disc": DiscDownloading,
        "al-pod": PodDownloading,
        "al-folio": FolioDownloading,
    },
    topListDetail: {
        "cupertino-records": CupertinoTopListDetail,
        "after-hours-orbit": OrbitTopListDetail,
        "picture-palace": PalaceTopListDetail,
        "paper-record-store": PaperTopListDetail,
        "al-disc": DiscTopListDetail,
        "al-pod": PodTopListDetail,
        "al-folio": FolioTopListDetail,
    },
    albumDetail: {
        "cupertino-records": CupertinoAlbumDetail,
        "after-hours-orbit": OrbitAlbumDetail,
        "picture-palace": PalaceAlbumDetail,
        "paper-record-store": PaperAlbumDetail,
        "al-disc": DiscAlbumDetail,
        "al-pod": PodAlbumDetail,
        "al-folio": FolioAlbumDetail,
    },
    history: {
        "cupertino-records": CupertinoHistory,
        "after-hours-orbit": OrbitHistory,
        "picture-palace": PalaceHistory,
        "paper-record-store": PaperHistory,
        "al-disc": DiscHistory,
        "al-pod": PodHistory,
        "al-folio": FolioHistory,
    },
    pluginSheetDetail: {
        "cupertino-records": CupertinoPluginSheetDetail,
        "after-hours-orbit": OrbitPluginSheetDetail,
        "picture-palace": PalacePluginSheetDetail,
        "paper-record-store": PaperPluginSheetDetail,
        "al-disc": DiscPluginSheetDetail,
        "al-pod": PodPluginSheetDetail,
        "al-folio": FolioPluginSheetDetail,
    },
};

export function getSecondaryPage(
    key: SecondaryPageKey,
    themeId: string,
): React.ComponentType<any> | undefined {
    return REGISTRY[key][themeId];
}
