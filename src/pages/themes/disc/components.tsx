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
    View,
    ViewStyle,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import FastImage from "@/components/base/fastImage";
import Icon, { IIconName } from "@/components/base/icon";
import { ImgAsset } from "@/constants/assetsConst";
import ModalScrollView from "@/pages/themes/shared/ModalScrollView";
import { D, MONO_FONT, NARROW_FONT } from "./theme";

export const PRESSED = { opacity: 0.72 };

export function Cover({
    uri,
    size,
    radius = 3,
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
                    borderRadius: radius,
                    backgroundColor: "#111",
                    elevation: 2,
                },
                style as any,
            ]}
        />
    );
}

/** 透明 CD 盒（珠宝盒） */
export function Case({
    uri,
    width,
    height,
    spine = 9,
    style,
}: {
    uri?: string | null;
    width: number;
    height: number;
    spine?: number;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View
            style={[
                styles.caseWrap,
                { width, height, paddingLeft: spine + 2 },
                style,
            ]}>
            <LinearGradient
                colors={["#F8F9F9", "#DDE2E3"]}
                style={StyleSheet.absoluteFill}
            />
            <View style={styles.caseInner}>
                <FastImage
                    source={uri ?? undefined}
                    placeholderSource={ImgAsset.albumDefault}
                    style={styles.caseCover}
                />
                <LinearGradient
                    colors={["rgba(255,255,255,0.42)", "rgba(255,255,255,0)"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    pointerEvents="none"
                    style={styles.caseGloss}
                />
            </View>
            <LinearGradient
                colors={["#AAB0B4", "#F4F5F6", "#C2C7CB"]}
                pointerEvents="none"
                style={[styles.caseSpine, { width: spine }]}
            />
        </View>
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
                colors={[D.body0, D.body1, D.body2]}
                locations={[0, 0.46, 1]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />
            <View pointerEvents="none" style={styles.screenGlass} />
            {header}
            {scroll ? (
                <ScrollView
                    style={styles.flex1}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.content,
                        { paddingBottom: 24 + insets.bottom },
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

export function HomeTop({
    sub,
    rightTop,
    rightEm,
    onMenu,
}: {
    sub: string;
    rightTop: string;
    rightEm: string;
    onMenu?: () => void;
}) {
    return (
        <View style={styles.top}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开全部入口"
                onPress={onMenu}
                style={({ pressed }) => [styles.mono, pressed && PRESSED]}>
                <Text style={styles.monoText}>AL</Text>
            </Pressable>
            <View style={styles.topCopy}>
                <Text style={styles.topTitle}>
                    AL<Text style={styles.topTitleDot}>·</Text>MUSIC
                </Text>
                <Text numberOfLines={1} style={styles.topSub}>
                    {sub}
                </Text>
            </View>
            <View style={styles.topRight}>
                <Text style={styles.topRightTop}>{rightTop}</Text>
                <Text style={styles.topRightEm}>{rightEm}</Text>
            </View>
        </View>
    );
}

export function SubTop({
    backLabel,
    onBack,
    title,
    sub,
    rightTop,
    rightEm,
    actionLabel,
    onAction,
    tag,
}: {
    backLabel?: string;
    onBack?: () => void;
    title: string;
    sub?: string;
    rightTop?: string;
    rightEm?: string;
    actionLabel?: string;
    onAction?: () => void;
    tag?: string;
}) {
    return (
        <View style={styles.top}>
            {onBack ? (
                <Key
                    tone="silver"
                    label={backLabel ?? "◀ 返回"}
                    onPress={onBack}
                    style={styles.backKey}
                    textStyle={styles.backKeyText}
                    accessibilityLabel="返回"
                />
            ) : null}
            <View style={styles.subCopy}>
                <Text numberOfLines={1} style={styles.subTitle}>
                    {title}
                    {tag ? (
                        <Text style={styles.subTitleTag}> {tag}</Text>
                    ) : null}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.subSub}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {actionLabel && onAction ? (
                <Key
                    tone="dark"
                    label={actionLabel}
                    onPress={onAction}
                    style={styles.topAction}
                    textStyle={styles.topActionText}
                    accessibilityLabel={actionLabel}
                />
            ) : (
                <View style={styles.topRight}>
                    {rightTop ? (
                        <Text style={styles.topRightTop}>{rightTop}</Text>
                    ) : null}
                    {rightEm ? (
                        <Text style={styles.topRightEm}>{rightEm}</Text>
                    ) : null}
                </View>
            )}
        </View>
    );
}

type KeyTone = "silver" | "dark" | "aqua" | "ghost" | "orange";

const TONES: Record<
    KeyTone,
    {
        colors: string[];
        text: string;
        icon: string;
        edge: string;
        radius: number;
    }
> = {
    silver: {
        colors: [D.silverHi, D.silverLo],
        text: "#141C21",
        icon: "#141C21",
        edge: "#5C6468",
        radius: 5,
    },
    dark: {
        colors: [D.keyHi, D.keyMid, D.keyLo],
        text: D.lcdText,
        icon: D.lcdText,
        edge: "#0C1216",
        radius: 8,
    },
    aqua: {
        colors: ["#9FF0FF", "#4FCBE8"],
        text: "#06202A",
        icon: "#06202A",
        edge: "#1F6F85",
        radius: 7,
    },
    ghost: {
        colors: ["rgba(255,255,255,0.62)", "rgba(255,255,255,0.26)"],
        text: D.ink,
        icon: D.ink,
        edge: "rgba(0,0,0,0.22)",
        radius: 8,
    },
    orange: {
        colors: ["#F58B4C", "#D9540F"],
        text: "#FFFFFF",
        icon: "#FFFFFF",
        edge: "#8C320A",
        radius: 7,
    },
};

export function Key({
    tone = "silver",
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
                styles.keyShadow,
                { borderRadius: t.radius, shadowColor: t.edge },
                pressed && styles.keyPressed,
                disabled && { opacity: 0.5 },
                style,
            ]}>
            <LinearGradient
                colors={t.colors}
                style={[styles.keyInner, { borderRadius: t.radius }]}>
                {icon ? (
                    <Icon name={icon} size={iconSize} color={t.icon} />
                ) : null}
                {label ? (
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.keyText,
                            { color: t.text },
                            textStyle,
                        ]}>
                        {label}
                    </Text>
                ) : null}
            </LinearGradient>
        </Pressable>
    );
}

export function Tag({
    text,
    tone = "plain",
}: {
    text: string;
    tone?: "plain" | "nc" | "ai";
}) {
    return (
        <Text
            style={[
                styles.tag,
                tone === "nc" && styles.tagNc,
                tone === "ai" && styles.tagAi,
            ]}>
            {text}
        </Text>
    );
}

export function SectionHead({ title, en }: { title: string; en?: string }) {
    return (
        <View style={styles.hsect}>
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
            {tabs.map(tab => {
                const active = tab.key === value;
                return (
                    <Pressable
                        key={tab.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => onChange(tab.key)}
                        style={styles.segItem}>
                        {active ? (
                            <LinearGradient
                                colors={[D.keyHi, D.keyLo]}
                                style={styles.segActive}>
                                <Text style={styles.segTextOn}>
                                    {tab.label}
                                </Text>
                            </LinearGradient>
                        ) : (
                            <Text style={styles.segText}>{tab.label}</Text>
                        )}
                    </Pressable>
                );
            })}
        </View>
    );
}

export function DiscSwitch({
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

/** 通用歌曲行（浅色机身） */
export function TrackRow({
    index,
    cover,
    title,
    sub,
    dur,
    active,
    onPress,
    leading,
    right,
}: {
    index?: number;
    cover?: string | null;
    title: string;
    sub?: string;
    dur?: string;
    active?: boolean;
    onPress?: () => void;
    leading?: React.ReactNode;
    right?: React.ReactNode;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.lrow,
                pressed && styles.rowPressedLight,
            ]}>
            {typeof index === "number" ? (
                <Text style={styles.lidx}>{`${index + 1}`.padStart(2, "0")}</Text>
            ) : null}
            {leading}
            {cover ? <Cover uri={cover} size={46} style={styles.lcov} /> : null}
            <View style={styles.lmain}>
                <Text
                    numberOfLines={1}
                    style={[styles.ltt, active && styles.lttActive]}>
                    {title}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.lts}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {right}
            {dur ? <Text style={styles.ldur}>{dur}</Text> : null}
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
    tagTone?: "plain" | "nc" | "ai";
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.librow,
                pressed && styles.rowPressedLight,
            ]}>
            <Cover uri={cover} size={48} style={styles.lcov} />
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
                <View style={styles.chev}>
                    <Icon name="arrow-right-end-on-rectangle" size={16} color={D.ink3} />
                </View>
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
    onPress,
}: {
    icon: IIconName;
    title: string;
    sub?: string;
    tag?: string;
    tagTone?: "plain" | "nc" | "ai";
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.entry,
                pressed && styles.rowPressedLight,
            ]}>
            <LinearGradient colors={[D.keyHi, D.keyLo]} style={styles.ico}>
                <Icon name={icon} size={17} color={D.lcdText} />
            </LinearGradient>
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
            {!tag ? (
                <View style={styles.chev}>
                    <Icon name="arrow-right-end-on-rectangle" size={16} color={D.ink3} />
                </View>
            ) : null}
        </Pressable>
    );
}

/** 深色浮层（OPEN / FUNC / 歌词册页 / 模型），从底部滑入 */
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
                    colors={[D.ov0, D.ov1]}
                    style={StyleSheet.absoluteFill}
                />
                <StatusBar
                    barStyle="light-content"
                    backgroundColor="transparent"
                />
                <View style={styles.ovHead}>
                    <Key
                        tone="silver"
                        label="◀ 返回"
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
                        { paddingBottom: 28 + insets.bottom },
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
                pressed && { backgroundColor: "rgba(255,255,255,0.05)" },
            ]}>
            <Text style={styles.ovOptLabel}>{label}</Text>
            <View style={styles.ovOptRight}>
                {value ? (
                    <Text
                        style={[
                            styles.ovOptValue,
                            active && { color: D.orangeBright },
                        ]}>
                        {value}
                    </Text>
                ) : null}
                <Icon
                    name="arrow-right-end-on-rectangle"
                    size={14}
                    color={D.aqua}
                />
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
                pressed && { backgroundColor: "rgba(255,255,255,0.05)" },
            ]}>
            <Text style={[styles.ovIdx, active && { color: D.aqua }]}>
                {`${index + 1}`.padStart(2, "0")}
            </Text>
            <View style={styles.ovTrackMain}>
                <Text
                    numberOfLines={1}
                    style={[styles.ovTrackTitle, active && { color: D.aqua }]}>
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

/** 可拖动进度条（LCD 用） */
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
            style={[styles.seekTrack, trackStyle]}>
            <View style={[styles.seekFill, { width: `${pct}%` }, fillStyle]} />
            <View
                style={[
                    styles.seekKnob,
                    { left: `${pct}%` },
                    knobStyle,
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    flex1: { flex: 1 },
    screen: {
        flex: 1,
        backgroundColor: D.body1,
        overflow: "hidden",
    },
    screenGlass: {
        ...StyleSheet.absoluteFillObject,
        shadowColor: "#1E282D",
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
    },
    content: {
        paddingHorizontal: 0,
        paddingTop: 0,
    },

    /* top */
    top: {
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(20,28,34,0.22)",
        backgroundColor: "rgba(255,255,255,0.12)",
    },
    mono: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 2,
        borderColor: D.orangeBright,
        backgroundColor: D.keyLo,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
        elevation: 3,
    },
    monoText: {
        color: D.lcdText,
        fontFamily: "serif",
        fontWeight: "700",
        fontSize: 13,
    },
    topCopy: { flex: 1, minWidth: 0 },
    topTitle: {
        fontSize: 14,
        fontWeight: "700",
        letterSpacing: 3,
        color: D.ink,
    },
    topTitleDot: { color: D.orange },
    topSub: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.2,
        color: D.ink2,
        marginTop: 3,
    },
    topRight: { flexShrink: 0, alignItems: "flex-end", marginLeft: 8 },
    topRightTop: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.4,
        color: "rgba(24,33,38,0.55)",
    },
    topRightEm: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        letterSpacing: 1.3,
        color: "#C94F0E",
        fontWeight: "700",
        marginTop: 3,
    },
    subCopy: { flex: 1, minWidth: 0 },
    subTitle: {
        fontSize: 14.5,
        fontWeight: "700",
        letterSpacing: 0.5,
        color: D.ink,
    },
    subTitleTag: {
        fontSize: 9,
        color: D.orangeDeep,
        letterSpacing: 0.6,
        fontWeight: "700",
    },
    subSub: {
        fontSize: 9.5,
        letterSpacing: 0.5,
        color: D.ink2,
        marginTop: 2,
    },
    backKey: { marginRight: 11, height: 30, paddingHorizontal: 0 },
    backKeyText: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1,
        paddingHorizontal: 10,
    },
    topAction: { marginLeft: 8, height: 30, paddingHorizontal: 0 },
    topActionText: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1,
        paddingHorizontal: 10,
    },

    /* key */
    keyShadow: {
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.9,
        shadowRadius: 0,
        elevation: 3,
    },
    keyPressed: {
        opacity: 0.88,
        transform: [{ translateY: 1 }],
    },
    keyInner: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 12,
        minHeight: 30,
        flex: 1,
    },
    keyText: {
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.6,
    },

    /* tag */
    tag: {
        flexShrink: 0,
        marginLeft: 8,
        fontFamily: NARROW_FONT,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 4,
        overflow: "hidden",
        backgroundColor: "rgba(242,103,34,0.14)",
        color: D.orangeDeep,
    },
    tagNc: {
        backgroundColor: "rgba(20,28,34,0.1)",
        color: D.ink,
    },
    tagAi: {
        backgroundColor: "rgba(127,230,255,0.24)",
        color: "#0F5B72",
    },

    /* case */
    caseWrap: {
        borderRadius: 4,
        paddingVertical: 4,
        paddingRight: 4,
        overflow: "hidden",
        elevation: 3,
    },
    caseInner: {
        flex: 1,
        borderRadius: 2,
        overflow: "hidden",
        backgroundColor: "#111",
    },
    caseCover: { width: "100%", height: "100%" },
    caseGloss: {
        ...StyleSheet.absoluteFillObject,
    },
    caseSpine: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
    },

    /* section */
    hsect: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 4,
        marginTop: 8,
    },
    hsectTitle: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.6,
        color: D.ink,
    },
    hsectEn: {
        fontFamily: NARROW_FONT,
        fontSize: 8.5,
        letterSpacing: 1.2,
        color: D.ink3,
    },

    /* segmented */
    seg: {
        flexDirection: "row",
        marginHorizontal: 16,
        marginTop: 12,
        padding: 4,
        borderRadius: 10,
        backgroundColor: "rgba(18,26,31,0.16)",
    },
    segItem: {
        flex: 1,
        height: 38,
        borderRadius: 7,
        alignItems: "center",
        justifyContent: "center",
    },
    segActive: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 7,
        alignItems: "center",
        justifyContent: "center",
    },
    segText: {
        fontSize: 12.5,
        fontWeight: "600",
        color: "rgba(24,33,38,0.66)",
    },
    segTextOn: {
        fontSize: 12.5,
        fontWeight: "600",
        color: D.lcdText,
    },

    /* switch */
    switch: {
        width: 46,
        height: 27,
        borderRadius: 14,
        backgroundColor: "#9AA3A6",
        justifyContent: "center",
        marginLeft: 10,
    },
    switchOn: {
        backgroundColor: D.aquaDeep,
    },
    switchKnob: {
        position: "absolute",
        left: 3,
        width: 21,
        height: 21,
        borderRadius: 11,
        backgroundColor: "#FDFDFD",
        elevation: 2,
    },
    switchKnobOn: {
        left: 22,
    },

    /* light rows */
    lrow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: D.line,
        backgroundColor: "transparent",
    },
    rowPressedLight: {
        backgroundColor: "rgba(255,255,255,0.32)",
    },
    lidx: {
        width: 30,
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: D.ink3,
    },
    lcov: { marginRight: 12 },
    lmain: { flex: 1, minWidth: 0 },
    ltt: {
        fontSize: 14.5,
        fontWeight: "600",
        color: D.ink,
    },
    lttActive: { color: D.orangeDeep },
    lts: {
        fontSize: 10.5,
        color: D.ink2,
        marginTop: 2,
    },
    ldur: {
        marginLeft: 10,
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: D.ink3,
    },
    librow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: D.line,
    },
    libmain: { flex: 1, minWidth: 0 },
    libt: {
        fontSize: 14.5,
        fontWeight: "600",
        color: D.ink,
    },
    libs: {
        fontSize: 10.5,
        color: D.ink2,
        marginTop: 2,
    },
    chev: { marginLeft: 8, opacity: 0.8 },
    entry: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: D.line,
    },
    ico: {
        width: 36,
        height: 36,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
        elevation: 2,
    },
    entryMain: { flex: 1, minWidth: 0 },
    entryTitle: { fontSize: 14.5, fontWeight: "600", color: D.ink },
    entrySub: { fontSize: 10.5, color: D.ink2, marginTop: 2 },

    /* overlay */
    ovRoot: {
        flex: 1,
        backgroundColor: D.ov1,
    },
    ovHead: {
        height: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.09)",
    },
    ovBack: { height: 30, paddingHorizontal: 0 },
    ovBackText: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1.2,
        paddingHorizontal: 10,
    },
    ovTitle: {
        flex: 1,
        textAlign: "center",
        fontFamily: NARROW_FONT,
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 3,
        color: D.aqua,
        paddingHorizontal: 8,
    },
    ovRight: {
        width: 76,
        textAlign: "right",
        fontFamily: NARROW_FONT,
        fontSize: 9,
        letterSpacing: 0.5,
        color: "rgba(223,231,234,0.5)",
    },
    ovBody: {
        paddingHorizontal: 16,
        paddingTop: 12,
    },
    ovOpt: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 8,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.07)",
    },
    ovOptLabel: {
        fontSize: 14,
        color: D.ovText,
    },
    ovOptRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    ovOptValue: {
        fontFamily: NARROW_FONT,
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.8,
        color: D.aqua,
    },
    ovRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 6,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.07)",
    },
    ovIdx: {
        width: 30,
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: "rgba(223,231,234,0.4)",
    },
    ovTrackMain: { flex: 1, minWidth: 0 },
    ovTrackTitle: { fontSize: 14, color: D.ovText },
    ovTrackSub: {
        fontSize: 10.5,
        color: "rgba(223,231,234,0.45)",
        marginTop: 2,
    },
    ovDur: {
        marginLeft: 8,
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: "rgba(223,231,234,0.4)",
    },

    /* seek */
    seekTrack: {
        position: "relative",
        height: 7,
        borderRadius: 4,
        backgroundColor: "#12313D",
        justifyContent: "center",
    },
    seekFill: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        borderRadius: 4,
        backgroundColor: "#5FD4F0",
    },
    seekKnob: {
        position: "absolute",
        top: "50%",
        width: 12,
        height: 12,
        marginTop: -6,
        marginLeft: -6,
        borderRadius: 6,
        backgroundColor: "#E9FDFF",
    },
});