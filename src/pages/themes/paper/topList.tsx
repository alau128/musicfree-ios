import React, { useEffect, useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { RequestStateCode } from "@/constants/commonConst";
import useGetTopList from "@/pages/topList/hooks/useGetTopList";
import { pluginsTopListAtom } from "@/pages/topList/store/atoms";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    TopBar,
} from "./components";

function SectionHead({
    title,
    en,
    right,
}: {
    title: string;
    en: string;
    right?: string;
}) {
    return (
        <View style={styles.sectionHead}>
            <View style={styles.sectionMark} />
            <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <Text style={styles.sectionEn}>{en}</Text>
            </View>
            {right ? <Text style={styles.sectionRight}>{right}</Text> : null}
        </View>
    );
}

function ChartCard({
    item,
    rank,
    onPress,
}: {
    item: IMusic.IMusicSheetItemBase;
    rank: number;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.chartCard,
                pressed && PRESSED,
            ]}>
            <View style={styles.chartCover}>
                <Cover
                    uri={item.coverImg || item.artwork}
                    size={118}
                    radius={1}
                    style={styles.chartArt}
                />
                <Text style={styles.chartRank}>
                    {`${rank}`.padStart(2, "0")}
                </Text>
                <View style={styles.chartCount}>
                    <Icon
                        name="play"
                        size={7}
                        color="rgba(255,246,231,0.86)"
                    />
                    <Text style={styles.chartCountText}>
                        {item.worksNum
                            ? `${item.worksNum} 首`
                            : "在店"}
                    </Text>
                </View>
            </View>
            <Text numberOfLines={1} style={styles.chartTitle}>
                {item.title}
            </Text>
            <Text numberOfLines={1} style={styles.chartSub}>
                {item.description || "店内循环"}
            </Text>
        </Pressable>
    );
}

function PaperBoards({ hash }: { hash: string }) {
    const getTopList = useGetTopList();
    const topLists = useAtomValue(pluginsTopListAtom);
    const navigate = useNavigate();
    const result = topLists[hash];

    useEffect(() => {
        getTopList(hash);
    }, [getTopList, hash]);

    const groups = result?.data ?? [];
    const loading =
        !result ||
        result.state === RequestStateCode.PENDING_FIRST_PAGE ||
        result.state === RequestStateCode.PENDING_REST_PAGE;

    if (loading && !groups.length) {
        return <Text style={styles.loading}>正在整理榜单…</Text>;
    }

    if (result?.state === RequestStateCode.ERROR) {
        return (
            <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>榜单暂时没上架</Text>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="重新整理"
                    onPress={() => getTopList(hash)}
                    style={({ pressed }) => [
                        styles.retry,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.retryText}>重新整理</Text>
                </Pressable>
            </View>
        );
    }

    if (!groups.length) {
        return (
            <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>店里还没有榜单</Text>
                <Text style={styles.emptySub}>
                    换一个插件，或稍后再来看看。
                </Text>
            </View>
        );
    }

    return (
        <>
            {groups.map((group, groupIndex) => (
                <View key={`${group.title ?? "board"}-${groupIndex}`}>
                    <SectionHead
                        title={group.title || "店内榜单"}
                        en="IN-STORE CHARTS"
                        right={`${group.data.length} 张`}
                    />
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.rail}>
                        {group.data.map((item, index) => (
                            <ChartCard
                                key={`${item.platform}-${item.id}-${index}`}
                                item={item}
                                rank={index + 1}
                                onPress={() =>
                                    navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                        pluginHash: hash,
                                        topList: item,
                                    })
                                }
                            />
                        ))}
                    </ScrollView>
                </View>
            ))}
            <Text style={styles.railHint}>
                点一张榜单，整张按名次落针。
            </Text>
        </>
    );
}

export default function PaperTopList() {
    const navigation = useNavigation<any>();
    const routes = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility("getTopLists").map(
                plugin => ({
                    key: plugin.hash,
                    title: plugin.name,
                }),
            ),
        [],
    );
    const [selected, setSelected] = useState(routes[0]?.key ?? "");

    return (
        <Screen contentStyle={styles.content}>
            <TopBar
                kicker="AL RECORDS · IN-STORE CHARTS"
                title="店内榜单"
                right="ALL BOARDS"
                onBack={() => navigation.goBack()}
            />
            {routes.length ? (
                <>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.pluginRow}>
                        {routes.map(route => {
                            const active = route.key === selected;
                            return (
                                <Pressable
                                    key={route.key}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => setSelected(route.key)}
                                    style={({ pressed }) => [
                                        styles.pluginChip,
                                        active && styles.pluginChipOn,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text
                                        style={[
                                            styles.pluginText,
                                            active && styles.pluginTextOn,
                                        ]}>
                                        {route.title}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                    {selected ? <PaperBoards hash={selected} /> : null}
                </>
            ) : (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>
                        还没接入榜单插件
                    </Text>
                    <Text style={styles.emptySub}>
                        到设置里启用一个支持榜单的插件。
                    </Text>
                </View>
            )}

            <View style={styles.note}>
                <Text style={styles.noteTitle}>店员留话</Text>
                <Text style={styles.noteText}>
                    榜单每天换一次货架，先看封面，再点开听整张。
                </Text>
                <Text style={styles.noteSign}>— 店员 AL</Text>
            </View>

        </Screen>
    );
}

const styles = StyleSheet.create({
    content: { paddingBottom: 96 },
    pluginRow: {
        gap: 6,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: R.lineStrong,
    },
    pluginChip: {
        height: 28,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
        justifyContent: "center",
    },
    pluginChipOn: {
        backgroundColor: R.ink,
        borderColor: R.ink,
    },
    pluginText: {
        color: R.text2,
        fontSize: 8,
        fontWeight: "600",
    },
    pluginTextOn: { color: R.cream },
    sectionHead: {
        marginTop: 18,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    sectionMark: {
        width: 8,
        height: 8,
        backgroundColor: R.orange,
    },
    sectionCopy: { flex: 1 },
    sectionTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    sectionEn: {
        marginTop: 1,
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    sectionRight: {
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
        letterSpacing: 0.4,
    },
    rail: {
        gap: 12,
        paddingTop: 8,
        paddingBottom: 10,
        paddingRight: 6,
        borderBottomWidth: 2,
        borderBottomColor: R.line,
    },
    chartCard: {
        width: 118,
    },
    chartCover: {
        width: 118,
        height: 118,
        position: "relative",
    },
    chartArt: {
        width: 118,
        height: 118,
    },
    chartRank: {
        position: "absolute",
        left: 0,
        top: 0,
        minWidth: 22,
        height: 20,
        paddingHorizontal: 4,
        backgroundColor: R.paper,
        color: R.ink,
        fontSize: 9,
        fontWeight: "800",
        fontFamily: "monospace",
        textAlign: "center",
        lineHeight: 20,
        overflow: "hidden",
    },
    chartCount: {
        position: "absolute",
        right: 0,
        bottom: 0,
        height: 18,
        paddingHorizontal: 5,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: "rgba(20,16,11,0.82)",
    },
    chartCountText: {
        color: "rgba(255,246,231,0.9)",
        fontSize: 6,
        fontWeight: "700",
    },
    chartTitle: {
        marginTop: 6,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 10.5,
        fontWeight: "700",
    },
    chartSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 7,
    },
    railHint: {
        marginTop: 6,
        color: R.text3,
        fontSize: 6.5,
        textAlign: "center",
        letterSpacing: 0.4,
    },
    loading: {
        paddingVertical: 26,
        color: R.text3,
        fontSize: 8,
        textAlign: "center",
        letterSpacing: 0.6,
    },
    emptyCard: {
        marginTop: 14,
        padding: 16,
        alignItems: "center",
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    emptyTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 13,
        fontWeight: "700",
    },
    emptySub: {
        marginTop: 4,
        color: R.text3,
        fontSize: 7.5,
    },
    retry: {
        marginTop: 10,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    retryText: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    note: {
        marginTop: 14,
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
});