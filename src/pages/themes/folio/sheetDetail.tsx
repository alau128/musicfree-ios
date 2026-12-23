import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { showPanel } from "@/components/panels/usePanel";
import { RequestStateCode } from "@/constants/commonConst";
import { useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import usePluginSheetMusicList from "@/pages/pluginSheetDetail/hooks/usePluginSheetMusicList";
import { P, fmtTime, DISPLAY_FONT, MONO_FONT } from "./theme";
import {
    Cover,
    Key,
    PRESSED,
    Screen,
    SectionHead,
    StatusStrip,
    Tag,
    TrackRow,
} from "./components";

export default function FolioSheetDetail() {
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    return (
        <FolioSheetView sheet={sheet} musicList={sheet.musicList ?? []} />
    );
}

export function FolioPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const [requestState, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );
    return (
        <FolioSheetView
            sheet={sheet}
            musicList={musicList}
            requestState={requestState}
            onLoad={loadSheet}
        />
    );
}

function FolioSheetView({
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
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();

    const cover =
        sheet?.coverImg || sheet?.artwork || musicList[0]?.artwork;
    const isNetease = isNeteaseSheetId(sheet?.id);
    const isNeteaseDaily = isNeteaseDailySheetId(sheet?.id);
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
                    ? "云端 · 每日更新"
                    : "云端 · 网易云歌单"
                : sheet?.platform || "本机歌单";

    const playAll = () => {
        if (musicList.length) {
            TrackPlayer.playWithReplacePlayList(
                musicList[0],
                musicList,
            );
        }
    };

    return (
        <Screen contentStyle={styles.page} header={
            <StatusStrip
                backLabel="← 资料库"
                onBack={() => navigation.goBack()}
                title={sheet?.title || "歌单"}
                right={isNetease ? "网易云" : ""}
            />
        }>

            <View style={styles.hero}>
                <Cover uri={cover} size={110} radius={10} />
                <View style={styles.heroTxt}>
                    <Text style={styles.heroK}>
                        {isNetease
                            ? "NETEASE · CLOUD SHELF"
                            : "ALMUSIC · PLAYLIST"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {sheet?.title || "未命名歌单"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroSub}>
                        {sheet?.description ||
                            `${kindText} · 共 ${musicList.length} 首`}
                    </Text>
                    {isNetease ? (
                        <View style={styles.tagWrap}>
                            <Tag text="网易云" tone="nc" />
                        </View>
                    ) : null}
                </View>
            </View>

            <View style={styles.btns}>
                <Key
                    tone="blue"
                    icon="play"
                    label="播放全部"
                    onPress={playAll}
                    style={styles.pbtn}
                    textStyle={styles.pbtnText}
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
                    textStyle={styles.pbtnText}
                />
            </View>

            {cloudStale && cloudError ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="刷新网易云歌单缓存"
                    onPress={() => cloudReload?.()}
                    style={({ pressed }) => [
                        styles.notice,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.noticeText}>
                        离线缓存 · 点此刷新（{cloudError}）
                    </Text>
                </Pressable>
            ) : null}

            <SectionHead
                title="曲目"
                en={`${musicList.length} TRACKS`}
            />

            {!musicList.length && (loading || cloudLoading) ? (
                <Text style={styles.hint}>正在同步歌单曲目…</Text>
            ) : null}
            {!musicList.length && !loading && !cloudLoading && cloudError ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="重试同步歌单"
                    onPress={() => cloudReload?.()}
                    style={({ pressed }) => [
                        styles.retry,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.retryText}>
                        {`同步失败：${cloudError} · 点击重试`}
                    </Text>
                </Pressable>
            ) : null}
            {!musicList.length &&
            !loading &&
            !cloudLoading &&
            !cloudError &&
            requestState !== RequestStateCode.ERROR ? (
                    <Text style={styles.hint}>这张歌单还没有曲目</Text>
                ) : null}

            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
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
                    onPress={() =>
                        TrackPlayer.playWithReplacePlayList(
                            item,
                            musicList,
                        )
                    }
                />
            ))}

            {loading && musicList.length ? (
                <Text style={styles.hint}>正在加载更多…</Text>
            ) : null}
            {requestState === RequestStateCode.ERROR ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="重新加载"
                    onPress={() => onLoad?.()}
                    style={({ pressed }) => [
                        styles.retry,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.retryText}>
                        加载失败 · 点击重试
                    </Text>
                </Pressable>
            ) : null}
            {onLoad &&
            musicList.length > 0 &&
            (requestState === RequestStateCode.IDLE ||
                requestState === RequestStateCode.PARTLY_DONE) &&
            !loading ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="加载更多"
                        onPress={() => onLoad()}
                        style={({ pressed }) => [
                            styles.moreBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.moreText}>加载更多</Text>
                    </Pressable>
                ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 28 },
    hero: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 14,
        padding: 12,
        borderRadius: 0,
        backgroundColor: P.card,
        borderWidth: 1.5,
        borderColor: P.ink,
        borderBottomWidth: 5,
    },
    heroTxt: { flex: 1, minWidth: 0, marginLeft: 14 },
    heroK: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.red,
        marginBottom: 4,
    },
    heroTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        fontWeight: "800",
        color: P.ink,
        lineHeight: 27,
    },
    heroSub: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink2,
        marginTop: 4,
        lineHeight: 15,
    },
    tagWrap: { flexDirection: "row", marginTop: 6 },
    btns: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginHorizontal: 16,
        marginTop: 12,
        gap: 8,
    },
    pbtn: { flex: 1, height: 44, paddingHorizontal: 4 },
    pbtnText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.4,
        paddingHorizontal: 8,
    },
    notice: {
        marginHorizontal: 16,
        marginTop: 10,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 0,
        backgroundColor: P.card,
        borderWidth: 1.5,
        borderColor: P.ink,
    },
    noticeText: {
        textAlign: "center",
        fontSize: 11,
        color: P.ink,
    },
    hint: {
        textAlign: "center",
        paddingHorizontal: 24,
        paddingVertical: 22,
        fontSize: 12,
        color: P.ink2,
    },
    retry: {
        marginHorizontal: 16,
        marginTop: 10,
        paddingVertical: 10,
        borderRadius: 0,
        borderWidth: 1.5,
        borderColor: P.ink,
        backgroundColor: P.card,
    },
    retryText: {
        textAlign: "center",
        fontSize: 12,
        fontWeight: "700",
        color: P.red,
    },
    moreBtn: {
        marginHorizontal: 16,
        marginTop: 12,
        height: 40,
        borderRadius: 0,
        borderWidth: 1.5,
        borderColor: P.ink,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: P.card,
    },
    moreText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: P.ink,
        letterSpacing: 0.4,
    },
});