import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import downloader, {
    DownloadFailReason,
    DownloadStatus,
    useDownloadQueue,
    useDownloadTask,
} from "@/core/downloader";
import { sizeFormatter } from "@/utils/fileUtils";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    TopBar,
} from "./components";

function PaperDownloadRow({ item }: { item: IMusic.IMusicItem }) {
    const task = useDownloadTask(item);
    const status = task?.status;
    const downloading = status === DownloadStatus.Downloading;
    const percent =
        downloading && task?.fileSize
            ? Math.min(
                100,
                (100 * (task.downloadedSize ?? 0)) /
                      task.fileSize,
            )
            : 0;

    let statusText = "排队中";
    let danger = false;

    if (status === DownloadStatus.Preparing) {
        statusText = "正在找音源…";
    } else if (status === DownloadStatus.Downloading) {
        statusText = `${sizeFormatter(
            task?.downloadedSize ?? 0,
        )} / ${sizeFormatter(task?.fileSize ?? 0)}`;
    } else if (status === DownloadStatus.Completed) {
        statusText = "已收进唱片箱";
    } else if (status === DownloadStatus.Error) {
        danger = true;
        if (task?.errorReason === DownloadFailReason.NoWritePermission) {
            statusText = "没有写入权限";
        } else if (
            task?.errorReason === DownloadFailReason.FailToFetchSource
        ) {
            statusText = "找不到音源";
        } else if (
            task?.errorReason ===
            DownloadFailReason.NotAllowToDownloadInCellular
        ) {
            statusText = "移动网络已禁止下载";
        } else if (
            task?.errorReason === DownloadFailReason.NetworkOffline
        ) {
            statusText = "网络离线";
        } else {
            statusText = "下载失败";
        }
    }

    const removable = !(
        status === DownloadStatus.Preparing ||
        status === DownloadStatus.Downloading ||
        status === DownloadStatus.Completed
    );

    return (
        <View style={styles.row}>
            <Cover uri={item.artwork} size={38} radius={1} />
            <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.rowSub}>
                    {item.artist || "未知歌手"}
                </Text>
            </View>
            <View style={styles.rowRight}>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.rowStatus,
                        danger && styles.rowStatusDanger,
                    ]}>
                    {statusText}
                </Text>
                {removable ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="移除下载"
                        onPress={() => downloader.remove(item)}
                        style={({ pressed }) => [
                            styles.remove,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="x-mark" size={9} color={R.text3} />
                        <Text style={styles.removeText}>移除</Text>
                    </Pressable>
                ) : null}
            </View>
            {downloading ? (
                <View style={styles.progress}>
                    <View
                        style={[
                            styles.progressFill,
                            { width: `${percent}%` },
                        ]}
                    />
                </View>
            ) : null}
        </View>
    );
}

export default function PaperDownloading() {
    const navigation = useNavigation<any>();
    const queue = useDownloadQueue();

    return (
        <Screen contentStyle={styles.content}>
            <TopBar
                kicker="AL RECORDS · DOWNLOAD DESK"
                title="下载箱"
                right={`${queue.length} 个`}
                onBack={() => navigation.goBack()}
            />

            <View style={styles.ledgerHead}>
                <Text style={styles.ledgerNo}>NO.</Text>
                <Text style={styles.ledgerTitle}>正在落盘</Text>
                <Text style={styles.ledgerEn}>IN PROGRESS</Text>
            </View>

            {queue.length ? (
                <View style={styles.ledger}>
                    {queue.map(item => (
                        <PaperDownloadRow
                            key={`${item.platform}.${item.id}`}
                            item={item}
                        />
                    ))}
                </View>
            ) : (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>下载箱是空的</Text>
                    <Text style={styles.emptySub}>
                        在歌曲菜单里点下载，唱片会先排在这里。
                    </Text>
                </View>
            )}

            <View style={styles.note}>
                <Text style={styles.noteTitle}>店员留话</Text>
                <Text style={styles.noteText}>
                    下载只落在本机唱片箱里，不经过任何网盘，也不会自动上传。
                </Text>
                <Text style={styles.noteSign}>— 店员 AL</Text>
            </View>

        </Screen>
    );
}

const styles = StyleSheet.create({
    content: { paddingBottom: 96 },
    ledgerHead: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "baseline",
        gap: 6,
        borderBottomWidth: 2,
        borderBottomColor: R.lineStrong,
        paddingBottom: 5,
    },
    ledgerNo: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        fontFamily: "monospace",
        letterSpacing: 0.8,
    },
    ledgerTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    ledgerEn: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    ledger: {
        marginTop: 8,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    row: {
        minHeight: 54,
        paddingHorizontal: 8,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
        overflow: "hidden",
    },
    rowCopy: { flex: 1, minWidth: 0 },
    rowTitle: {
        color: R.ink,
        fontSize: 9.5,
        fontWeight: "600",
    },
    rowSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 7,
    },
    rowRight: { alignItems: "flex-end", maxWidth: "42%" },
    rowStatus: {
        color: R.text2,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    rowStatusDanger: { color: R.orange },
    remove: {
        marginTop: 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    removeText: { color: R.text3, fontSize: 6.5 },
    progress: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 2,
        backgroundColor: "rgba(194,74,43,0.16)",
    },
    progressFill: {
        height: "100%",
        backgroundColor: R.orange,
    },
    emptyCard: {
        marginTop: 12,
        padding: 18,
        alignItems: "center",
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    emptyTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 13,
        fontWeight: "700",
    },
    emptySub: {
        marginTop: 4,
        color: R.text3,
        fontSize: 7.5,
        textAlign: "center",
    },
    note: {
        marginTop: 14,
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    noteTitle: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1,
    },
    noteText: {
        marginTop: 4,
        color: R.text2,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        lineHeight: 14,
    },
    noteSign: {
        marginTop: 4,
        color: R.text3,
        fontSize: 7,
        textAlign: "right",
    },
});