import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { showPanel } from "@/components/panels/usePanel";
import { RequestStateCode } from "@/constants/commonConst";
import { useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import { useCurrentMusic } from "@/core/trackPlayer";
import usePluginSheetMusicList from "@/pages/pluginSheetDetail/hooks/usePluginSheetMusicList";
import { P, fmtTime } from "./theme";
import {
    Cover,
    GlassCard,
    InlineError,
    Key,
    OfflineNote,
    PodPage,
    SectionHead,
    SkeletonRows,
    StateBlock,
    Tag,
    TrackRow,
} from "./components";
import { playAllInPodPlayer, playInPodPlayer } from "./deviceState";

export default function PodSheetDetail() {
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    return (
        <PodSheetView sheet={sheet} musicList={sheet.musicList ?? []} />
    );
}

export function PodPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const [requestState, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );
    return (
        <PodSheetView
            sheet={sheet}
            musicList={musicList}
            requestState={requestState}
            onLoad={loadSheet}
        />
    );
}

function PodSheetView({
    sheet,
    musicList,
    requestState,
    onLoad,
}: {
    sheet: IMusic.IMusicSheetItem | null;
    musicList: IMusic.IMusicItem[];
    requestState?: RequestStateCode;
    onLoad?: () => void;
}) {
    const current = useCurrentMusic();

    const cover =
        sheet?.coverImg || sheet?.artwork || musicList[0]?.artwork;
    const isNetease = isNeteaseSheetId(sheet?.id);
    const isNeteaseDaily = isNeteaseDailySheetId(sheet?.id);
    const isAiDaily = !!sheet?.title?.startsWith("AI日推 ");
    const loading =
        requestState === RequestStateCode.PENDING_FIRST_PAGE ||
        requestState === RequestStateCode.PENDING_REST_PAGE;
    const cloudLoading = !!(sheet as any)?.$cloudLoading;
    const cloudError = String((sheet as any)?.$cloudError || "");
    const cloudStale = !!(sheet as any)?.$cloudStale;
    const cloudReload = (sheet as any)?.$cloudReload as
        | (() => void)
        | undefined;

    const kindText =
        sheet?.id === "favorite"
            ? "收藏"
            : isNetease
                ? isNeteaseDaily
                    ? "网易云 · 每日更新"
                    : "网易云 · 云端歌单"
                : sheet?.platform || "本机歌单";

    const playAll = () => {
        if (musicList.length) {
            playAllInPodPlayer(musicList);
        }
    };

    const busyEmpty = !musicList.length && (loading || cloudLoading);

    return (
        <PodPage
            title="歌单详情"
            right={
                isNetease && cloudReload
                    ? undefined
                    : `${musicList.length} 首`
            }
            actionLabel={isNetease && cloudReload ? "刷新" : undefined}
            onAction={
                isNetease && cloudReload ? () => cloudReload() : undefined
            }
            actionTone="pearl">
            <GlassCard style={styles.hero}>
                <View style={styles.heroTop}>
                    <Cover uri={cover} size={112} radius={14} />
                    <View style={styles.heroTxt}>
                        <Text numberOfLines={2} style={styles.heroTitle}>
                            {sheet?.title || "未命名歌单"}
                        </Text>
                        <Text numberOfLines={2} style={styles.heroSub}>
                            {sheet?.description ||
                                `${kindText} · 共 ${musicList.length} 首`}
                        </Text>
                        <View style={styles.tagWrap}>
                            {isNetease ? (
                                <Tag
                                    text={
                                        isNeteaseDaily
                                            ? "网易云每日推荐"
                                            : "网易云"
                                    }
                                    tone={isNeteaseDaily ? "ai" : "nc"}
                                />
                            ) : isAiDaily ? (
                                <>
                                    <Tag text="AI 日推" tone="ai" />
                                    <Tag text="本地 · 0 流量" />
                                </>
                            ) : (
                                <Tag text={kindText} />
                            )}
                        </View>
                    </View>
                </View>
                <View style={styles.btns}>
                    <Key
                        tone="blue"
                        icon="play"
                        label="播放全部"
                        onPress={playAll}
                        style={styles.pbtn}
                    />
                    <Key
                        tone="pearl"
                        icon="heart"
                        label="收藏"
                        onPress={() => {
                            if (musicList.length) {
                                showPanel("AddToMusicSheet", {
                                    musicItem: musicList,
                                    newSheetDefaultName: sheet?.title,
                                });
                            }
                        }}
                        style={styles.pbtn}
                    />
                </View>
            </GlassCard>

            {cloudStale && cloudError ? (
                <OfflineNote
                    text={`离线缓存 · 点此刷新（${cloudError}）`}
                    onPress={() => cloudReload?.()}
                />
            ) : null}

            <SectionHead
                title="曲目"
                en={`${musicList.length} 首`}
            />

            {busyEmpty ? <SkeletonRows count={3} /> : null}
            {!musicList.length && !busyEmpty && cloudError ? (
                <InlineError
                    text={`同步失败：${cloudError}`}
                    actionLabel="重试"
                    icon="circle-stack"
                    onAction={() => cloudReload?.()}
                />
            ) : null}
            {!musicList.length &&
            !busyEmpty &&
            !cloudError &&
            requestState !== RequestStateCode.ERROR ? (
                    <StateBlock
                        icon="playlist"
                        title="这张歌单还没有曲目"
                        desc="从搜索结果或 AI 日推收藏歌曲后会出现在这里"
                        style={styles.emptyBlock}
                    />
                ) : null}

            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
                    cover={item.artwork}
                    title={item.title ?? ""}
                    sub={[item.artist, item.album]
                        .filter(Boolean)
                        .join(" · ")}
                    dur={fmtTime(item.duration)}
                    active={
                        !!current &&
                        current.platform === item.platform &&
                        current.id === item.id
                    }
                    onPress={() => playInPodPlayer(item, musicList)}
                />
            ))}

            {loading && musicList.length ? (
                <Text style={styles.moreNote}>正在加载更多…</Text>
            ) : null}
            {requestState === RequestStateCode.ERROR ? (
                <InlineError
                    text="加载失败。检查网络后重试。"
                    actionLabel="重试"
                    onAction={() => onLoad?.()}
                />
            ) : null}
            {onLoad &&
            musicList.length > 0 &&
            (requestState === RequestStateCode.IDLE ||
                requestState === RequestStateCode.PARTLY_DONE) &&
            !loading ? (
                    <View style={styles.moreWrap}>
                        <Key
                            tone="pearl"
                            label="加载更多"
                            onPress={() => onLoad()}
                            style={styles.moreBtn}
                            textStyle={styles.moreText}
                        />
                    </View>
                ) : null}
        </PodPage>
    );
}

const styles = StyleSheet.create({
    hero: {
        marginHorizontal: 20,
        marginTop: 14,
        padding: 14,
    },
    heroTop: { flexDirection: "row", alignItems: "center", gap: 14 },
    heroTxt: { flex: 1, minWidth: 0 },
    heroTitle: {
        fontSize: 20,
        fontWeight: "700",
        lineHeight: 25,
        color: P.ink,
    },
    heroSub: {
        marginTop: 5,
        fontSize: 11.5,
        fontWeight: "500",
        lineHeight: 17,
        color: P.ink2,
    },
    tagWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: 8,
        marginLeft: -6,
    },
    btns: {
        flexDirection: "row",
        marginTop: 14,
        gap: 10,
    },
    pbtn: { flex: 1, height: 44 },
    emptyBlock: { marginTop: 4 },
    moreNote: {
        textAlign: "center",
        paddingVertical: 14,
        fontSize: 11.5,
        color: P.ink2,
    },
    moreWrap: {
        paddingHorizontal: 20,
        paddingTop: 14,
    },
    moreBtn: { height: 40 },
    moreText: { fontSize: 11.5 },
});