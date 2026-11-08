import React from "react";
import { useNavigation } from "@react-navigation/native";
import { showDialog } from "@/components/dialogs/useDialog";
import LocalMusicSheet from "@/core/localMusicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { localMusicSheetId } from "@/constants/commonConst";
import Toast from "@/utils/toast";
import PaperCollectionPage, {
    PaperAction,
} from "./collectionPage";

export default function PaperLocalMusic() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const musicList = LocalMusicSheet.useMusicList();

    const scanLocal = () => {
        navigate(ROUTE_PATH.FILE_SELECTOR, {
            fileType: "folder",
            multi: true,
            actionText: "开始扫描",
            async onAction(selectedFiles) {
                return new Promise(resolve => {
                    showDialog("LoadingDialog", {
                        title: "扫描本地音乐",
                        promise: LocalMusicSheet.importLocal(
                            selectedFiles.map(_ => _.path),
                        ),
                        onResolve(data, hideDialog) {
                            Toast.success("导入成功");
                            hideDialog();
                            resolve(true);
                        },
                        onCancel(hideDialog) {
                            LocalMusicSheet.cancelImportLocal();
                            hideDialog();
                            resolve(false);
                        },
                    });
                });
            },
        });
    };

    return (
        <PaperCollectionPage
            kicker="AL RECORDS · LOCAL SHELF"
            title="本地音乐"
            right={`${musicList.length} 首`}
            cover={musicList[0]?.artwork}
            meta={`本机文件 · ${musicList.length} 首`}
            tags={["LOCAL", "0 流量"]}
            data={musicList}
            onBack={() => navigation.goBack()}
            note="只从本机文件夹抽取唱片，不上传、不联网。"
            emptyText="本地货架还空着"
            actions={
                <>
                    <PaperAction
                        primary
                        label="扫描本地"
                        onPress={scanLocal}
                    />
                    <PaperAction
                        label="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList,
                                musicSheet: {
                                    id: localMusicSheetId,
                                },
                            })
                        }
                    />
                    <PaperAction
                        label="搜索"
                        onPress={() =>
                            navigate(ROUTE_PATH.SEARCH_MUSIC_LIST, {
                                musicList,
                            })
                        }
                    />
                </>
            }
        />
    );
}