import React, { useEffect, useRef } from "react";
import {
    Animated,
    BackHandler,
    Easing,
    StyleSheet,
} from "react-native";
import PaperWebPlayer from "./webPlayer";
import {
    closePaperPlayer,
    usePaperPlayerOpen,
} from "./playerStore";
import { ELEVATION, Z_INDEX } from "@/constants/layers";

export default function PaperPlayerHost() {
    const open = usePaperPlayerOpen();
    const progress = useRef(new Animated.Value(open ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(progress, {
            toValue: open ? 1 : 0,
            duration: open ? 300 : 220,
            easing: open
                ? Easing.bezier(0.22, 0.8, 0.24, 1)
                : Easing.in(Easing.quad),
            useNativeDriver: true,
        }).start();
    }, [open, progress]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const subscription = BackHandler.addEventListener(
            "hardwareBackPress",
            () => {
                closePaperPlayer();
                return true;
            },
        );
        return () => subscription.remove();
    }, [open]);

    useEffect(() => {
        return () => {
            closePaperPlayer();
        };
    }, []);

    const translateY = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [38, 0],
    });

    return (
        <Animated.View
            pointerEvents={open ? "auto" : "none"}
            style={[
                styles.host,
                { opacity: progress, transform: [{ translateY }] },
            ]}>
            <PaperWebPlayer
                hidden={!open}
                immersive={open}
                onClose={closePaperPlayer}
            />
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    host: {
        ...StyleSheet.absoluteFillObject,
        zIndex: Z_INDEX.paperPlayerHost,
        elevation: ELEVATION.paperPlayerHost,
        backgroundColor: "#0E0B08",
    },
});