import React, { useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { RequestStateCode } from "@/constants/commonConst";
import useRecommendListTags from "@/pages/recommendSheets/hooks/useRecommendListTags";
import useRecommendSheets from "@/pages/recommendSheets/hooks/useRecommendSheets";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    TopBar,
    Vinyl,
} from "./components";

function SheetCard({
    sheet,
    onPress,
}: {
    sheet: IMusic.IMusicSheetItemBase;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={sheet.title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.sleeve,
                pressed && PRESSED,
            ]}>
            <Text style={styles.sleeveTab}>
                {(sheet.platform || "AL RECORDS").toUpperCase()}
            </Text>
            <View style={styles.sleeveArt}>
                <View style={styles.vinylPeek}>
                    <Vinyl size={84} />
                </View>
                <Cover
                    uri={sheet.coverImg || sheet.artwork}
                    size={170}
                    radius={1}
                    style={styles.sleeveCover}
                />
                <View style={styles.sleeveCount}>
                    <Icon
                        name="play"
                        size={7}
                        color="rgba(255,246,231,0.86)"
                    />
                    <Text style={styles.sleeveCountText}>
                        {sheet.worksNum ? `${sheet.worksNum} 首` : "在架"}
                    </Text>
                </View>
            </View>
            <View style={styles.sleeveLabel}>
                <Text numberOfLines={1} style={styles.sleeveTitle}>
                    {sheet.title}
                </Text>
                <Text numberOfLines={1} style={styles.sleeveSub}>
                    {sheet.worksNum ?? 0} 首 · {sheet.platform || "LOCAL"}
                </Text>
            </View>
        </Pressable>
    );
}

function PaperShelf({ hash }: { hash: string }) {
    const tags = useRecommendListTags(hash);
    const defaultTag: ICommon.IUnique = useMemo(
        () => ({ id: "", title: "全部" }),
        [],
    );
    const [selectedTag, setSelectedTag] =
        useState<ICommon.IUnique>(defaultTag);
    const [expanded, setExpanded] = useState(false);
    const [query, sheets, status] = useRecommendSheets(hash, selectedTag);
    const navigate = useNavigate();

    const pinned = tags?.pinned ?? [];
    const groups = useMemo(() => tags?.data ?? [], [tags]);
    const allTags = useMemo(
        () => groups.flatMap(group => group.data ?? []),
        [groups],
    );
    const loading =
        status === RequestStateCode.PENDING_FIRST_PAGE ||
        status === RequestStateCode.PENDING_REST_PAGE;

    return (
        <>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagRow}>
                {[defaultTag, ...pinned].map(tag => {
                    const active = selectedTag.id === tag.id;
                    return (
                        <Pressable
                            key={`tag-${tag.id}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() =>
                                setSelectedTag({
                                    id: tag.id,
                                    title: tag.title,
                                })
                            }
                            style={({ pressed }) => [
                                styles.tagChip,
                                active && styles.tagChipOn,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.tagText,
                                    active && styles.tagTextOn,
                                ]}>
                                {tag.title}
                            </Text>
                        </Pressable>
                    );
                })}
                {allTags.length ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="全部分类"
                        onPress={() => setExpanded(value => !value)}
                        style={({ pressed }) => [
                            styles.tagChip,
                            expanded && styles.tagChipOn,
                            pressed && PRESSED,
                        ]}>
                        <Text
                            style={[
                                styles.tagText,
                                expanded && styles.tagTextOn,
                            ]}>
                            全部分类
                        </Text>
                    </Pressable>
                ) : null}
            </ScrollView>
            {expanded && allTags.length ? (
                <View style={styles.allTags}>
                    {allTags.map(tag => {
                        const active = selectedTag.id === tag.id;
                        return (
                            <Pressable
                                key={`all-${tag.id}`}
                                accessibilityRole="button"
                                onPress={() =>
                                    setSelectedTag({
                                        id: tag.id,
                                        title: tag.title,
                                    })
                                }
                                style={({ pressed }) => [
                                    styles.smallTag,
                                    active && styles.smallTagOn,
                                    pressed && PRESSED,
                                ]}>
                                <Text
                                    style={[
                                        styles.smallTagText,
                                        active && styles.smallTagTextOn,
                                    ]}>
                                    {tag.title}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            ) : null}

            <View style={styles.shelfHead}>
                <View style={styles.shelfMark} />
                <Text style={styles.shelfTitle}>
                    {selectedTag.id ? selectedTag.title : "店员货架"}
                </Text>
                <Text style={styles.shelfEn}>STAFF SHELF</Text>
                <Text style={styles.shelfCount}>
                    {sheets.length} 张
                </Text>
            </View>

            {!sheets.length && loading ? (
                <Text style={styles.loading}>正在上架…</Text>
            ) : null}
            {!sheets.length && !loading ? (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>
                        这排货架还是空的
                    </Text>
                    <Text style={styles.emptySub}>
                        换一个分类，或稍后再来翻。
                    </Text>
                    {status === RequestStateCode.ERROR ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新上架"
                            onPress={() => query()}
                            style={({ pressed }) => [
                                styles.retry,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.retryText}>重新上架</Text>
                        </Pressable>
                    ) : null}
                </View>
            ) : null}

            <View style={styles.grid}>
                {sheets.map((sheet, index) => (
                    <SheetCard
                        key={`${sheet.platform}-${sheet.id}-${index}`}
                        sheet={sheet}
                        onPress={() =>
                            navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                pluginHash: hash,
                                sheetInfo: sheet,
                            })
                        }
                    />
                ))}
            </View>

            {sheets.length ? (
                <View style={styles.shelfFoot}>
                    {loading ? (
                        <Text style={styles.loading}>正在上架…</Text>
                    ) : status === RequestStateCode.FINISHED ? (
                        <Text style={styles.footNote}>
                            这是货架最里面了
                        </Text>
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="再翻一箱"
                            onPress={() => query()}
                            style={({ pressed }) => [
                                styles.more,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.moreText}>再翻一箱</Text>
                        </Pressable>
                    )}
                </View>
            ) : null}
        </>
    );
}

export default function PaperRecommendSheets() {
    const navigation = useNavigation<any>();
    const routes = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility(
                "getRecommendSheetsByTag",
            ).map(plugin => ({
                key: plugin.hash,
                title: plugin.name,
            })),
        [],
    );
    const [selected, setSelected] = useState(routes[0]?.key ?? "");

    return (
        <Screen contentStyle={styles.content}>
            <TopBar
                kicker="AL RECORDS · STAFF SHELF"
                title="店员货架"
                right="RECOMMENDED"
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
                    {selected ? (
                        <PaperShelf key={selected} hash={selected} />
                    ) : null}
                </>
            ) : (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>
                        还没接入歌单插件
                    </Text>
                    <Text style={styles.emptySub}>
                        到设置里启用一个支持推荐歌单的插件。
                    </Text>
                </View>
            )}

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
    tagRow: {
        gap: 6,
        alignItems: "center",
        paddingTop: 10,
        paddingBottom: 6,
    },
    tagChip: {
        height: 26,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
        justifyContent: "center",
    },
    tagChipOn: {
        backgroundColor: R.ink,
        borderColor: R.ink,
    },
    tagText: { color: R.text2, fontSize: 7.5 },
    tagTextOn: { color: R.cream },
    allTags: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 5,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: R.line,
    },
    smallTag: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    smallTagOn: {
        borderColor: R.orange,
        backgroundColor: R.raised,
    },
    smallTagText: { color: R.text3, fontSize: 7 },
    smallTagTextOn: { color: R.orange, fontWeight: "700" },
    shelfHead: {
        marginTop: 14,
        flexDirection: "row",
        alignItems: "baseline",
        gap: 6,
        borderBottomWidth: 2,
        borderBottomColor: R.lineStrong,
        paddingBottom: 5,
    },
    shelfMark: {
        width: 8,
        height: 8,
        backgroundColor: R.orange,
        alignSelf: "center",
    },
    shelfTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    shelfEn: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    shelfCount: {
        marginLeft: "auto",
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    grid: {
        marginTop: 12,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 14,
    },
    sleeve: {
        width: "48%",
        paddingTop: 12,
    },
    sleeveTab: {
        position: "absolute",
        left: 0,
        top: 0,
        color: R.orange,
        fontSize: 5.5,
        fontFamily: "monospace",
        letterSpacing: 0.6,
    },
    sleeveArt: {
        width: "100%",
        aspectRatio: 1,
        justifyContent: "flex-end",
        alignItems: "flex-end",
    },
    vinylPeek: {
        position: "absolute",
        right: -9,
        top: 0,
    },
    sleeveCover: {
        width: "100%",
        height: "100%",
    },
    sleeveCount: {
        position: "absolute",
        right: 0,
        bottom: 0,
        height: 17,
        paddingHorizontal: 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: "rgba(20,16,11,0.82)",
    },
    sleeveCountText: {
        color: "rgba(255,246,231,0.9)",
        fontSize: 6,
        fontWeight: "700",
    },
    sleeveLabel: {
        padding: 5,
        backgroundColor: R.raised,
        borderWidth: 1,
        borderTopWidth: 0,
        borderColor: R.line,
    },
    sleeveTitle: {
        color: R.ink,
        fontSize: 8.5,
        fontWeight: "600",
    },
    sleeveSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 6,
    },
    loading: {
        paddingVertical: 20,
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
    shelfFoot: {
        marginTop: 12,
        alignItems: "center",
    },
    more: {
        paddingVertical: 9,
        paddingHorizontal: 22,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    moreText: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
    footNote: {
        color: R.text3,
        fontSize: 7,
        letterSpacing: 0.6,
    },
});