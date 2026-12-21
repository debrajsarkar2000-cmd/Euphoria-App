package com.euphorialiveclasses.certadmin;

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
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

            PackageManager pm = getContext().getPackageManager();
            String resolvedPkg = "";
            if (!requestedPkg.isEmpty()) {
                if (isPackageInstalled(pm, requestedPkg)) {
                    resolvedPkg = requestedPkg;
                } else if (isPackageInstalled(pm, "com.whatsapp.w4b")) {
                    resolvedPkg = "com.whatsapp.w4b";
                } else if (isPackageInstalled(pm, "com.whatsapp")) {
                    resolvedPkg = "com.whatsapp";
                }
            }

            if (!resolvedPkg.isEmpty()) {
                intent.setPackage(resolvedPkg);
                if (!phone.isEmpty()) {
                    intent.putExtra("jid", phone + "@s.whatsapp.net");
                }
                getActivity().startActivity(intent);
            } else {
                Intent chooser = Intent.createChooser(intent, "Send Certificate via");
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(chooser);
            }

            JSObject ret = new JSObject();
            ret.put("shared", true);
            ret.put("package", resolvedPkg.isEmpty() ? "chooser" : resolvedPkg);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Share failed: " + e.getMessage(), e);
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
