import { showDialog } from "@/components/dialogs/useDialog";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { checkForUpdate, prepareUpdate } from "@/core/update/updateService";
import { compare } from "compare-versions";
import { useEffect } from "react";

export const checkUpdateAndShowResult = (
    showToast = false,
    checkSkip = false,
) => {
    checkForUpdate().then(result => {
        if (result.status === "update") {
            const skipVersion = PersistStatus.get("app.skipVersion");
            if (
                checkSkip &&
                skipVersion &&
                compare(skipVersion, result.manifest.version, ">=")
            ) {
                return;
            }
            prepareUpdate(result.manifest);
            showDialog("UpdateDialog", { manifest: result.manifest });
        } else if (result.status === "error") {
            if (showToast) {
                Toast.warn(result.message);
            }
        } else if (showToast) {
            Toast.success("已是最新版本");
        }
    });
};

export default function (callOnMount = true) {
    useEffect(() => {
        if (callOnMount) {
            checkUpdateAndShowResult(false, true);
        }
    }, []);

    return checkUpdateAndShowResult;
}
