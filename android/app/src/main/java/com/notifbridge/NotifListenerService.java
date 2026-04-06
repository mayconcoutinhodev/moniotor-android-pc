package com.notifbridge;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.facebook.react.ReactApplication;
import com.facebook.react.ReactInstanceManager;
import com.facebook.react.bridge.ReactContext;

public class NotifListenerService extends NotificationListenerService {

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        Notification notification = sbn.getNotification();
        Bundle extras = notification.extras;

        String packageName = sbn.getPackageName();
        String title = extras.getString(Notification.EXTRA_TITLE, "");
        CharSequence textCS = extras.getCharSequence(Notification.EXTRA_TEXT);
        String text = textCS != null ? textCS.toString() : "";

        sendEvent(packageName, title, text);
    }

    private void sendEvent(String packageName, String title, String text) {
        try {
            ReactApplication app = (ReactApplication) getApplication();
            ReactInstanceManager rim = app.getReactNativeHost().getReactInstanceManager();
            ReactContext ctx = rim.getCurrentReactContext();
            if (ctx != null) {
                WritableMap params = Arguments.createMap();
                params.putString("packageName", packageName);
                params.putString("title", title);
                params.putString("text", text);
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                   .emit("onNotificationReceived", params);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
