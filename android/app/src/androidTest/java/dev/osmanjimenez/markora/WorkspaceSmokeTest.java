package dev.osmanjimenez.markora;

import android.app.Instrumentation;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.InputDevice;
import android.view.accessibility.AccessibilityNodeInfo;
import org.json.JSONArray;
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
        try {
            capture("native-failure");
            System.out.println("Synthetic test UI: " + evaluate(scenario, "document.body.innerText.slice(0,1000)"));
            System.out.println("Synthetic test diagnostics: " + evaluate(scenario, "JSON.stringify(window.__markoraCiErrors || [])"));
        } catch (Exception diagnosticError) {
            System.out.println("Synthetic diagnostic capture unavailable");
        }
        fail("Expected WebView state not reached: " + expression + " UI=" + evaluate(scenario, "document.body.innerText.slice(0,1200)") + " errors=" + evaluate(scenario, "JSON.stringify(window.__markoraCiErrors || [])"));
    }

    private static void tap(ActivityScenario<MainActivity> scenario, String elementExpression) throws Exception {
        assertEquals("true", evaluate(scenario, "(()=>{const el=" + elementExpression +
            ";if(!el)return false;el.scrollIntoView({block:'center',behavior:'instant'});return true})()"));
        SystemClock.sleep(400);
        JSONArray rect = new JSONArray(evaluate(scenario, "(()=>{const el=" + elementExpression +
            ";const r=el.getBoundingClientRect();const x=(r.left+r.width/2),y=(r.top+r.height/2);return [x,y,window.devicePixelRatio,el.contains(document.elementFromPoint(x,y))]})()"));
        assertTrue("Expected touch hit target: " + elementExpression + " rect=" + rect, rect.getBoolean(3));
        int[] origin = new int[2];
        scenario.onActivity(activity -> activity.getBridge().getWebView().getLocationOnScreen(origin));
        float x = (float) (origin[0] + rect.getDouble(0) * rect.getDouble(2));
        float y = (float) (origin[1] + rect.getDouble(1) * rect.getDouble(2));
        long time = SystemClock.uptimeMillis();
        MotionEvent down = MotionEvent.obtain(time, time, MotionEvent.ACTION_DOWN, x, y, 0);
        MotionEvent up = MotionEvent.obtain(time, time + 80, MotionEvent.ACTION_UP, x, y, 0);
        down.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        try {
            assertTrue("Native touch down rejected", instrumentation.getUiAutomation().injectInputEvent(down, true));
            SystemClock.sleep(80);
            assertTrue("Native touch up rejected", instrumentation.getUiAutomation().injectInputEvent(up, true));
        } finally {
            down.recycle();
            up.recycle();
        }
    }

    // Disposable emulator only: an observed AOSP Quickstep launcher ANR
    // overlays Markora and intercepts every touch. Handle exactly this OS
    // infrastructure modal; never dismiss an ANR belonging to Markora.
    private static void ensureInteractiveSurface() throws Exception {
        long end = SystemClock.elapsedRealtime() + 20000;
        while (SystemClock.elapsedRealtime() < end) {
            AccessibilityNodeInfo root = instrumentation.getUiAutomation().getRootInActiveWindow();
            if (root != null) {
                String pkg = String.valueOf(root.getPackageName());
                if ("dev.osmanjimenez.markora".equals(pkg)) {
                    SystemClock.sleep(800);
                    return;
                }
                if ("android".equals(pkg)) {
                    boolean quickstep = false;
                    for (AccessibilityNodeInfo title : root.findAccessibilityNodeInfosByText("Quickstep isn't responding")) {
                        if ("Quickstep isn't responding".equals(String.valueOf(title.getText()))) quickstep = true;
                    }
                    if (quickstep) {
                        capture("native-quickstep-anr");
                        for (AccessibilityNodeInfo node : root.findAccessibilityNodeInfosByText("Close app")) {
                            if (!"Close app".equals(String.valueOf(node.getText()))) continue;
                            AccessibilityNodeInfo action = node;
                            for (int i=0;i<4&&!action.isClickable()&&action.getParent()!=null;i++) action=action.getParent();
                            if (action.isClickable()&&action.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                                System.out.println("QA infrastructure only: closed observed Quickstep launcher ANR.");
                                break;
                            }
                        }
                    } else if (!root.findAccessibilityNodeInfosByText("isn't responding").isEmpty()) {
                        fail("Unexpected process ANR; not the verified Quickstep launcher dialog");
                    }
                }
            }
            SystemClock.sleep(500);
        }
        fail("Markora interactive foreground never reached");
    }

    private static void capture(String name) throws Exception {
        // WebView DOM readiness precedes the compositor's next visible frame.
        // Wait for stable output so evidence shows the observed state, not a
        // blank startup or the previous editor frame.
        SystemClock.sleep(750);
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
            evaluate(scenario, "window.__markoraCiErrors=[]; window.addEventListener('error', e=>window.__markoraCiErrors.push({message:e.message, line:e.lineno})); window.addEventListener('unhandledrejection',e=>window.__markoraCiErrors.push({name:e.reason?.name,message:String(e.reason?.message || e.reason)}));");
            ensureInteractiveSurface();
            SystemClock.sleep(1000);
            capture("native-start");
            assertEquals("null", evaluate(scenario, "document.querySelector('.mk-banner--danger')?.textContent ?? null"));
            evaluate(scenario, "window.__qaWelcomeEvents=[];for(const kind of ['pointerdown','touchstart','click'])document.addEventListener(kind,e=>{const b=e.target.closest('button');if(b)window.__qaWelcomeEvents.push(kind+':'+b.innerText.trim())},true);");
            String viewport=evaluate(scenario, "JSON.stringify({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,hit:document.querySelector('.mk-empty-actions button')?.innerText.trim()})");
            System.out.println("Synthetic welcome viewport: " + viewport);
            tap(scenario, "document.querySelector('.mk-empty-actions button')");
            await(scenario, "window.__qaWelcomeEvents.includes('click:Nuevo documento')");
            await(scenario, "document.querySelector('.mk-markdown-body') || document.querySelector('.cm-content')");
            capture("native-document");
            tap(scenario, "Array.from(document.querySelectorAll('.mk-mobile-tab')).find(e=>e.textContent.trim()==='Editor')");
            await(scenario, "document.querySelector('.cm-content')");
            tap(scenario, "document.querySelector('.cm-content')");
            instrumentation.sendStringSync("Prueba Android local");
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
                tap(scenario, "document.querySelector('button[aria-label=\"Descargar Markdown\"]')");
                long end = SystemClock.elapsedRealtime() + 10_000;
                while (monitor.getHits() == 0 && SystemClock.elapsedRealtime() < end) SystemClock.sleep(100);
                assertTrue("Native document picker intent not launched", monitor.getHits() > 0);
                await(scenario, "document.querySelector('.mk-markdown-body').textContent.includes('Prueba Android local')");
            } finally {
                instrumentation.removeMonitor(monitor);
            }
            // Extra marketing evidence is optional for this temporary debug
            // release. Never claim or save a dark capture without observing the
            // real theme and visible document in the app. Core checks above are
            // mandatory and have already passed.
            try {
                for (int i = 0; i < 3; i++) {
                    if ("true".equals(evaluate(scenario, "Boolean(document.documentElement.dataset.atrTheme === 'dark')"))) break;
                    tap(scenario, "document.querySelector('button[aria-label=\"Cambiar tema\"]')");
                    SystemClock.sleep(350);
                }
                if ("true".equals(evaluate(scenario, "Boolean(document.documentElement.dataset.atrTheme === 'dark' && document.querySelector('.mk-markdown-body')?.getBoundingClientRect().height > 0)"))) {
                    capture("native-dark");
                    System.out.println("Optional native dark evidence captured.");
                } else {
                    System.out.println("Optional native dark evidence not captured.");
                }
            } catch (Exception | AssertionError evidenceError) {
                System.out.println("Optional native dark evidence not available; do not use a dark screenshot.");
            }
        }
    }
}
