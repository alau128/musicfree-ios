import { Alert } from "react-native";
import { regenerateToday } from "./aiDailyService";

export function confirmRegenerateToday() {
    Alert.alert("重新生成日推", "会替换今天的 AI 日推歌单，确定重新生成吗？", [
        { text: "取消", style: "cancel" },
        {
            text: "重新生成",
            style: "destructive",
            onPress: () => {
                regenerateToday().catch(() => {});
            },
        },
    ]);
}
