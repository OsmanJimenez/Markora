package dev.osmanjimenez.markora;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.print.PrintManager;
import android.content.Context;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "MarkoraDocument")
public class MarkoraDocumentPlugin extends Plugin {
    private volatile Uri fixtureLastDocument;
    Uri consumeFixtureDocument() {
        if (!BuildConfig.PHOTOLAYRA_OTA_FIXTURE) throw new SecurityException("QA fixture disabled");
        Uri result=fixtureLastDocument; fixtureLastDocument=null; return result;
    }
    @PluginMethod
    public void saveMarkdown(PluginCall call) {
        String fileName = call.getString("fileName", "markora-documento.md");
        String content = call.getString("content");
        if (content == null || fileName == null || fileName.length() > 100 ||
                fileName.contains("/") || fileName.contains("\\") || !fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".md")) {
            call.reject("Archivo inválido");
            return;
        }

        // Only the user's chosen document URI is granted; no broad storage permission.
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/markdown");
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        startActivityForResult(call, intent, "onSaveMarkdown");
    }

    @ActivityCallback
    private void onSaveMarkdown(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject status = new JSObject();
            status.put("saved", false);
            call.resolve(status);
            return;
        }
        // Write the selected file in the plugin worker, not the UI thread.
        bridge.execute(() -> {
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (stream == null) throw new java.io.IOException("No se pudo abrir el archivo");
                String markdown = call.getString("content", "");
                stream.write(markdown.getBytes(StandardCharsets.UTF_8));
                stream.flush();
                JSObject status = new JSObject();
                status.put("saved", true);
                call.resolve(status);
            } catch (Exception ex) {
                // Never log user content or the document URI.
                call.reject("No se pudo guardar el archivo");
            }
        });
    }

    @PluginMethod
    public void saveBackup(PluginCall call) {
        String content = call.getString("content");
        if (content == null || content.length() > 16 * 1024 * 1024 ||
                content.getBytes(StandardCharsets.UTF_8).length > 16 * 1024 * 1024) {
            call.reject("Copia inválida o demasiado grande"); return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "markora-notebook.markora.json");
        startActivityForResult(call, intent, "onSaveBackup");
    }

    @ActivityCallback
    private void onSaveBackup(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject status = new JSObject(); status.put("saved", false); call.resolve(status); return;
        }
        bridge.execute(() -> {
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (stream == null) throw new java.io.IOException("Archivo no disponible");
                byte[] bytes = call.getString("content", "").getBytes(StandardCharsets.UTF_8);
                if (bytes.length > 16 * 1024 * 1024) throw new java.io.IOException("Copia demasiado grande");
                stream.write(bytes); stream.flush();
                if (BuildConfig.PHOTOLAYRA_OTA_FIXTURE) fixtureLastDocument=uri;
                JSObject status = new JSObject(); status.put("saved", true); call.resolve(status);
            } catch (Exception e) { call.reject("No se pudo guardar la copia"); }
        });
    }

    @PluginMethod
    public void printDocument(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (manager == null) {
                    call.reject("Impresión no disponible");
                    return;
                }
                String title = call.getString("title", "Markora");
                manager.print(title, bridge.getWebView().createPrintDocumentAdapter(title), null);
                call.resolve();
            } catch (Exception ex) {
                call.reject("No se pudo abrir la impresión");
            }
        });
    }
}
