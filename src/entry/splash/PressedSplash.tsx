import React, { useEffect, useRef } from "react";
import {
    Animated,
    Easing,
    Image,
    Platform,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import Svg, {
    Defs,
    G,
    LinearGradient as SvgLinearGradient,
    Path,
    RadialGradient,
    Rect,
    Stop,
} from "react-native-svg";
import LinearGradient from "react-native-linear-gradient";
import { ImgAsset } from "@/constants/assetsConst";

const MONO_PATH_A = "M18 94 L40 28 L62 94 M27 70 L53 70";
const MONO_PATH_L = "M78 28 V94 H104";

const ROW = {
    bg: "#08080A",
    word: "#F2EEE6",
    caption: "#9A968C",
    bottom: "rgba(242,238,230,0.38)",
    corner: "rgba(242,238,230,0.22)",
    track: "rgba(242,238,230,0.14)",
    line: "rgba(242,238,230,0.72)",
    accent: "#D7FF5F",
};

function EmbossMark() {
    return (
        <Svg width={132} height={132} viewBox="0 0 120 120">
            <Defs>
                <SvgLinearGradient
                    id="silver"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="120"
                    gradientUnits="userSpaceOnUse">
                    <Stop offset="0" stopColor="#FFFFFF" />
                    <Stop offset="0.16" stopColor="#DADCE2" />
                    <Stop offset="0.34" stopColor="#9FA3AD" />
                    <Stop offset="0.48" stopColor="#E7E9EE" />
                    <Stop offset="0.66" stopColor="#B6B9C2" />
                    <Stop offset="0.84" stopColor="#7C8089" />
                    <Stop offset="1" stopColor="#C9CCD3" />
                </SvgLinearGradient>
            </Defs>
            <G transform="translate(0, 2.2)">
                <Path
                    d={MONO_PATH_A}
                    fill="none"
                    stroke="#000"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <Path
                    d={MONO_PATH_L}
                    fill="none"
                    stroke="#000"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </G>
            <G transform="translate(0, -1.2)">
                <Path
                    d={MONO_PATH_A}
                    fill="none"
                    stroke="rgba(255,255,255,0.36)"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <Path
                    d={MONO_PATH_L}
                    fill="none"
                    stroke="rgba(255,255,255,0.36)"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </G>
            <G>
                <Path
                    d={MONO_PATH_A}
                    fill="none"
                    stroke="url(#silver)"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <Path
                    d={MONO_PATH_L}
                    fill="none"
                    stroke="url(#silver)"
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </G>
        </Svg>
    );
}

export default function PressedSplash() {
    const { width } = useWindowDimensions();

    const markOpacity = useRef(new Animated.Value(0)).current;
    const markScale = useRef(new Animated.Value(1.02)).current;
    const wordOpacity = useRef(new Animated.Value(0)).current;
    const wordY = useRef(new Animated.Value(12)).current;
    const captionOpacity = useRef(new Animated.Value(0)).current;
    const lineX = useRef(new Animated.Value(-104)).current;
    const dotOpacity = useRef(new Animated.Value(0)).current;
    const bottomOpacity = useRef(new Animated.Value(0)).current;
    const sweepX = useRef(new Animated.Value(-380)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(markOpacity, {
                toValue: 1,
                duration: 520,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(markScale, {
                toValue: 1,
                duration: 700,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(wordOpacity, {
                toValue: 1,
                duration: 520,
                delay: 260,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(wordY, {
                toValue: 0,
                duration: 520,
                delay: 260,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(captionOpacity, {
                toValue: 1,
                duration: 480,
                delay: 460,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
            }),
            Animated.timing(lineX, {
                toValue: 0,
                duration: 900,
                delay: 350,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(dotOpacity, {
                toValue: 1,
                duration: 280,
                delay: 1150,
                useNativeDriver: true,
            }),
            Animated.timing(bottomOpacity, {
                toValue: 1,
                duration: 480,
                delay: 700,
                useNativeDriver: true,
            }),
            Animated.timing(sweepX, {
                toValue: width + 380,
                duration: 1600,
                delay: 200,
                easing: Easing.inOut(Easing.quad),
                useNativeDriver: true,
            }),
        ]).start();
    }, [
        bottomOpacity,
        captionOpacity,
        dotOpacity,
        lineX,
        markOpacity,
        markScale,
        sweepX,
        width,
        wordOpacity,
        wordY,
    ]);

    return (
        <View style={styles.root} accessibilityLabel="ALmusic 正在启动">
            <Svg
                style={StyleSheet.absoluteFill}
                width="100%"
                height="100%"
                pointerEvents="none">
                <Defs>
                    <RadialGradient id="glow" cx="50%" cy="41%" r="62%">
                        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.045" />
                        <Stop offset="0.58" stopColor="#FFFFFF" stopOpacity="0.012" />
                        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#glow)" />
            </Svg>

            <Animated.View
                pointerEvents="none"
                style={[styles.sweep, { transform: [{ translateX: sweepX }, { rotate: "12deg" }] }]}>
                <LinearGradient
                    colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.09)", "rgba(255,255,255,0)"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                />
            </Animated.View>

            <Image
                source={ImgAsset.splashNoise}
                resizeMode="repeat"
                style={styles.grain}
            />

            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />

            <View style={styles.lockup} pointerEvents="none">
                <Animated.View
                    style={{
                        opacity: markOpacity,
                        transform: [{ scale: markScale }],
                    }}>
                    <EmbossMark />
                </Animated.View>
                <Animated.View
                    style={{
                        opacity: wordOpacity,
                        transform: [{ translateY: wordY }],
                    }}>
                    <Text style={styles.word}>ALmusic</Text>
                </Animated.View>
                <Animated.Text style={[styles.caption, { opacity: captionOpacity }]}>
                    本地 AI · 只属于你
                </Animated.Text>
            </View>

            <View style={styles.progress} pointerEvents="none">
                <View style={styles.track} />
                <View style={styles.trackClip}>
                    <Animated.View
                        style={[styles.fill, { transform: [{ translateX: lineX }] }]}
                    />
                </View>
                <Animated.View style={[styles.dot, { opacity: dotOpacity }]} />
            </View>

            <Animated.Text style={[styles.bottom, { opacity: bottomOpacity }]}>
                ALMUSIC · EST. 2026
            </Animated.Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: ROW.bg,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    sweep: {
        position: "absolute",
        top: -160,
        bottom: -160,
        left: 0,
        width: 280,
    },
    grain: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.09,
    },
    corner: {
        position: "absolute",
        width: 12,
        height: 12,
        opacity: 0.55,
        borderColor: ROW.corner,
    },
    tl: { top: 56, left: 28, borderLeftWidth: 1, borderTopWidth: 1 },
    tr: { top: 56, right: 28, borderRightWidth: 1, borderTopWidth: 1 },
    bl: { bottom: 28, left: 28, borderLeftWidth: 1, borderBottomWidth: 1 },
    br: { bottom: 28, right: 28, borderRightWidth: 1, borderBottomWidth: 1 },
    lockup: {
        alignItems: "center",
        marginBottom: 64,
    },
    word: {
        marginTop: 24,
        color: ROW.word,
        fontFamily: Platform.select({ ios: "Georgia", android: "serif" }),
        fontSize: 31,
        lineHeight: 34,
        letterSpacing: -0.15,
    },
    caption: {
        marginTop: 11,
        color: ROW.caption,
        fontSize: 9.5,
        letterSpacing: 3.1,
        textAlign: "center",
    },
    progress: {
        position: "absolute",
        top: "64%",
        width: 104,
        height: 1,
    },
    track: {
        position: "absolute",
        left: 0,
        right: 0,
        height: 1,
        backgroundColor: ROW.track,
    },
    trackClip: {
        position: "absolute",
        left: 0,
        right: 0,
        height: 1,
        overflow: "hidden",
    },
    fill: {
        width: 104,
        height: 1,
        backgroundColor: ROW.line,
    },
    dot: {
        position: "absolute",
        right: -1,
        top: -1,
        width: 3,
        height: 3,
        borderRadius: 2,
        backgroundColor: ROW.accent,
        shadowColor: ROW.accent,
        shadowOpacity: 0.7,
        shadowRadius: 6,
        elevation: 3,
    },
    bottom: {
        position: "absolute",
        bottom: 46,
        color: ROW.bottom,
        fontSize: 8,
        letterSpacing: 2.4,
    },
});