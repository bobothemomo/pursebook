package com.bobothemomo.pursebook;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(
    name = "WidgetBridge",
    permissions = @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
)
public class WidgetBridgePlugin extends Plugin {

    private String pendingFileContent;

    /** Voice input asks for the microphone when it is first used, not when the app opens. */
    @PluginMethod
    public void requestMicrophone(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            microphoneResult(call);
        } else {
            requestPermissionForAlias("microphone", call, "microphoneResult");
        }
    }

    @PermissionCallback
    private void microphoneResult(PluginCall call) {
        JSObject res = new JSObject();
        res.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(res);
    }

    /**
     * A WebView cannot download files, so backups go through the Android "Save as" screen.
     * The content is taken out of the call because a large backup may not fit in the saved activity state.
     */
    @PluginMethod
    public void saveFile(PluginCall call) {
        pendingFileContent = call.getString("content", "");
        call.getData().remove("content");

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("type", "application/json"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "backup.json"));
        try {
            startActivityForResult(call, intent, "saveFileResult");
        } catch (Exception e) {
            call.reject("No app can save files", e);
        }
    }

    @ActivityCallback
    private void saveFileResult(PluginCall call, ActivityResult result) {
        String content = pendingFileContent;
        pendingFileContent = null;
        if (call == null) return;

        JSObject res = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            res.put("saved", false);
            call.resolve(res);
            return;
        }
        if (content == null) {
            call.reject("Backup content was lost");
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            out.write(content.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            call.reject("Failed to write file", e);
            return;
        }
        res.put("saved", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getPendingTransactions(PluginCall call) {
        try {
            Context context = getContext();
            SharedPreferences prefs = context.getSharedPreferences(QuickExpenseWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String rawJson = prefs.getString(QuickExpenseWidgetProvider.KEY_PENDING_TXS, "[]");

            JSArray jsArray = new JSArray(rawJson);

            JSObject result = new JSObject();
            result.put("transactions", jsArray);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to get pending widget transactions", e);
        }
    }

    @PluginMethod
    public void clearPendingTransactions(PluginCall call) {
        try {
            Context context = getContext();
            SharedPreferences prefs = context.getSharedPreferences(QuickExpenseWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(QuickExpenseWidgetProvider.KEY_PENDING_TXS, "[]").apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to clear pending widget transactions", e);
        }
    }

    @PluginMethod
    public void syncCategories(PluginCall call) {
        try {
            JSArray categories = call.getArray("categories");
            if (categories == null || categories.length() == 0) {
                call.resolve();
                return;
            }

            Context context = getContext();
            SharedPreferences prefs = context.getSharedPreferences(QuickExpenseWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit();
            editor.putString(QuickExpenseWidgetProvider.KEY_CURRENCY, call.getString("currency", "$"));

            int max = Math.min(categories.length(), 4);
            for (int i = 0; i < max; i++) {
                JSONObject cat = categories.getJSONObject(i);
                String id = cat.optString("id", "cat-" + (i + 1));
                String name = cat.optString("name", "Category " + (i + 1));

                // Shorten name if too long for small widget button
                if (name.contains("&")) {
                    name = name.split("&")[0].trim();
                } else if (name.length() > 8) {
                    name = name.substring(0, 8);
                }

                if (i == 0) {
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT1_ID, id);
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT1_NAME, name);
                } else if (i == 1) {
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT2_ID, id);
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT2_NAME, name);
                } else if (i == 2) {
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT3_ID, id);
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT3_NAME, name);
                } else if (i == 3) {
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT4_ID, id);
                    editor.putString(QuickExpenseWidgetProvider.KEY_CAT4_NAME, name);
                }
            }

            editor.apply();
            QuickExpenseWidgetProvider.updateAllWidgets(context);

            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to sync categories to widget", e);
        }
    }
}
