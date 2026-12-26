package dev.osmanjimenez.markora;

import android.app.Instrumentation;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.os.SystemClock;
import android.view.KeyEvent;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class WorkspaceSmokeTest {
    private static final Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();

    private static String evaluate(ActivityScenario<MainActivity> scenario, String js) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(js, value -> {
            result.set(value);
            latch.countDown();
        }));
        assertTrue("WebView JS callback timed out", latch.await(8, TimeUnit.SECONDS));
        return result.get();
    }

    private static void await(ActivityScenario<MainActivity> scenario, String expression) throws Exception {
        long end = SystemClock.elapsedRealtime() + 35_000;
        while (SystemClock.elapsedRealtime() < end) {
            if ("true".equals(evaluate(scenario, "Boolean(" + expression + ")"))) return;
            SystemClock.sleep(250);
        }
        fail("Expected WebView state not reached: " + expression);
    }

    private static void capture(String name) throws Exception {
        Bitmap bitmap = instrumentation.getUiAutomation().takeScreenshot();
        assertNotNull("Screenshot unavailable", bitmap);
        File file = new File(instrumentation.getTargetContext().getFilesDir(), name + ".png");
        try (FileOutputStream stream = new FileOutputStream(file)) {
            assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream));
        } finally {
            bitmap.recycle();
        }
    }

    @Test public void workspaceLifecycleAndBack() throws Exception {
        assertEquals("dev.osmanjimenez.markora", instrumentation.getTargetContext().getPackageName());
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            await(scenario, "document.documentElement.dataset.nativeAndroid === 'true' && document.querySelector('.mk-empty-stage')");
            evaluate(scenario, "document.querySelector('.mk-empty-actions button').click()");
            await(scenario, "document.querySelector('.mk-markdown-body') || document.querySelector('.cm-content')");
            evaluate(scenario, "Array.from(document.querySelectorAll('.mk-mobile-tab')).find(e=>e.textContent.trim()==='Editor')?.click()");
            await(scenario, "document.querySelector('.cm-content')");
            evaluate(scenario, "document.querySelector('.cm-content').focus(); document.execCommand('insertText',false,'# Prueba Android local\\n\\n')");
            await(scenario, "document.querySelector('.cm-content').textContent.includes('Prueba Android local')");
            await(scenario, "document.querySelector('.mk-statusbar').textContent.includes('Guardado localmente')");
            capture("native-editor");
            // IME may consume the first key. The subsequent key must close editor
            // view, not terminate the activity.
            instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            SystemClock.sleep(500);
            if (!"true".equals(evaluate(scenario, "Boolean(document.querySelector('.mk-markdown-body'))"))) {
                instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
            }
            await(scenario, "document.querySelector('.mk-markdown-body') && document.querySelector('.mk-markdown-body').textContent.includes('Prueba Android local')");
            capture("native-preview");
            scenario.recreate();
            await(scenario, "document.querySelector('.mk-markdown-body') && document.querySelector('.mk-markdown-body').textContent.includes('Prueba Android local')");
            capture("native-reloaded");
            // Intercept and cancel the exact Android SAF intent from the actual export
            // button. Full file-provider write/cancel testing remains on tester plan.
            IntentFilter filter = new IntentFilter(Intent.ACTION_CREATE_DOCUMENT);
            filter.addCategory(Intent.CATEGORY_OPENABLE);
            filter.addDataType("text/markdown");
            Instrumentation.ActivityMonitor monitor = instrumentation.addMonitor(filter,
                new Instrumentation.ActivityResult(android.app.Activity.RESULT_CANCELED, null), true);
            try {
                evaluate(scenario, "document.querySelector('button[aria-label=\"Descargar Markdown\"]').click()");
                long end = SystemClock.elapsedRealtime() + 10_000;
                while (monitor.getHits() == 0 && SystemClock.elapsedRealtime() < end) SystemClock.sleep(100);
                assertTrue("Native document picker intent not launched", monitor.getHits() > 0);
                await(scenario, "document.querySelector('.mk-markdown-body').textContent.includes('Prueba Android local')");
            } finally {
                instrumentation.removeMonitor(monitor);
            }
        }
    }
}
