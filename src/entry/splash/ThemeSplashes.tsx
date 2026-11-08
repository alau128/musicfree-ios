import React, { ReactNode, useEffect, useRef } from "react";
import {
    Animated,
    Easing,
    Image,
    Platform,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import Svg, {
    Circle,
    Defs,
    RadialGradient,
    Rect,
    Stop,
} from "react-native-svg";
import LinearGradient from "react-native-linear-gradient";
import { ImgAsset } from "@/constants/assetsConst";

const MONO_FONT = Platform.select({ ios: "Menlo", android: "monospace" });
const SERIF_FONT = Platform.select({ ios: "Georgia", android: "serif" });

function Rise({
    children,
    delay = 0,
    distance = 16,
    duration = 650,
    style,
}: {
    children: ReactNode;
    delay?: number;
    distance?: number;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [delay, duration, v]);
    return (
        <Animated.View
            style={[
                style,
                {
                    opacity: v,
                    transform: [
                        {
                            translateY: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: [distance, 0],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function Fade({
    children,
    delay = 0,
    duration = 600,
    style,
}: {
    children: ReactNode;
    delay?: number;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration,
            delay,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        }).start();
    }, [delay, duration, v]);
    return <Animated.View style={[style, { opacity: v }]}>{children}</Animated.View>;
}

function Pop({
    children,
    delay = 0,
    style,
}: {
    children: ReactNode;
    delay?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration: 800,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [delay, v]);
    return (
        <Animated.View
            style={[
                style,
                {
                    opacity: v,
                    transform: [
                        {
                            scale: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.74, 1],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function Spin({
    children,
    duration = 12000,
    style,
}: {
    children: ReactNode;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.timing(v, {
                toValue: 1,
                duration,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        );
        loop.start();
        return () => loop.stop();
    }, [duration, v]);
    return (
        <Animated.View
            pointerEvents="none"
            style={[
                style,
                {
                    transform: [
                        {
                            rotate: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: ["0deg", "360deg"],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function SplashProgress({
    accent,
    label,
    labelColor,
    trackColor,
    style,
}: {
    accent: string;
    label: string;
    labelColor: string;
    trackColor: string;
    style?: StyleProp<ViewStyle>;
}) {
    const width = 132;
    const x = useRef(new Animated.Value(-width)).current;
    const labelOpacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.parallel([
            Animated.timing(x, {
                toValue: 0,
                duration: 1600,
                delay: 480,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(labelOpacity, {
                toValue: 1,
                duration: 400,
                delay: 1700,
                useNativeDriver: true,
            }),
        ]).start();
    }, [labelOpacity, x]);
    return (
        <View style={[styles.progress, style]} pointerEvents="none">
            <View
                style={[
                    styles.progressTrack,
                    { width, backgroundColor: trackColor },
                ]}
            />
            <View style={[styles.progressClip, { width }]}>
                <Animated.View
                    style={[
                        styles.progressFill,
                        {
                            width,
                            backgroundColor: accent,
                            transform: [{ translateX: x }],
                        },
                    ]}
                />
            </View>
            <Animated.Text
                style={[
                    styles.progressLabel,
                    { color: labelColor, opacity: labelOpacity },
                ]}>
                {label}
            </Animated.Text>
        </View>
    );
}

/* ---------------- Cupertino Records ---------------- */

const SHELF = [
    { src: ImgAsset.splashCover8, left: 18, bottom: 0, rotate: "-12deg", opacity: 0.58 },
    { src: ImgAsset.splashCover6, left: 96, bottom: 3, rotate: "-5deg", opacity: 0.8 },
    { src: ImgAsset.splashCover3, left: 176, bottom: 2, rotate: "5deg", opacity: 0.9 },
    { src: ImgAsset.splashCover4, left: 254, bottom: 0, rotate: "12deg", opacity: 0.58 },
];

export function CupertinoSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#F9F5ED", "#F3EFE8", "#EFE7DA"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="cupertinoWash" cx="50%" cy="28%" r="64%">
                        <Stop offset="0" stopColor="#FF9500" stopOpacity="0.13" />
                        <Stop offset="1" stopColor="#FF9500" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#cupertinoWash)" />
            </Svg>

            <View style={styles.cupertinoTop}>
                <View style={styles.cupertinoReady}>
                    <View style={styles.cupertinoDot} />
                    <Text style={styles.cupertinoTopText}>LOCAL AI · READY</Text>
                </View>
                <Text style={styles.cupertinoTopText}>6:00</Text>
            </View>

            <View style={styles.cupertinoBody}>
                <Pop delay={60}>
                    <LinearGradient
                        colors={["#FFB182", "#F26D35", "#C7471E"]}
                        style={styles.cupertinoTile}>
                        <Text style={styles.cupertinoTileText}>AL</Text>
                        <View style={styles.cupertinoTileDot} />
                    </LinearGradient>
                </Pop>
                <Rise delay={300} style={styles.cupertinoKickerWrap}>
                    <Text style={styles.cupertinoKicker}>CUPERTINO RECORDS</Text>
                </Rise>
                <Rise delay={340}>
                    <Text style={styles.cupertinoTitle}>
                        Listen{"\n"}
                        <Text style={styles.cupertinoTitleEm}>Now.</Text>
                    </Text>
                </Rise>
                <Rise delay={500}>
                    <Text style={styles.cupertinoCaption}>本机音乐 · 0 流量</Text>
                </Rise>
            </View>

            <View style={styles.cupertinoShelf}>
                {SHELF.map((item, index) => (
                    <Fade
                        key={item.src}
                        delay={560 + index * 70}
                        style={[
                            styles.cupertinoShelfItem,
                            {
                                left: item.left,
                                bottom: item.bottom,
                                opacity: item.opacity,
                                transform: [{ rotate: item.rotate }],
                            },
                        ]}>
                        <Image source={item.src} style={styles.cupertinoCover} />
                    </Fade>
                ))}
            </View>

            <SplashProgress
                style={styles.progressBottom}
                accent="#F26D35"
                label="2.4S · LOCAL LIBRARY"
                labelColor="#9A8B80"
                trackColor="rgba(28,28,30,0.08)"
            />
        </View>
    );
}

/* ---------------- After Hours Orbit ---------------- */

export function OrbitSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#0D0D17", "#08080C", "#050508"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="orbitWash" cx="50%" cy="4%" r="62%">
                        <Stop offset="0" stopColor="#FF453A" stopOpacity="0.14" />
                        <Stop offset="1" stopColor="#FF453A" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="orbitViolet" cx="88%" cy="38%" r="52%">
                        <Stop offset="0" stopColor="#BF5AF2" stopOpacity="0.12" />
                        <Stop offset="1" stopColor="#BF5AF2" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#orbitWash)" />
                <Rect width="100%" height="100%" fill="url(#orbitViolet)" />
            </Svg>
            <Image source={ImgAsset.splashStars} style={styles.stars} />

            <View style={styles.orbitTop}>
                <Text style={styles.orbitTopText}>AFTER HOURS · 02</Text>
                <Text style={styles.orbitTopText}>LOCAL</Text>
            </View>

            <View style={styles.orbitBody}>
                <View style={styles.orbitStage}>
                    <Svg
                        width={340}
                        height={340}
                        style={StyleSheet.absoluteFill}>
                        <Circle
                            cx={170}
                            cy={170}
                            r={104}
                            fill="none"
                            stroke="rgba(255,90,95,0.25)"
                            strokeWidth={1}
                        />
                        <Circle
                            cx={170}
                            cy={170}
                            r={146}
                            fill="none"
                            stroke="rgba(191,90,242,0.16)"
                            strokeWidth={1}
                            strokeDasharray="2 7"
                        />
                        <Circle
                            cx={170}
                            cy={170}
                            r={182}
                            fill="none"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth={1}
                        />
                    </Svg>
                    <Spin duration={26000} style={styles.orbitSpin}>
                        <View style={[styles.orbitDot, { left: 167, top: 14 }]} />
                        <View
                            style={[
                                styles.orbitDot,
                                styles.orbitDotSmall,
                                { right: 42, top: 210, backgroundColor: "#BF5AF2" },
                            ]}
                        />
                        <View
                            style={[
                                styles.orbitDot,
                                styles.orbitDotTiny,
                                { left: 78, bottom: 70 },
                            ]}
                        />
                    </Spin>
                    <Pop delay={100} style={styles.orbitCoreWrap}>
                        <Image source={ImgAsset.splashCover8} style={styles.orbitCore} />
                    </Pop>
                </View>

                <Rise delay={620} style={styles.centerText}>
                    <Text style={styles.orbitKicker}>NIGHT DRIVE · SPATIAL</Text>
                    <Text style={styles.orbitTitle}>Orbit</Text>
                    <Text style={styles.orbitCaption}>LOCAL MODEL · 0 TRAFFIC</Text>
                </Rise>
            </View>

            <SplashProgress
                style={styles.progressBottom}
                accent="#FF5A5F"
                label="2.4S · SIGNAL LOCK"
                labelColor="#6F6F79"
                trackColor="rgba(255,255,255,0.08)"
            />
        </View>
    );
}

/* ---------------- AL Cinema ---------------- */

export function PalaceSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#0A0B0E", "#050608", "#030405"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="dolbySplashGlow" cx="50%" cy="8%" r="60%">
                        <Stop offset="0" stopColor="#E8B464" stopOpacity="0.20" />
                        <Stop offset="1" stopColor="#E8B464" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#dolbySplashGlow)" />
            </Svg>

            <Fade delay={120}>
                <View style={styles.dolbyLed} />
            </Fade>

            <View style={styles.palaceTop}>
                <Text style={styles.palaceTopText}>AL CINEMA</Text>
                <Text style={styles.palaceTopText}>MODERN · LED</Text>
            </View>

            <View style={styles.palaceWord}>
                <Rise delay={340}>
                    <Text style={styles.palaceKicker}>
                        WELCOME TO AL CINEMA
                    </Text>
                </Rise>
                <Rise delay={380}>
                    <Text style={styles.palaceTitle}>
                        现代
                        <Text style={styles.palaceTitleEm}>影院</Text>
                    </Text>
                </Rise>
                <Rise delay={520}>
                    <Text style={styles.palaceCaption}>
                        正在热映 · 4K 激光 · 全景声
                    </Text>
                </Rise>
            </View>

            <Fade delay={700} style={styles.palaceTicketWrap}>
                <View style={styles.palaceTicket}>
                    <Text style={styles.palaceTicketSmall}>全景声</Text>
                    <Text style={styles.palaceTicketBig}>
                        本机放映 · 0 流量 · 已授权
                    </Text>
                </View>
            </Fade>

            <SplashProgress
                style={styles.progressBottom}
                accent="#E8B464"
                label="2.4S · CINEMA READY"
                labelColor="#776F61"
                trackColor="rgba(232,180,100,0.14)"
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        overflow: "hidden",
    },
    stars: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.55,
    },
    progress: {
        position: "absolute",
        bottom: 54,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    progressBottom: {
        bottom: 54,
    },
    progressTrack: {
        height: 2,
        borderRadius: 2,
    },
    progressClip: {
        position: "absolute",
        top: 0,
        height: 2,
        overflow: "hidden",
    },
    progressFill: {
        height: 2,
        borderRadius: 2,
    },
    progressLabel: {
        marginTop: 8,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
    },
    centerText: {
        alignItems: "center",
    },

    /* Cupertino */
    cupertinoTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        zIndex: 4,
    },
    cupertinoReady: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    cupertinoDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: "#FF7A45",
        shadowColor: "#FF7A45",
        shadowOpacity: 0.6,
        shadowRadius: 5,
    },
    cupertinoTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
        color: "#96969C",
    },
    cupertinoBody: {
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 26,
        paddingBottom: 120,
        alignItems: "flex-start",
        zIndex: 3,
    },
    cupertinoTile: {
        width: 96,
        height: 96,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#C7471E",
        shadowOpacity: 0.26,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 8,
    },
    cupertinoTileText: {
        color: "#FFFFFF",
        fontSize: 34,
        fontWeight: "800",
        letterSpacing: -2.4,
    },
    cupertinoTileDot: {
        position: "absolute",
        right: 15,
        bottom: 14,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#E9FFE0",
        borderWidth: 2,
        borderColor: "#E26A32",
    },
    cupertinoKickerWrap: {
        marginTop: 32,
    },
    cupertinoKicker: {
        fontFamily: MONO_FONT,
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 2,
        color: "#A65700",
    },
    cupertinoTitle: {
        marginTop: 8,
        fontFamily: SERIF_FONT,
        fontSize: 52,
        lineHeight: 46,
        fontWeight: "700",
        letterSpacing: -3,
        color: "#17110C",
    },
    cupertinoTitleEm: {
        color: "#F26D35",
    },
    cupertinoCaption: {
        marginTop: 14,
        fontSize: 9,
        letterSpacing: 0.5,
        color: "#8A8A8F",
    },
    cupertinoShelf: {
        height: 98,
        marginHorizontal: 8,
        marginBottom: 104,
        zIndex: 3,
    },
    cupertinoShelfItem: {
        position: "absolute",
    },
    cupertinoCover: {
        width: 74,
        height: 74,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },

    /* Orbit */
    orbitTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    orbitTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.4,
        color: "#FF8A84",
    },
    orbitBody: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 56,
        paddingBottom: 96,
        zIndex: 3,
    },
    orbitStage: {
        width: 340,
        height: 340,
        alignItems: "center",
        justifyContent: "center",
    },
    orbitSpin: {
        position: "absolute",
        width: 340,
        height: 340,
    },
    orbitDot: {
        position: "absolute",
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: "#FF8A84",
        shadowColor: "#FF5A5F",
        shadowOpacity: 0.8,
        shadowRadius: 8,
    },
    orbitDotSmall: {
        width: 5,
        height: 5,
    },
    orbitDotTiny: {
        width: 4,
        height: 4,
    },
    orbitCoreWrap: {
        alignItems: "center",
        justifyContent: "center",
    },
    orbitCore: {
        width: 146,
        height: 146,
        borderRadius: 73,
        borderWidth: 3,
        borderColor: "rgba(255,255,255,0.14)",
    },
    orbitKicker: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.8,
        color: "#FF8A84",
        textAlign: "center",
    },
    orbitTitle: {
        marginTop: 7,
        fontSize: 54,
        lineHeight: 58,
        fontWeight: "700",
        letterSpacing: -3,
        color: "#F5F5F7",
        textAlign: "center",
    },
    orbitCaption: {
        marginTop: 9,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
        color: "#7B7B85",
        textAlign: "center",
    },

    /* Palace */
    palaceBeam: {
        position: "absolute",
        top: 64,
        bottom: 0,
        left: 52,
        width: 150,
        opacity: 0.8,
        transform: [{ skewX: "-10deg" }],
    },
    palaceBulbs: {
        position: "absolute",
        top: 78,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    bulb: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: "#FFE9B0",
        shadowColor: "#FFB450",
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
    },
    bulbOffset: {
        marginTop: 8,
    },
    palaceReel: {
        position: "absolute",
        right: -36,
        bottom: 170,
        width: 170,
        height: 170,
        zIndex: 2,
    },
    reelRing: {
        flex: 1,
        borderRadius: 85,
        borderWidth: 2,
        borderColor: "rgba(199,154,70,0.32)",
        alignItems: "center",
        justifyContent: "center",
    },
    reelSpoke: {
        position: "absolute",
        width: 1,
        height: 118,
        backgroundColor: "rgba(199,154,70,0.2)",
    },
    reelSpokeAlt: {
        transform: [{ rotate: "60deg" }],
    },
    reelHub: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#2A1013",
        borderWidth: 1,
        borderColor: "#C7A45A",
    },
    dolbyLed: {
        position: "absolute",
        left: 48,
        right: 48,
        top: 150,
        height: 1,
        backgroundColor: "rgba(232,180,100,0.6)",
        shadowColor: "#E8B464",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 8,
        zIndex: 4,
    },
    palaceTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    palaceTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.4,
        color: "#776F61",
    },
    palaceWord: {
        position: "absolute",
        left: 24,
        right: 24,
        top: 240,
        zIndex: 4,
    },
    palaceKicker: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 2,
        color: "#E8B464",
    },
    palaceTitle: {
        marginTop: 14,
        fontFamily: "sans-serif",
        fontSize: 52,
        lineHeight: 56,
        fontWeight: "700",
        letterSpacing: -1.6,
        color: "#F2EEE5",
    },
    palaceTitleEm: {
        color: "#E8B464",
    },
    palaceCaption: {
        marginTop: 16,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.3,
        color: "#A2998A",
    },
    palaceTicketWrap: {
        position: "absolute",
        left: 24,
        right: 24,
        bottom: 112,
        zIndex: 4,
    },
    palaceTicket: {
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.28)",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    palaceTicketSmall: {
        fontFamily: MONO_FONT,
        fontSize: 5.5,
        letterSpacing: 1.6,
        fontWeight: "700",
        color: "#E8B464",
    },
    palaceTicketBig: {
        marginTop: 4,
        fontFamily: "sans-serif",
        fontSize: 8,
        color: "#A2998A",
    },

});
