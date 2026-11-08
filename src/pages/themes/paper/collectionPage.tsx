import React from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import StatusBar from "@/components/base/statusBar";
import { RequestStateCode } from "@/constants/commonConst";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import {
    Cover,
    PRESSED,
    R,
    TopBar,
    Vinyl,
    formatDuration,
} from "./components";

export interface IPaperCollectionProps {
    kicker: string;
    title: string;
    right?: string;
    cover?: string;
    meta?: string;
    tags?: string[];
    actions?: React.ReactNode;
    note?: string;
    data: IMusic.IMusicItem[];
    state?: RequestStateCode;
    onBack?: () => void;
    onRetry?: () => void;
    onLoadMore?: () => void;
    onPressItem?: (item: IMusic.IMusicItem) => void;
    renderAccessory?: (item: IMusic.IMusicItem) => React.ReactNode;
    headerBelow?: React.ReactNode;
    emptyText?: string;
    sideSize?: number;
    showCover?: boolean;
}

export default function PaperCollectionPage({
    kicker,
    title,
    right,
    cover,
    meta,
    tags,
    actions,
    note,
    data,
    state,
    onBack,
    onRetry,
    onLoadMore,
    onPressItem,
    renderAccessory,
    headerBelow,
    emptyText = "这张唱片还是空的",
    sideSize = 15,
    showCover = true,
}: IPaperCollectionProps) {
    const insets = useSafeAreaInsets();
    const current = useCurrentMusic();
    const total = data.reduce(
        (acc, item) => acc + (item.duration ?? 0),
        0,
    );
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    const header = (
        <View>
            <TopBar
                kicker={kicker}
                title={title}
                right={right}
                onBack={onBack}
            />
            <View style={styles.summary}>
                {showCover ? (
                    <View style={styles.pullout}>
                        <View style={styles.vinylBehind}>
                            <Vinyl size={96} />
                        </View>
                        <Cover
                            uri={cover}
                            size={96}
                            radius={1}
                            style={styles.cover}
                        />
                    </View>
                ) : null}
                <View style={styles.summaryCopy}>
                    <Text style={styles.summaryKind}>
                        {meta ||
                            `${data.length} 首 · ${formatDuration(total)}`}
                    </Text>
                    <Text numberOfLines={2} style={styles.summaryTitle}>
                        {title}
                    </Text>
                    <Text style={styles.summarySub}>
                        {[tags?.join(" · "), data.length + " 首"]
                            .filter(Boolean)
                            .join(" · ")}
                    </Text>
                </View>
            </View>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
            {headerBelow}
            <View style={styles.sideHead}>
                <Text style={styles.sideNo}>A</Text>
                <Text style={styles.sideTitle}>
                    A 面 · 01–
                    {Math.min(sideSize, data.length) || 0}
                </Text>
            </View>
            {loading && !data.length ? (
                <Text style={styles.loading}>正在翻箱…</Text>
            ) : null}
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusBar
                barStyle="dark-content"
                backgroundColor={R.paper}
            />
            <FlashList
                data={data}
                keyExtractor={(item, index) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={40}
                ListHeaderComponent={header}
                onEndReached={() => onLoadMore?.()}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.empty}>
                            <Text style={styles.emptyTitle}>
                                {emptyText}
                            </Text>
                            {state === RequestStateCode.ERROR ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="重新翻箱"
                                    onPress={() => onRetry?.()}
                                    style={({ pressed }) => [
                                        styles.retry,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text style={styles.retryText}>
                                        重新翻箱
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null
                }
                renderItem={({ item, index }) => {
                    const sideB = index >= sideSize;
                    const active =
                        current?.platform === item.platform &&
                        current?.id === item.id;
                    return (
                        <View>
                            {index === sideSize ? (
                                <View style={styles.sideHead}>
                                    <Text style={styles.sideNo}>B</Text>
                                    <Text style={styles.sideTitle}>
                                        B 面 ·{" "}
                                        {data.length - sideSize} 首
                                    </Text>
                                </View>
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    if (onPressItem) {
                                        onPressItem(item);
                                    } else {
                                        TrackPlayer.playWithReplacePlayList(
                                            item,
                                            data,
                                        );
                                    }
                                }}
                                style={({ pressed }) => [
                                    styles.track,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.trackNo}>
                                    {sideB ? "B" : "A"}
                                    {sideB
                                        ? index - sideSize + 1
                                        : index + 1}
                                </Text>
                                <Cover
                                    uri={item.artwork}
                                    size={28}
                                    radius={1}
                                />
                                <View style={styles.trackCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.trackTitle,
                                            active &&
                                                styles.trackTitleOn,
                                        ]}>
                                        {item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.trackSub}>
                                        {item.artist}
                                    </Text>
                                </View>
                                {renderAccessory ? (
                                    renderAccessory(item)
                                ) : (
                                    <Text style={styles.trackDur}>
                                        {formatDuration(item.duration)}
                                    </Text>
                                )}
                            </Pressable>
                        </View>
                    );
                }}
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && data.length ? (
                            <Text style={styles.loading}>
                                正在翻箱…
                            </Text>
                        ) : null}
                        {state === RequestStateCode.ERROR ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="重新翻箱"
                                onPress={() => onRetry?.()}
                                style={({ pressed }) => [
                                    styles.retry,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.retryText}>
                                    重新翻箱
                                </Text>
                            </Pressable>
                        ) : null}
                        {note ? (
                            <View style={styles.note}>
                                <Text style={styles.noteTitle}>
                                    店员留话
                                </Text>
                                <Text style={styles.noteText}>{note}</Text>
                                <Text style={styles.noteSign}>
                                    — 店员 AL
                                </Text>
                            </View>
                        ) : null}
                        <View style={styles.stub}>
                            <Text style={styles.stubAdmit}>
                                ADMIT ONE
                            </Text>
                            <View style={styles.stubCopy}>
                                <Text style={styles.stubTitle}>
                                    {title} · SIDE A
                                </Text>
                                <Text style={styles.stubSub}>
                                    {data.length} 首 ·{" "}
                                    {formatDuration(total)} · AL RECORDS
                                </Text>
                            </View>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="合上唱片"
                            onPress={onBack}
                            style={({ pressed }) => [
                                styles.close,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.closeText}>
                                合上唱片
                            </Text>
                        </Pressable>
                    </View>
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
}

export function PaperAction({
    label,
    onPress,
    primary,
}: {
    label: string;
    onPress?: () => void;
    primary?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.paperAction,
                primary && styles.paperActionPrimary,
                pressed && PRESSED,
            ]}>
            <Text
                style={[
                    styles.paperActionText,
                    primary && styles.paperActionTextPrimary,
                ]}>
                {label}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: R.paper },
    listContent: { paddingHorizontal: 18, paddingBottom: 80 },
    summary: {
        flexDirection: "row",
        gap: 12,
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    pullout: { width: 96, height: 96, position: "relative" },
    vinylBehind: {
        position: "absolute",
        left: 14,
        top: -6,
        opacity: 0.9,
    },
    cover: {
        position: "absolute",
        left: 0,
        top: 0,
        width: 96,
        height: 96,
    },
    summaryCopy: { flex: 1, minWidth: 0, justifyContent: "center" },
    summaryKind: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    summaryTitle: {
        marginTop: 4,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    summarySub: {
        marginTop: 4,
        color: R.text2,
        fontSize: 7.5,
    },
    actions: {
        marginTop: 8,
        flexDirection: "row",
        gap: 8,
    },
    paperAction: {
        flex: 1,
        minHeight: 30,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    paperActionPrimary: {
        borderColor: R.orange,
        backgroundColor: R.orange,
    },
    paperActionText: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
    paperActionTextPrimary: {
        color: R.cream,
    },
    sideHead: {
        marginTop: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: R.lineStrong,
        paddingBottom: 4,
    },
    sideNo: {
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        fontWeight: "700",
    },
    sideTitle: {
        color: R.text2,
        fontSize: 7.5,
        fontWeight: "600",
    },
    loading: {
        paddingVertical: 10,
        color: R.text3,
        fontSize: 8,
        textAlign: "center",
        letterSpacing: 0.6,
    },
    empty: { paddingVertical: 30, alignItems: "center" },
    emptyTitle: {
        color: R.text3,
        fontFamily: "NotoSerifSC",
        fontSize: 12,
    },
    retry: {
        marginTop: 10,
        paddingVertical: 9,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    retryText: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    track: {
        minHeight: 34,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    trackNo: {
        width: 24,
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    trackCopy: { flex: 1, minWidth: 0 },
    trackTitle: { color: R.ink, fontSize: 9 },
    trackTitleOn: { color: R.orange },
    trackSub: { marginTop: 1, color: R.text3, fontSize: 7 },
    trackDur: {
        color: R.text3,
        fontSize: 7,
        fontFamily: "monospace",
    },
    footer: { marginTop: 14 },
    note: {
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    noteTitle: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1,
    },
    noteText: {
        marginTop: 4,
        color: R.text2,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        lineHeight: 14,
    },
    noteSign: {
        marginTop: 4,
        color: R.text3,
        fontSize: 7,
        textAlign: "right",
    },
    stub: {
        marginTop: 10,
        flexDirection: "row",
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    stubAdmit: {
        width: 34,
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        textAlign: "center",
        textAlignVertical: "center",
        borderRightWidth: 1,
        borderRightColor: R.lineStrong,
    },
    stubCopy: { flex: 1, padding: 8 },
    stubTitle: { color: R.ink, fontSize: 8, fontWeight: "700" },
    stubSub: { marginTop: 2, color: R.text3, fontSize: 6.5 },
    close: {
        marginTop: 10,
        alignSelf: "center",
        paddingHorizontal: 20,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    closeText: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
});