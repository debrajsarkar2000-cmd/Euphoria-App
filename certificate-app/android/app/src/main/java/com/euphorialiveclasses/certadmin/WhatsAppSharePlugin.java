package com.euphorialiveclasses.certadmin;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "WhatsAppShare")
public class WhatsAppSharePlugin extends Plugin {

    private boolean isPackageInstalled(PackageManager pm, String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        try {
            pm.getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private String resolveWhatsAppPackage(PackageManager pm, String requestedPkg) {
        if (requestedPkg == null || requestedPkg.isEmpty()) {
            return "";
        }
        if (isPackageInstalled(pm, requestedPkg)) {
            return requestedPkg;
        }
        if (isPackageInstalled(pm, "com.whatsapp.w4b")) {
            return "com.whatsapp.w4b";
        }
        if (isPackageInstalled(pm, "com.whatsapp")) {
            return "com.whatsapp";
        }
        return "";
    }

    @PluginMethod
    public void shareCertificate(PluginCall call) {
        String base64 = call.getString("base64");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Missing certificate image data");
            return;
        }

        String rawName = call.getString("fileName", "certificate.png");
        String safeName = new File(rawName).getName();
        if (!safeName.endsWith(".png")) safeName += ".png";

        String phone = call.getString("phone", "").replaceAll("\\D+", "");
        String caption = call.getString("caption", "");
        String requestedPkg = call.getString("packageName", "");
        boolean useDirectJid = Boolean.TRUE.equals(call.getBoolean("useDirectJid", false));

        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            File certFile = new File(getContext().getCacheDir(), safeName);
            try (FileOutputStream fos = new FileOutputStream(certFile)) {
                fos.write(bytes);
                fos.flush();
            }

            Uri contentUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    certFile
            );

            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("image/png");
            intent.putExtra(Intent.EXTRA_STREAM, contentUri);
            intent.setClipData(ClipData.newUri(getContext().getContentResolver(), "Certificate", contentUri));
            if (!caption.isEmpty()) {
                intent.putExtra(Intent.EXTRA_TEXT, caption);
            }
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            PackageManager pm = getContext().getPackageManager();
            String resolvedPkg = resolveWhatsAppPackage(pm, requestedPkg);

            final Intent launchIntent;
            if (!resolvedPkg.isEmpty()) {
                intent.setPackage(resolvedPkg);
                if (useDirectJid && !phone.isEmpty()) {
                    intent.putExtra("jid", phone + "@s.whatsapp.net");
                }
                getContext().grantUriPermission(resolvedPkg, contentUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (intent.resolveActivity(pm) != null) {
                    launchIntent = intent;
                } else {
                    intent.setPackage(null);
                    intent.removeExtra("jid");
                    Intent chooser = Intent.createChooser(intent, "Send Certificate via");
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    launchIntent = chooser;
                    resolvedPkg = "chooser";
                }
            } else {
                Intent chooser = Intent.createChooser(intent, "Send Certificate via");
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                launchIntent = chooser;
                resolvedPkg = "chooser";
            }

            final String finalPkg = resolvedPkg;
            Activity activity = getActivity();
            if (activity == null) {
                call.reject("Activity unavailable");
                return;
            }

            activity.runOnUiThread(() -> {
                try {
                    activity.startActivity(launchIntent);
                    JSObject ret = new JSObject();
                    ret.put("shared", true);
                    ret.put("package", finalPkg);
                    call.resolve(ret);
                } catch (Exception ex) {
                    call.reject("Unable to launch WhatsApp: " + ex.getMessage(), ex);
                }
            });
        } catch (Exception e) {
            call.reject("Share failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void openChat(PluginCall call) {
        String phone = call.getString("phone", "").replaceAll("\\D+", "");
        if (phone.isEmpty()) {
            call.reject("Missing phone number");
            return;
        }
        String text = call.getString("text", "");
        String requestedPkg = call.getString("packageName", "");

        try {
            String url = "https://api.whatsapp.com/send?phone=" + Uri.encode(phone);
            if (!text.isEmpty()) {
                url += "&text=" + Uri.encode(text);
            }

            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            PackageManager pm = getContext().getPackageManager();
            String resolvedPkg = resolveWhatsAppPackage(pm, requestedPkg);
            if (!resolvedPkg.isEmpty()) {
                intent.setPackage(resolvedPkg);
                if (intent.resolveActivity(pm) == null) {
                    intent.setPackage(null);
                    resolvedPkg = "browser";
                }
            }

            final String finalPkg = resolvedPkg.isEmpty() ? "default" : resolvedPkg;
            Activity activity = getActivity();
            if (activity == null) {
                call.reject("Activity unavailable");
                return;
            }

            activity.runOnUiThread(() -> {
                try {
                    activity.startActivity(intent);
                    JSObject ret = new JSObject();
                    ret.put("opened", true);
                    ret.put("package", finalPkg);
                    call.resolve(ret);
                } catch (Exception ex) {
                    call.reject("Unable to open chat: " + ex.getMessage(), ex);
                }
            });
        } catch (Exception e) {
            call.reject("Open chat failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String base64 = call.getString("base64");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Missing certificate image data");
            return;
        }
        String rawName = call.getString("fileName", "certificate.png");
        String safeName = new File(rawName).getName();
        if (!safeName.endsWith(".png")) safeName += ".png";

        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, "image/png");
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/EuphoriaCertificates");

                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Could not create gallery entry");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    out.write(bytes);
                    out.flush();
                }
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES), "EuphoriaCertificates");
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
            }

            JSObject ret = new JSObject();
            ret.put("savedName", safeName);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Save failed: " + e.getMessage(), e);
        }
    }
}
