import bootstrapAtom from "@/entry/bootstrap/bootstrap.atom";
import { autoGenerateIfNeeded, hydrate } from "@/pages/aiDaily/aiDailyService";
import {
    ensureModelSynced,
    isModelInstalled,
} from "@/core/model/modelManager";
import Toast from "@/utils/toast";
import { getDefaultStore } from "jotai";
import { useEffect } from "react";
import { AppState } from "react-native";

let modelHintShown = false;

/** 首页挂载: bootstrap Done 后自动生成今日日推; 回到前台补检跨天 */
export default function useAiDailyAutoTrigger() {
    useEffect(() => {
        const store = getDefaultStore();
        let disposed = false;

        const check = async () => {
            if (disposed) {
                return;
            }
            if (store.get(bootstrapAtom).state !== "Done") {
                return;
            }
            await ensureModelSynced().catch(() => {});
            if (disposed) {
                return;
            }
            hydrate();
            if (!isModelInstalled()) {
                if (!modelHintShown) {
                    modelHintShown = true;
                    Toast.warn("未安装离线模型，AI 日推已暂停");
                }
                return;
            }
            if (disposed) {
                return;
            }
            await autoGenerateIfNeeded();
        };

        check();

        const unsubscribe = store.sub(bootstrapAtom, () => {
            check();
        });
        const appStateSub = AppState.addEventListener("change", state => {
            if (state === "active") {
                check();
            }
        });

        return () => {
            disposed = true;
            unsubscribe();
            appStateSub.remove();
        };
    }, []);
}
