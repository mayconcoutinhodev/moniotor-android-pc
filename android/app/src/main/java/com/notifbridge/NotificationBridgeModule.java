package com.notifbridge;

import android.content.ComponentName;
import android.content.Context;
import android.provider.Settings;
import android.text.TextUtils;
import androidx.annotation.NonNull;
import com.facebook.react.bridge.Callback;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import java.util.List;
import java.util.ArrayList;

public class NotificationBridgeModule extends ReactContextBaseJavaModule {

    public NotificationBridgeModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @NonNull
    @Override
    public String getName() {
        return "NotificationBridgeModule";
    }

    @ReactMethod
    public void isNotificationListenerEnabled(Callback callback) {
        Context ctx = getReactApplicationContext();
        String flat = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
        boolean enabled = flat != null && flat.contains(ctx.getPackageName());
        callback.invoke(enabled);
    }

    @ReactMethod
    public void startListening() {
        // Service is started via manifest, just a marker method
    }

    @ReactMethod
    public void stopListening() {
        // Service lifecycle managed by Android
    }

    @Override
    public List<String> getExportedCustomBubblingEventTypeConstants() {
        return new ArrayList<>();
    }
}
