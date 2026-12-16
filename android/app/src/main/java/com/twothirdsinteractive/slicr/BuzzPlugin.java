package com.twothirdsinteractive.slicr;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Vibration straight from Android. The web page's own vibration call is ignored by many phones inside an app (Pixels among them),
 * and the phone's tuned click effects feel much crisper than a plain buzz anyway.
 */
@CapacitorPlugin(name = "Buzz")
public class BuzzPlugin extends Plugin {

    private Vibrator vibrator() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager m = (VibratorManager) c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return m == null ? null : m.getDefaultVibrator();
        }
        return (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
    }

    /** kind: tick, click, heavy, double; pattern with ms = [on, off, on, ...] like the web's vibrate(); or wave with ms and amp (0..255) per step. */
    @PluginMethod
    public void play(PluginCall call) {
        try {
            Vibrator v = vibrator();
            if (v == null || !v.hasVibrator()) { call.resolve(); return; }
            String kind = call.getString("kind", "click");
            VibrationEffect e = null;
            if ("wave".equals(kind)) {
                // strength changing every few ms, so the buzz rises and falls with the sound it goes with
                JSArray ms = call.getArray("ms"), amp = call.getArray("amp");
                int n = Math.min(ms.length(), amp.length());
                long[] t = new long[n]; int[] a = new int[n]; long total = 0;
                for (int i = 0; i < n; i++) { t[i] = ms.getLong(i); a[i] = Math.max(0, Math.min(255, amp.getInt(i))); total += t[i]; }
                e = v.hasAmplitudeControl() ? VibrationEffect.createWaveform(t, a, -1) : VibrationEffect.createOneShot(Math.max(20, total / 2), VibrationEffect.DEFAULT_AMPLITUDE);
            } else if (Build.VERSION.SDK_INT >= 29 && !"pattern".equals(kind)) {
                int id = "heavy".equals(kind) ? VibrationEffect.EFFECT_HEAVY_CLICK : "double".equals(kind) ? VibrationEffect.EFFECT_DOUBLE_CLICK : "tick".equals(kind) ? VibrationEffect.EFFECT_TICK : VibrationEffect.EFFECT_CLICK;
                e = VibrationEffect.createPredefined(id);
            } else {
                JSArray ms = call.getArray("ms");
                long[] t;
                if (ms == null || ms.length() == 0) t = new long[] { 0, "heavy".equals(kind) ? 40 : 20 };
                else { t = new long[ms.length() + 1]; for (int i = 0; i < ms.length(); i++) t[i + 1] = ms.getLong(i); }
                e = VibrationEffect.createWaveform(t, -1);
            }
            v.vibrate(e);
        } catch (Exception ignored) { /* no vibration is never worth an error */ }
        call.resolve();
    }
}
