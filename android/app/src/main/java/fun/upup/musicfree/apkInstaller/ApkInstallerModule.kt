package `fun`.upup.musicfree.apkInstaller

import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

class ApkInstallerModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    private val updateDir: File
        get() = File(reactApplicationContext.filesDir, "updates")

    override fun getName() = "ApkInstaller"

    @ReactMethod
    fun canInstallPackages(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                promise.resolve(
                    reactApplicationContext.packageManager.canRequestPackageInstalls()
                )
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("E_PERMISSION_CHECK", e)
        }
    }

    @ReactMethod
    fun openInstallPermissionSettings(promise: Promise) {
        try {
            val packageUri = Uri.parse("package:${reactApplicationContext.packageName}")
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, packageUri)
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri)
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactApplicationContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("E_SETTINGS", e)
        }
    }

    @ReactMethod
    fun installApk(path: String, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !reactApplicationContext.packageManager.canRequestPackageInstalls()
            ) {
                promise.reject("E_NO_PERMISSION", "请先允许安装未知应用")
                return
            }
            val file = File(path).canonicalFile
            val allowed = file.isFile &&
                file.path.startsWith(updateDir.canonicalPath + File.separator)
            if (!allowed) {
                promise.reject("E_INVALID_PATH", "安装包路径无效")
                return
            }
            val uri = FileProvider.getUriForFile(
                reactApplicationContext,
                "${reactApplicationContext.packageName}.apkupdate",
                file
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(
                    Intent.FLAG_GRANT_READ_URI_PERMISSION or
                        Intent.FLAG_ACTIVITY_NEW_TASK
                )
                clipData = ClipData.newRawUri("", uri)
            }
            reactApplicationContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("E_INSTALL", e)
        }
    }
}
