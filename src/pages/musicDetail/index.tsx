import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import useOrientation from "@/hooks/useOrientation";
import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Background from "./components/background";
import Bottom from "./components/bottom";
import Content, { MusicDetailTab } from "./components/content";
import Lyric from "./components/content/lyric";
import NavBar from "./components/navBar";
import Config from "@/core/appConfig";
import Theme from "@/core/theme";
import CupertinoPlayer from "@/pages/themes/cupertino/player";
import OrbitPlayer from "@/pages/themes/orbit/player";
import PalacePlayer from "@/pages/themes/palace/player";
import PaperWebPlayer from "@/pages/themes/paper/webPlayer";
import PaperPlayer from "@/pages/themes/paper/player";
import DiscPlayer from "@/pages/themes/disc/player";
import { PodPlayerRoute } from "@/pages/themes/pod/device";
import FolioPlayer from "@/pages/themes/folio/player";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

export default function MusicDetail() {
    const theme = Theme.useTheme();
    if (theme.id === "cupertino-records") {
        return <CupertinoPlayer />;
    }
    if (theme.id === "after-hours-orbit") {
        return <OrbitPlayer />;
    }
    if (theme.id === "picture-palace") {
        return <PalacePlayer />;
    }
    if (theme.id === "paper-record-store") {
        return Platform.OS === "ios" ? (
            <PaperPlayer />
        ) : (
            <PaperWebPlayer />
        );
    }
    if (theme.id === "al-disc") {
        return <DiscPlayer />;
    }
    if (theme.id === "al-pod") {
        return <PodPlayerRoute />;
    }
    if (theme.id === "al-folio") {
        return <FolioPlayer />;
    }
    return <MonoMusicDetail />;
}

function MonoMusicDetail() {
    Theme.useThemeRevision();
    const orientation = useOrientation();
    const [tab, setTab] = useState<MusicDetailTab>(
        Config.getConfig("basic.musicDetailDefault") || "album",
    );

    useEffect(() => {
        const needAwake = Config.getConfig("basic.musicDetailAwake");
        if (needAwake) {
            activateKeepAwakeAsync();
        }
        return () => {
            if (needAwake) {
                deactivateKeepAwake();
            }
        };
    }, []);

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor={"transparent"} />
                <View style={style.bodyWrapper}>
                    <View style={globalStyle.flex1}>
                        <NavBar />
                        <Content tab={tab} onChangeTab={setTab} />
                        <Bottom
                            onLyricsPress={() =>
                                setTab(current =>
                                    current === "lyric" ? "album" : "lyric",
                                )
                            }
                        />
                    </View>
                    {orientation === "horizontal" ? (
                        <View style={globalStyle.flex1}>
                            <Lyric />
                        </View>
                    ) : null}
                </View>
            </SafeAreaView>
        </>
    );
}

const style = StyleSheet.create({
    bodyWrapper: {
        width: "100%",
        flex: 1,
        flexDirection: "row",
    },
});
