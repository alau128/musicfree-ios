import React, { useRef, useState } from "react";
import {
    Modal,
    PanResponder,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextStyle,
    Vibration,
    View,
    ViewStyle,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import FastImage from "@/components/base/fastImage";
import Icon, { IIconName } from "@/components/base/icon";
import { ImgAsset } from "@/constants/assetsConst";
import PersistStatus from "@/utils/persistStatus";
import ModalScrollView from "@/pages/themes/shared/ModalScrollView";
import { P, DISPLAY_FONT, MONO_FONT } from "./theme";

export const PRESSED = { opacity: 0.55 };

export function folioHaptic(ms = 6) {
    if (PersistStatus.get("folio.wheelHaptic") === false) {
        return;
    }
    try {
        Vibration.vibrate(ms);
    } catch {}
}

/** 方形封面：墨线框 + 硬边 */
export function Cover({
    uri,
    size,
    style,
}: {
    uri?: string | null;
    size: number;
    radius?: number;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <FastImage
            source={uri ?? undefined}
            placeholderSource={ImgAsset.albumDefault}
            style={[
                {
                    width: size,
                    height: size,
                    backgroundColor: P.paper3,
                    borderWidth: 1.5,
                    borderColor: P.ink,
                },
                style as any,
            ]}
        />
    );
}

export function Screen({
    children,
    header,
    scroll = true,
    contentStyle,
    style,
}: {
    children: React.ReactNode;
    header?: React.ReactNode;
    scroll?: boolean;
    contentStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
}) {
    const insets = useSafeAreaInsets();
    return (
        <View style={[styles.screen, { paddingTop: insets.top }, style]}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" />
            <LinearGradient
                colors={[P.body0, P.body1, P.body2]}
                locations={[0, 0.45, 1]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />
            {header}
            {scroll ? (
                <ScrollView
                    style={styles.flex1}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.content,
                        { paddingBottom: 28 + insets.bottom },
                        contentStyle,
                    ]}>
                    {children}
                </ScrollView>
            ) : (
                <View style={[styles.content, styles.flex1, contentStyle]}>
                    {children}
                </View>
            )}
        </View>
    );
}

/** 报头栏：纸底、墨线、编号 */
export function StatusStrip({
    left,
    title,
    right,
    backLabel,
    onBack,
    actionLabel,
    onAction,
    ticks,
}: {
    left?: string;
    title: string;
    right?: string;
    backLabel?: string;
    onBack?: () => void;
    actionLabel?: string;
    onAction?: () => void;
    ticks?: number;
}) {
    return (
        <View style={styles.status}>
            {onBack ? (
                <Key
                    tone="dark"
                    label={backLabel ?? "← 返回"}
                    onPress={onBack}
                    style={styles.statusBack}
                    textStyle={styles.statusBackText}
                    accessibilityLabel="返回"
                />
            ) : (
                <Text numberOfLines={1} style={styles.statusLeft}>
                    {left ?? "ALmusic"}
                </Text>
            )}
            <Text numberOfLines={1} style={styles.statusTitle}>
                {title}
            </Text>
            {actionLabel && onAction ? (
                <Key
                    tone="blue"
                    label={actionLabel}
                    onPress={onAction}
                    style={styles.statusAction}
                    textStyle={styles.statusActionText}
                    accessibilityLabel={actionLabel}
                />
            ) : ticks ? (
                <View style={styles.ticks}>
                    {Array.from({ length: ticks }).map((_, i) => (
                        <View
                            key={i}
                            style={[
                                styles.tickDot,
                                i === 0 && styles.tickDotOn,
                            ]}
                        />
                    ))}
                </View>
            ) : (
                <Text numberOfLines={1} style={styles.statusRight}>
                    {right ?? ""}
                </Text>
            )}
        </View>
    );
}

type KeyTone = "blue" | "dark" | "pearl";

const TONES: Record<
    KeyTone,
    { bg: string; text: string; icon: string; edge: string; depth: number }
> = {
    blue: { bg: P.red, text: "#FFFFFF", icon: "#FFFFFF", edge: P.ink, depth: 3 },
    dark: { bg: P.ink, text: P.paper, icon: P.paper, edge: P.ink, depth: 3 },
    pearl: { bg: P.card, text: P.ink, icon: P.ink, edge: P.ink, depth: 2 },
};

/** 印刷按键：直角、墨线框、实心色块 */
export function Key({
    tone = "blue",
    label,
    onPress,
    style,
    textStyle,
    icon,
    iconSize = 15,
    disabled,
    accessibilityLabel,
}: {
    tone?: KeyTone;
    label?: string;
    onPress?: () => void;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
    icon?: IIconName;
    iconSize?: number;
    disabled?: boolean;
    accessibilityLabel?: string;
}) {
    const t = TONES[tone];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={{ disabled: !!disabled }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.key,
                {
                    backgroundColor: t.bg,
                    borderColor: t.edge,
                    borderBottomWidth: t.depth,
                },
                pressed && styles.keyPressed,
                disabled && { opacity: 0.45 },
                style,
            ]}>
            {icon ? <Icon name={icon} size={iconSize} color={t.icon} /> : null}
            {label ? (
                <Text
                    numberOfLines={1}
                    style={[styles.keyText, { color: t.text }, textStyle]}>
                    {label}
                </Text>
            ) : null}
        </Pressable>
    );
}

export function Tag({
    text,
    tone = "plain",
}: {
    text: string;
    tone?: "plain" | "nc" | "ai" | "like" | "play" | "try";
}) {
    return (
        <Text
            style={[
                styles.tag,
                tone === "nc" && styles.tagNc,
                tone === "ai" && styles.tagAi,
                tone === "like" && styles.tagLike,
                tone === "play" && styles.tagPlay,
                tone === "try" && styles.tagTry,
            ]}>
            {text}
        </Text>
    );
}

export function SectionHead({ title, en }: { title: string; en?: string }) {
    return (
        <View style={styles.hsect}>
            <View style={styles.hsectMark} />
            <Text style={styles.hsectTitle}>{title}</Text>
            {en ? <Text style={styles.hsectEn}>{en}</Text> : null}
        </View>
    );
}

export function SegTabs({
    tabs,
    value,
    onChange,
    style,
}: {
    tabs: Array<{ key: string; label: string }>;
    value: string;
    onChange: (key: string) => void;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[styles.seg, style]}>
            {tabs.map((tab, i) => {
                const active = tab.key === value;
                return (
                    <Pressable
                        key={tab.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => onChange(tab.key)}
                        style={[
                            styles.segItem,
                            i > 0 && styles.segItemLine,
                            active && styles.segItemOn,
                        ]}>
                        <Text
                            style={[
                                styles.segText,
                                active && styles.segTextOn,
                            ]}>
                            {tab.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

export function FolioSwitch({
    value,
    onValueChange,
}: {
    value: boolean;
    onValueChange: (v: boolean) => void;
}) {
    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: value }}
            onPress={() => onValueChange(!value)}
            style={[styles.switch, value && styles.switchOn]}>
            <View style={[styles.switchKnob, value && styles.switchKnobOn]} />
        </Pressable>
    );
}

export function TrackRow({
    index,
    cover,
    title,
    sub,
    dur,
    active,
    onPress,
    right,
}: {
    index?: number;
    cover?: string | null;
    title: string;
    sub?: string;
    dur?: string;
    active?: boolean;
    onPress?: () => void;
    right?: React.ReactNode;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.lrow,
                active && styles.lrowActive,
                pressed && styles.rowPressed,
            ]}>
            {typeof index === "number" ? (
                <Text style={[styles.lidx, active && styles.lidxOn]}>
                    {`${index + 1}`.padStart(2, "0")}
                </Text>
            ) : null}
            {cover ? (
                <Cover uri={cover} size={44} style={styles.lcov} />
            ) : null}
            <View style={styles.lmain}>
                <Text
                    numberOfLines={1}
                    style={[styles.ltt, active && styles.lttOn]}>
                    {title}
                </Text>
                {sub ? (
                    <Text
                        numberOfLines={1}
                        style={[styles.lts, active && styles.ltsOn]}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {right}
            {dur ? (
                <Text style={[styles.ldur, active && styles.ldurOn]}>
                    {dur}
                </Text>
            ) : null}
        </Pressable>
    );
}

export function LibRow({
    cover,
    title,
    sub,
    tag,
    tagTone = "nc",
    onPress,
}: {
    cover?: string | null;
    title: string;
    sub?: string;
    tag?: string;
    tagTone?: "plain" | "nc" | "ai" | "like" | "play" | "try";
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.librow,
                pressed && styles.rowPressed,
            ]}>
            <Cover uri={cover} size={50} style={styles.lcov} />
            <View style={styles.libmain}>
                <Text numberOfLines={1} style={styles.libt}>
                    {title}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.libs}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {tag ? <Tag text={tag} tone={tagTone} /> : null}
            {!tag ? (
                <Text style={styles.chevGlyph}>↗</Text>
            ) : null}
        </Pressable>
    );
}

export function EntryRow({
    icon,
    title,
    sub,
    tag,
    tagTone = "ai",
    tone = "blue",
    onPress,
}: {
    icon: IIconName;
    title: string;
    sub?: string;
    tag?: string;
    tagTone?: "plain" | "nc" | "ai" | "like" | "play" | "try";
    tone?: "blue" | "dark";
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.entry,
                pressed && styles.rowPressed,
            ]}>
            <View
                style={[
                    styles.ico,
                    tone === "dark" && styles.icoDark,
                ]}>
                <Icon
                    name={icon}
                    size={17}
                    color={tone === "dark" ? P.acid : "#FFFFFF"}
                />
            </View>
            <View style={styles.entryMain}>
                <Text numberOfLines={1} style={styles.entryTitle}>
                    {title}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.entrySub}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {tag ? <Tag text={tag} tone={tagTone} /> : null}
            {!tag ? <Text style={styles.chevGlyph}>→</Text> : null}
        </Pressable>
    );
}

/** 浮层：整张纸页，墨线报头 */
export function Overlay({
    visible,
    title,
    right,
    onClose,
    children,
}: {
    visible: boolean;
    title: string;
    right?: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    const insets = useSafeAreaInsets();
    return (
        <Modal
            visible={visible}
            animationType="slide"
            statusBarTranslucent
            onRequestClose={onClose}>
            <View style={[styles.ovRoot, { paddingTop: insets.top }]}>
                <LinearGradient
                    colors={[P.ovBg0, P.ovBg1]}
                    style={StyleSheet.absoluteFill}
                />
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor="transparent"
                />
                <View style={styles.ovHead}>
                    <Key
                        tone="dark"
                        label="← 返回"
                        onPress={onClose}
                        style={styles.ovBack}
                        textStyle={styles.ovBackText}
                        accessibilityLabel="返回"
                    />
                    <Text numberOfLines={1} style={styles.ovTitle}>
                        {title}
                    </Text>
                    <Text numberOfLines={1} style={styles.ovRight}>
                        {right ?? ""}
                    </Text>
                </View>
                <ModalScrollView
                    style={styles.flex1}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={[
                        styles.ovBody,
                        { paddingBottom: 30 + insets.bottom },
                    ]}>
                    {children}
                </ModalScrollView>
            </View>
        </Modal>
    );
}

export function OvOpt({
    label,
    value,
    onPress,
    active,
}: {
    label: string;
    value?: string;
    onPress?: () => void;
    active?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.ovOpt,
                pressed && { backgroundColor: "rgba(17,17,17,0.05)" },
            ]}>
            <Text style={styles.ovOptLabel}>{label}</Text>
            <View style={styles.ovOptRight}>
                {value ? (
                    <Text
                        style={[
                            styles.ovOptValue,
                            active && { color: P.red },
                        ]}>
                        {value}
                    </Text>
                ) : null}
                <Text style={styles.ovOptArrow}>→</Text>
            </View>
        </Pressable>
    );
}

export function OvTrackRow({
    index,
    title,
    sub,
    dur,
    active,
    onPress,
}: {
    index: number;
    title: string;
    sub?: string;
    dur?: string;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.ovRow,
                pressed && { backgroundColor: "rgba(17,17,17,0.05)" },
            ]}>
            <Text style={[styles.ovIdx, active && { color: P.red }]}>
                {`${index + 1}`.padStart(2, "0")}
            </Text>
            <View style={styles.ovTrackMain}>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.ovTrackTitle,
                        active && { color: P.red, fontWeight: "800" },
                    ]}>
                    {title}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.ovTrackSub}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {dur ? <Text style={styles.ovDur}>{dur}</Text> : null}
        </Pressable>
    );
}

/** 可拖动进度条：墨轨朱红填充，方形滑钮 */
export function SeekBar({
    value,
    onSeek,
    trackStyle,
    fillStyle,
    knobStyle,
}: {
    value: number;
    onSeek: (ratio: number) => void;
    trackStyle?: StyleProp<ViewStyle>;
    fillStyle?: StyleProp<ViewStyle>;
    knobStyle?: StyleProp<ViewStyle>;
}) {
    const [drag, setDrag] = useState<number | null>(null);
    const dragRef = useRef<number | null>(null);
    const widthRef = useRef(0);
    const onSeekRef = useRef(onSeek);
    onSeekRef.current = onSeek;

    const pan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: evt => {
                const w = widthRef.current || 1;
                const r = Math.max(
                    0,
                    Math.min(1, evt.nativeEvent.locationX / w),
                );
                dragRef.current = r;
                setDrag(r);
            },
            onPanResponderMove: evt => {
                const w = widthRef.current || 1;
                const r = Math.max(
                    0,
                    Math.min(1, evt.nativeEvent.locationX / w),
                );
                dragRef.current = r;
                setDrag(r);
            },
            onPanResponderRelease: () => {
                const r = dragRef.current;
                dragRef.current = null;
                setDrag(null);
                if (r !== null) {
                    onSeekRef.current(r);
                }
            },
            onPanResponderTerminate: () => {
                dragRef.current = null;
                setDrag(null);
            },
        }),
    ).current;

    const pct = Math.max(0, Math.min(1, drag ?? value)) * 100;
    return (
        <View
            {...pan.panHandlers}
            onLayout={e => {
                widthRef.current = e.nativeEvent.layout.width;
            }}
            style={[styles.seekHit, trackStyle]}>
            <View style={[styles.seekRail, fillStyle && { opacity: 0.9 }]} />
            <View
                style={[styles.seekFill, { width: `${pct}%` }, fillStyle]}
            />
            <View
                style={[styles.seekKnob, { left: `${pct}%` }, knobStyle]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    flex1: { flex: 1 },
    screen: {
        flex: 1,
        backgroundColor: P.paper,
        overflow: "hidden",
    },
    content: {
        paddingHorizontal: 0,
        flexGrow: 1,
    },

    /* masthead */
    status: {
        height: 54,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        backgroundColor: P.paper,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
    },
    statusLeft: {
        width: 86,
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.ink,
    },
    statusTitle: {
        flex: 1,
        fontFamily: DISPLAY_FONT,
        fontSize: 17,
        fontWeight: "800",
        letterSpacing: 2.2,
        color: P.ink,
        textAlign: "center",
    },
    statusRight: {
        width: 86,
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: P.ink2,
        textAlign: "right",
    },
    statusBack: {
        height: 34,
        paddingHorizontal: 10,
        borderBottomWidth: 2,
    },
    statusBackText: {
        fontSize: 11,
        letterSpacing: 0.6,
    },
    statusAction: {
        height: 34,
        paddingHorizontal: 10,
        borderBottomWidth: 2,
    },
    statusActionText: {
        fontSize: 11,
        letterSpacing: 0.6,
    },
    ticks: {
        width: 86,
        flexDirection: "row",
        justifyContent: "flex-end",
        alignItems: "center",
        gap: 3,
    },
    tickDot: {
        width: 5,
        height: 5,
        backgroundColor: "rgba(17,17,17,0.22)",
    },
    tickDotOn: {
        backgroundColor: P.red,
        width: 9,
    },

    /* key */
    key: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        minHeight: 38,
        paddingHorizontal: 14,
        borderRadius: 0,
    },
    keyPressed: {
        transform: [{ translateY: 2 }],
        opacity: 0.86,
    },
    keyText: {
        fontFamily: DISPLAY_FONT,
        fontSize: 13,
        fontWeight: "800",
        letterSpacing: 1.1,
    },

    /* tag */
    tag: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 0.8,
        color: P.ink2,
        borderWidth: 1,
        borderColor: P.ink3,
        paddingHorizontal: 5,
        paddingVertical: 2,
        overflow: "hidden",
        borderRadius: 0,
    },
    tagNc: {
        color: P.cobalt,
        borderColor: P.cobalt,
    },
    tagAi: {
        color: P.white,
        backgroundColor: P.cobalt,
        borderColor: P.cobalt,
    },
    tagLike: {
        color: P.white,
        backgroundColor: P.red,
        borderColor: P.ink,
    },
    tagPlay: {
        color: P.acid,
        backgroundColor: P.ink,
        borderColor: P.ink,
    },
    tagTry: {
        color: P.ink,
        backgroundColor: P.acid,
        borderColor: P.ink,
    },

    /* section head */
    hsect: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 20,
        marginBottom: 10,
        paddingBottom: 6,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
    },
    hsectMark: {
        width: 6,
        height: 20,
        backgroundColor: P.red,
        marginRight: 8,
    },
    hsectTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        fontWeight: "800",
        letterSpacing: 0.2,
        color: P.ink,
    },
    hsectEn: {
        marginLeft: "auto",
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 1.4,
        color: P.ink3,
    },

    /* segmented tabs */
    seg: {
        flexDirection: "row",
        borderWidth: 1.5,
        borderColor: P.ink,
        marginBottom: 12,
    },
    segItem: {
        flex: 1,
        paddingVertical: 9,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: P.card,
    },
    segItemLine: {
        borderLeftWidth: 1.5,
        borderLeftColor: P.ink,
    },
    segItemOn: {
        backgroundColor: P.ink,
    },
    segText: {
        fontFamily: DISPLAY_FONT,
        fontSize: 12,
        fontWeight: "800",
        letterSpacing: 1.2,
        color: P.ink2,
    },
    segTextOn: {
        color: P.acid,
    },

    /* switch */
    switch: {
        width: 50,
        height: 26,
        borderWidth: 1.5,
        borderColor: P.ink,
        backgroundColor: P.card,
        justifyContent: "center",
        paddingHorizontal: 2,
    },
    switchOn: {
        backgroundColor: P.ink,
    },
    switchKnob: {
        width: 18,
        height: 16,
        backgroundColor: P.ink,
    },
    switchKnobOn: {
        backgroundColor: P.acid,
        alignSelf: "flex-end",
    },

    /* rows */
    rowPressed: {
        opacity: 0.55,
    },
    lrow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
        gap: 10,
    },
    lrowActive: {
        backgroundColor: P.ink,
        borderBottomColor: P.ink,
    },
    lidx: {
        width: 28,
        fontFamily: MONO_FONT,
        fontSize: 12,
        fontWeight: "700",
        color: P.ink3,
    },
    lidxOn: {
        color: P.acid,
    },
    lcov: {
        borderWidth: 1,
        borderColor: P.ink,
    },
    lmain: {
        flex: 1,
        minWidth: 0,
    },
    ltt: {
        fontSize: 14.5,
        fontWeight: "700",
        color: P.ink,
        letterSpacing: 0.1,
    },
    lttOn: {
        color: P.paper,
    },
    lts: {
        marginTop: 2,
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink3,
    },
    ltsOn: {
        color: "rgba(242,239,231,0.55)",
    },
    ldur: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: P.ink2,
    },
    ldurOn: {
        color: P.paper,
    },

    librow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
        gap: 12,
    },
    libmain: {
        flex: 1,
        minWidth: 0,
    },
    libt: {
        fontSize: 15,
        fontWeight: "700",
        color: P.ink,
    },
    libs: {
        marginTop: 3,
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink3,
    },
    chevGlyph: {
        fontFamily: MONO_FONT,
        fontSize: 15,
        fontWeight: "700",
        color: P.ink,
    },

    entry: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 11,
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
        gap: 12,
    },
    ico: {
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: P.red,
        borderWidth: 1.5,
        borderColor: P.ink,
    },
    icoDark: {
        backgroundColor: P.ink,
    },
    entryMain: {
        flex: 1,
        minWidth: 0,
    },
    entryTitle: {
        fontSize: 14.5,
        fontWeight: "700",
        color: P.ink,
    },
    entrySub: {
        marginTop: 2,
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink3,
    },

    /* overlay */
    ovRoot: {
        flex: 1,
        backgroundColor: P.paper,
    },
    ovHead: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
        gap: 10,
    },
    ovBack: {
        height: 34,
        paddingHorizontal: 10,
        borderBottomWidth: 2,
    },
    ovBackText: {
        fontSize: 11,
        letterSpacing: 0.6,
    },
    ovTitle: {
        flex: 1,
        fontFamily: DISPLAY_FONT,
        fontSize: 18,
        fontWeight: "800",
        letterSpacing: 1.4,
        color: P.ink,
    },
    ovRight: {
        maxWidth: 110,
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink2,
        textAlign: "right",
    },
    ovBody: {
        paddingHorizontal: 16,
        paddingTop: 14,
    },
    ovOpt: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 13,
        paddingHorizontal: 4,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
    },
    ovOptLabel: {
        fontSize: 14,
        fontWeight: "700",
        color: P.ink,
    },
    ovOptRight: {
        marginLeft: "auto",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    ovOptValue: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: P.ink2,
    },
    ovOptArrow: {
        fontFamily: MONO_FONT,
        fontSize: 14,
        fontWeight: "700",
        color: P.red,
    },
    ovRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 4,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
        gap: 10,
    },
    ovIdx: {
        width: 28,
        fontFamily: MONO_FONT,
        fontSize: 11,
        fontWeight: "700",
        color: P.ink3,
    },
    ovTrackMain: {
        flex: 1,
        minWidth: 0,
    },
    ovTrackTitle: {
        fontSize: 13.5,
        fontWeight: "600",
        color: P.ink,
    },
    ovTrackSub: {
        marginTop: 2,
        fontFamily: MONO_FONT,
        fontSize: 9,
        color: P.ink3,
    },
    ovDur: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: P.ink2,
    },

    /* seek */
    seekHit: {
        position: "relative",
        height: 28,
        justifyContent: "center",
    },
    seekRail: {
        position: "absolute",
        left: 0,
        right: 0,
        height: 4,
        backgroundColor: P.lineStrong,
    },
    seekFill: {
        position: "absolute",
        left: 0,
        height: 4,
        backgroundColor: P.red,
    },
    seekKnob: {
        position: "absolute",
        top: "50%",
        width: 12,
        height: 20,
        marginTop: -10,
        marginLeft: -6,
        backgroundColor: P.ink,
        borderWidth: 1.5,
        borderColor: P.paper,
    },
});