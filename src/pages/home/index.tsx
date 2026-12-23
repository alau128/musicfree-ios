import React from "react";
import { StyleSheet } from "react-native";

import MusicBar from "@/components/musicBar";
import { createDrawerNavigator } from "@react-navigation/drawer";
import HomeDrawer from "./components/drawer";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import globalStyle from "@/constants/globalStyle";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import SceneHome from "./components/sceneHome";
import { SCENE_COLORS } from "./components/sceneHome/palette";
import Theme from "@/core/theme";
import CupertinoHome from "@/pages/themes/cupertino/home";
import OrbitHome from "@/pages/themes/orbit/home";
import PalaceHome from "@/pages/themes/palace/home";
import PaperHome from "@/pages/themes/paper/home";
import DiscHome from "@/pages/themes/disc/home";
import PodHome from "@/pages/themes/pod/device";
import FolioHome from "@/pages/themes/folio/home";

function Home() {
    Theme.useThemeRevision();
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();

    return (
        <SafeAreaView edges={["top"]} style={styles.appWrapper}>
            <StatusBar backgroundColor="transparent" barStyle="light-content" />
            <HorizontalSafeAreaView style={globalStyle.flex1}>
                <SceneHome />
            </HorizontalSafeAreaView>
            <MusicBar scene />
        </SafeAreaView>
    );
}

const renderDrawerContent = (props: any) => <HomeDrawer {...props} />;

const LeftDrawer = createDrawerNavigator();
export default function App() {
    const theme = Theme.useThemeRevision();
    if (theme.id === "cupertino-records") {
        return <CupertinoHome />;
    }
    if (theme.id === "after-hours-orbit") {
        return <OrbitHome />;
    }
    if (theme.id === "picture-palace") {
        return <PalaceHome />;
    }
    if (theme.id === "paper-record-store") {
        return <PaperHome />;
    }
    if (theme.id === "al-disc") {
        return <DiscHome />;
    }
    if (theme.id === "al-pod") {
        return <PodHome />;
    }
    if (theme.id === "al-folio") {
        return <FolioHome />;
    }
    return (
        <LeftDrawer.Navigator
            screenOptions={{
                headerShown: false,
                drawerStyle: {
                    width: "84%",
                    backgroundColor: SCENE_COLORS.bg,
                },
                overlayColor: SCENE_COLORS.scrim,
            }}
            initialRouteName="HOME-MAIN"
            drawerContent={renderDrawerContent}>
            <LeftDrawer.Screen name="HOME-MAIN" component={Home} />
        </LeftDrawer.Navigator>
    );
}

const styles = StyleSheet.create({
    appWrapper: {
        flexDirection: "column",
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
    },
});
