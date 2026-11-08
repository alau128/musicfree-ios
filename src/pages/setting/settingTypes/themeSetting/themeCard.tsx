import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import useColors from "@/hooks/useColors";
import ThemeText from "@/components/base/themeText";
import Image from "@/components/base/image";
import { ImgAsset } from "@/constants/assetsConst";
import { SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";

type ThemeScheme = "light" | "dark" | "custom";

interface IThemeCardProps {
    selected?: boolean;
    preview?: string;
    onPress?: () => void;
    title?: string;
    description?: string;
    scheme?: ThemeScheme;
}

const previewPalette = {
    light: {
        background: "#FAFAFA",
        card: "#F0F0F0",
        text: "#333333",
        primary: "#F17D34",
        onPrimary: "#FFFFFF",
    },
    dark: {
        background: "#070708",
        card: "#17171C",
        text: "#F5F5F7",
        primary: "#D7FF5F",
        onPrimary: "#0C0E05",
    },
};

function MiniPreview({ scheme }: { scheme: "light" | "dark" }) {
    const p = previewPalette[scheme];
    return (
        <View style={[styles.mock, { backgroundColor: p.background }]}>
            <View style={styles.mockTop}>
                <View style={[styles.mockAvatar, { backgroundColor: p.primary }]} />
                <View style={styles.mockHeadings}>
                    <View style={[styles.mockLine, { width: rpx(78), backgroundColor: p.text }]} />
                    <View style={[styles.mockLine, styles.mockLineSub, { width: rpx(52), backgroundColor: p.text }]} />
                </View>
                <View style={[styles.mockPill, { backgroundColor: p.card }]} />
            </View>
            <View style={[styles.mockHero, { backgroundColor: p.card }]}>
                <View style={[styles.mockArt, { backgroundColor: p.primary }]}>
                    <View style={[styles.mockPlay, { backgroundColor: p.onPrimary }]} />
                </View>
                <View style={styles.mockCopy}>
                    <View style={[styles.mockLine, { width: "76%", backgroundColor: p.text }]} />
                    <View style={[styles.mockLine, styles.mockLineSub, { width: "52%", backgroundColor: p.text }]} />
                    <View style={styles.mockWave}>
                        {[7, 14, 9, 17, 11, 6].map((h, index) => (
                            <View
                                key={index}
                                style={[
                                    styles.mockWaveBar,
                                    { height: rpx(h), backgroundColor: p.primary, opacity: 0.35 + index * 0.1 },
                                ]}
                            />
                        ))}
                    </View>
                </View>
            </View>
            <View style={styles.mockShelf}>
                <View style={[styles.mockTile, { backgroundColor: p.card }]}>
                    <View style={[styles.mockTileArt, { backgroundColor: p.primary }]} />
                    <View style={[styles.mockLine, styles.mockTileLine, { backgroundColor: p.text }]} />
                </View>
                <View style={[styles.mockTile, { backgroundColor: p.card }]}>
                    <View style={[styles.mockTileArt, { backgroundColor: p.primary, opacity: 0.55 }]} />
                    <View style={[styles.mockLine, styles.mockTileLine, { backgroundColor: p.text }]} />
                </View>
            </View>
            <View style={[styles.mockNav, { backgroundColor: p.card }]}>
                <View style={[styles.mockNavItem, { backgroundColor: p.primary }]} />
                <View style={[styles.mockNavItem, { backgroundColor: p.text, opacity: 0.22 }]} />
                <View style={[styles.mockNavItem, { backgroundColor: p.text, opacity: 0.22 }]} />
            </View>
        </View>
    );
}

export default function ThemeCard(props: IThemeCardProps) {
    const { selected, preview, onPress, title, description, scheme = "custom" } = props;
    const colors = useColors();

    const checkColor = colors.onPrimary ?? "#111111";

    return (
        <View style={styles.root}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: !!selected }}
                onPress={onPress}
                style={({ pressed }) => [pressed ? styles.pressed : null]}>
                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: colors.surface,
                            borderColor: selected ? colors.primary : colors.divider,
                        },
                    ]}>
                    <View style={styles.preview}>
                        {scheme === "custom" ? (
                            <View style={styles.customPreview}>
                                <Image
                                    style={styles.customImage}
                                    uri={preview}
                                    emptySrc={ImgAsset.add}
                                />
                                <View style={styles.customScrim} />
                                <View style={styles.customBadge}>
                                    <ThemeText
                                        color="#FFFFFF"
                                        fontSize="description"
                                        fontWeight="bold"
                                        style={styles.customBadgeText}>
                                        CUSTOM
                                    </ThemeText>
                                </View>
                            </View>
                        ) : (
                            <MiniPreview scheme={scheme} />
                        )}
                    </View>
                    <View style={styles.footer}>
                        <View style={styles.copy}>
                            <ThemeText
                                numberOfLines={1}
                                fontSize="subTitle"
                                fontWeight="bold"
                                fontColor={selected ? "primary" : "text"}>
                                {title}
                            </ThemeText>
                            {description ? (
                                <ThemeText
                                    numberOfLines={1}
                                    fontSize="description"
                                    fontColor="textSecondary"
                                    style={styles.description}>
                                    {description}
                                </ThemeText>
                            ) : null}
                        </View>
                        {selected ? (
                            <View style={[styles.check, { backgroundColor: colors.primary }]}>
                                <ThemeText color={checkColor} style={styles.checkText} fontWeight="bold">
                                    ✓
                                </ThemeText>
                            </View>
                        ) : null}
                    </View>
                </View>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        width: rpx(326),
        marginBottom: rpx(26),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    card: {
        width: "100%",
        padding: rpx(9),
        borderWidth: 2,
        borderRadius: rpx(22),
    },
    preview: {
        width: "100%",
        height: rpx(176),
        borderRadius: rpx(15),
        overflow: "hidden",
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(4),
        paddingTop: rpx(12),
        paddingBottom: rpx(4),
    },
    copy: {
        flex: 1,
        minWidth: 0,
    },
    description: {
        marginTop: rpx(3),
    },
    check: {
        width: rpx(32),
        height: rpx(32),
        borderRadius: rpx(16),
        alignItems: "center",
        justifyContent: "center",
        marginLeft: rpx(8),
    },
    checkText: {
        fontSize: rpx(19),
        lineHeight: rpx(22),
    },
    customPreview: {
        flex: 1,
        backgroundColor: "#111111",
    },
    customImage: {
        width: "100%",
        height: "100%",
    },
    customScrim: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.28)",
    },
    customBadge: {
        position: "absolute",
        left: rpx(10),
        top: rpx(10),
        paddingHorizontal: rpx(8),
        paddingVertical: rpx(4),
        borderRadius: rpx(6),
        backgroundColor: "rgba(0,0,0,0.55)",
    },
    customBadgeText: {
        letterSpacing: rpx(1),
    },
    mock: {
        flex: 1,
        padding: rpx(10),
    },
    mockTop: {
        flexDirection: "row",
        alignItems: "center",
    },
    mockAvatar: {
        width: rpx(24),
        height: rpx(24),
        borderRadius: rpx(12),
    },
    mockHeadings: {
        flex: 1,
        marginLeft: rpx(8),
        gap: rpx(5),
    },
    mockLine: {
        height: rpx(5),
        borderRadius: rpx(3),
    },
    mockLineSub: {
        height: rpx(3),
        opacity: 0.34,
    },
    mockPill: {
        width: rpx(28),
        height: rpx(12),
        borderRadius: rpx(6),
    },
    mockHero: {
        flexDirection: "row",
        alignItems: "center",
        height: rpx(76),
        marginTop: rpx(9),
        padding: rpx(8),
        borderRadius: rpx(14),
    },
    mockArt: {
        width: rpx(58),
        height: rpx(58),
        borderRadius: rpx(11),
        alignItems: "center",
        justifyContent: "center",
    },
    mockPlay: {
        width: rpx(18),
        height: rpx(18),
        borderRadius: rpx(9),
        opacity: 0.9,
    },
    mockCopy: {
        flex: 1,
        marginLeft: rpx(9),
    },
    mockWave: {
        flexDirection: "row",
        alignItems: "flex-end",
        gap: rpx(3),
        height: rpx(18),
        marginTop: rpx(6),
    },
    mockWaveBar: {
        width: rpx(3),
        borderRadius: rpx(2),
    },
    mockShelf: {
        flexDirection: "row",
        gap: rpx(7),
        marginTop: rpx(8),
    },
    mockTile: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        height: rpx(28),
        padding: rpx(5),
        borderRadius: rpx(8),
    },
    mockTileArt: {
        width: rpx(18),
        height: rpx(18),
        borderRadius: rpx(5),
    },
    mockTileLine: {
        flex: 1,
        height: rpx(4),
        marginLeft: rpx(5),
        opacity: 0.38,
    },
    mockNav: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        height: rpx(18),
        marginTop: rpx(8),
        borderRadius: rpx(7),
    },
    mockNavItem: {
        width: rpx(5),
        height: rpx(5),
        borderRadius: rpx(3),
    },
});