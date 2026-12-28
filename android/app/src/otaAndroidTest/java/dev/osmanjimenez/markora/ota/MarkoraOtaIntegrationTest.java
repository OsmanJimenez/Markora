package dev.osmanjimenez.markora.ota;

import android.Manifest;
import android.app.Instrumentation;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.SystemClock;
import android.util.Base64;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import dev.osmanjimenez.markora.BuildConfig;
import dev.osmanjimenez.markora.MainActivity;
import dev.osmanjimenez.markora.OtaQaBackupProbe;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Tests the real native OTA facade, streaming/framing and patched Capgo
 * installer against ephemeral encrypted signed fixtures from the test APK.
 * The instrumented loopback connector is native-test-only and never ships
 * in the production app; production direct TLS transport remains fixed-host. */
@RunWith(AndroidJUnit4.class)
public class MarkoraOtaIntegrationTest {
    private static final Instrumentation inst=InstrumentationRegistry.getInstrumentation();
    private static final String NAME="QA-OTA-Markora-fixture";
    private String eval(ActivityScenario<MainActivity> scenario,String js)throws Exception {
        AtomicReference<String> value=new AtomicReference<>();CountDownLatch done=new CountDownLatch(1);
        scenario.onActivity(a->a.getBridge().getWebView().evaluateJavascript(js,r->{value.set(r);done.countDown();}));
        assertTrue("WebView evaluation callback",done.await(12,TimeUnit.SECONDS));return value.get();
    }
    private void waitFor(ActivityScenario<MainActivity> scenario,String js)throws Exception {
        long end=SystemClock.elapsedRealtime()+60000;String result="";
        while(SystemClock.elapsedRealtime()<end){
            try{result=eval(scenario,js);if("true".equals(result))return;}catch(IllegalStateException ignored){}
            SystemClock.sleep(250);
        }
        try{
            System.out.println("OTA failure UI: "+eval(scenario,"document.body?.innerText?.slice(0,1800)"));
            System.out.println("OTA failure metadata: "+eval(scenario,"JSON.stringify({origin:location.origin,hash:location.hash,marker:document.querySelector('meta[name=markora-ota-fixture]')?.content})"));
        }catch(Exception ignored){}
        fail("OTA WebView condition not met: "+js+" last="+result);
    }
    private void tap(ActivityScenario<MainActivity> scenario,String selector)throws Exception {
        String q=JSONObject.quote(selector);
        assertEquals("true",eval(scenario,"(()=>{const e=document.querySelector("+q+");if(!e)return false;e.scrollIntoView({block:'center',behavior:'instant'});return true})()"));
        SystemClock.sleep(400);
        JSONArray rect=new JSONArray(eval(scenario,"(()=>{const e=document.querySelector("+q+");const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,devicePixelRatio,e.contains(document.elementFromPoint(x,y))]})()"));
        assertTrue("OTA tap target visible "+selector+" "+rect,rect.getBoolean(3));
        int[] origin=new int[2];scenario.onActivity(a->a.getBridge().getWebView().getLocationOnScreen(origin));
        float x=(float)(origin[0]+rect.getDouble(0)*rect.getDouble(2)),y=(float)(origin[1]+rect.getDouble(1)*rect.getDouble(2));
        long t=SystemClock.uptimeMillis();
        MotionEvent down=MotionEvent.obtain(t,t,MotionEvent.ACTION_DOWN,x,y,0),up=MotionEvent.obtain(t,t+60,MotionEvent.ACTION_UP,x,y,0);
        down.setSource(InputDevice.SOURCE_TOUCHSCREEN);up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        try{assertTrue(inst.getUiAutomation().injectInputEvent(down,true));SystemClock.sleep(60);assertTrue(inst.getUiAutomation().injectInputEvent(up,true));}finally{down.recycle();up.recycle();}
    }
    private void openSettings(ActivityScenario<MainActivity> s)throws Exception {
        waitFor(s,"!!document.querySelector('button[aria-label=Preferencias]')");
        if(!"true".equals(eval(s,"Boolean(document.querySelector('mk-settings-modal [role=dialog]'))")))
            tap(s,"button[aria-label=Preferencias]");
        waitFor(s,"!!document.querySelector('mk-settings-modal [data-ota-check],mk-settings-modal [data-ota-activate]')");
    }
    private void closeSettings(ActivityScenario<MainActivity> s)throws Exception{
        if("true".equals(eval(s,"Boolean(document.querySelector('mk-settings-modal [role=dialog]'))")))tap(s,"mk-settings-modal button[aria-label=Cerrar]");
        waitFor(s,"!document.querySelector('mk-settings-modal [role=dialog]')");
    }
    private void connectFixture(ActivityScenario<MainActivity> s,FixtureServer server){
        s.onActivity(a->{
            PhotoLayraOtaPlugin p=(PhotoLayraOtaPlugin)a.getBridge().getPlugin("PhotoLayraOta").getInstance();
            assertNotNull(p);p.setFixtureConnector(server::open);
        });
    }
    private static byte[] readAll(InputStream in)throws IOException {
        try(InputStream source=in;ByteArrayOutputStream dest=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;while((n=source.read(buf))!=-1){dest.write(buf,0,n);if(dest.size()>11*1024*1024)throw new IOException("fixture bound");}return dest.toByteArray();
        }
    }
    private static final class FixtureServer implements Closeable {
        enum Mode {GOOD,BAD,TAMPER_MANIFEST,TAMPER_BUNDLE}
        final byte[] goodManifest,goodBundle,badManifest,badBundle;
        final ServerSocket listener; final Thread thread;
        volatile Mode mode=Mode.GOOD;volatile int manifestRequests,redirectRequests,bundleRequests;
        FixtureServer()throws Exception{
            var assets=inst.getContext().getAssets();
            goodManifest=readAll(assets.open("ota-fixtures/good-manifest.json"));goodBundle=readAll(assets.open("ota-fixtures/good.zip.enc"));
            badManifest=readAll(assets.open("ota-fixtures/bad-manifest.json"));badBundle=readAll(assets.open("ota-fixtures/bad.zip.enc"));
            listener=new ServerSocket(0,6,InetAddress.getByName("127.0.0.1"));
            thread=new Thread(()->{while(!listener.isClosed())try(Socket peer=listener.accept()){serve(peer);}catch(IOException e){if(!listener.isClosed())System.out.println("OTA fixture socket: "+e.getClass().getSimpleName());}},"markora-ota-fixture-server");
            thread.setDaemon(true);thread.start();
        }
        OtaTransport.Response open(URI url)throws IOException{
            String path;
            if(url.equals(OtaTransport.MANIFEST_URI))path="/manifest";
            else if("github.com".equals(url.getHost()))path="/redirect";
            else if("release-assets.githubusercontent.com".equals(url.getHost()))path="/payload";
            else throw new IOException("unexpected fixture origin");
            Socket socket=new Socket();socket.connect(new InetSocketAddress("127.0.0.1",listener.getLocalPort()),10000);socket.setSoTimeout(10000);
            try{
                socket.getOutputStream().write(("GET "+path+" HTTP/1.1\r\nHost: fixture.local\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                socket.getOutputStream().flush();
                return OtaTransport.parseHttp(new BufferedInputStream(socket.getInputStream()),socket);
            }catch(IOException e){socket.close();throw e;}
        }
        private void serve(Socket peer)throws IOException{
            peer.setSoTimeout(10000);BufferedReader request=new BufferedReader(new InputStreamReader(peer.getInputStream(),StandardCharsets.US_ASCII));
            String line=request.readLine();if(line==null)return;
            String header;do{header=request.readLine();}while(header!=null&&!header.isEmpty());
            String path=line.split(" ")[1];OutputStream out=peer.getOutputStream();Mode selected=mode;
            if(path.equals("/redirect")){
                redirectRequests++;
                out.write(("HTTP/1.1 302 Found\r\nLocation: https://release-assets.githubusercontent.com/markora-qa/bundle.zip.enc?fixture=1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));out.flush();return;
            }
            byte[] payload;
            if(path.equals("/manifest")){manifestRequests++;payload=(selected==Mode.BAD?badManifest:goodManifest).clone();if(selected==Mode.TAMPER_MANIFEST)payload[payload.length/2]^=1;}
            else if(path.equals("/payload")){bundleRequests++;payload=(selected==Mode.BAD?badBundle:goodBundle).clone();if(selected==Mode.TAMPER_BUNDLE)payload[payload.length/2]^=1;}
            else throw new IOException("unexpected fixture path");
            out.write(("HTTP/1.1 200 OK\r\nContent-Length: "+payload.length+"\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            for(int i=0;i<payload.length;i+=8192){out.write(payload,i,Math.min(8192,payload.length-i));}out.flush();
        }
        @Override public void close()throws IOException{listener.close();}
    }
    private void collect(AccessibilityNodeInfo n,List<AccessibilityNodeInfo> all){
        if(n==null)return;all.add(n);for(int i=0;i<n.getChildCount();i++)collect(n.getChild(i),all);
    }
    private boolean tapSystemSave(){
        AccessibilityNodeInfo root=inst.getUiAutomation().getRootInActiveWindow();
        if(root==null||!String.valueOf(root.getPackageName()).contains("documentsui"))return false;
        List<AccessibilityNodeInfo> nodes=new ArrayList<>();collect(root,nodes);
        for(AccessibilityNodeInfo n:nodes){
            String id=String.valueOf(n.getViewIdResourceName()),t=String.valueOf(n.getText());
            if(n.isEnabled()&&n.isVisibleToUser()&&(id.endsWith(":id/action_menu_save")||t.equalsIgnoreCase("Save")||t.equalsIgnoreCase("Guardar"))){
                AccessibilityNodeInfo b=n;for(int i=0;i<3&&!b.isClickable()&&b.getParent()!=null;i++)b=b.getParent();
                if(b.performAction(AccessibilityNodeInfo.ACTION_CLICK))return true;
            }
        }
        return false;
    }
    private void createEditedDocument(ActivityScenario<MainActivity> s)throws Exception{
        waitFor(s,"!!document.querySelector('mk-root input[type=file][accept*=markdown]')");
        assertEquals("true",eval(s,"(()=>{const d=new DataTransfer();d.items.add(new File(['# QA original\\nTexto previo'], '"+NAME+".md',{type:'text/markdown'}));const input=document.querySelector('input[type=file][accept*=markdown]');input.files=d.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true})()"));
        waitFor(s,"document.body.innerText.includes('"+NAME+"')&&!!document.querySelector('.mk-mobile-switcher')");
        if(!"true".equals(eval(s,"Boolean(document.querySelector('.cm-content')?.isContentEditable)"))){
            tap(s,".mk-mobile-switcher button:first-child");
        }
        waitFor(s,"!!document.querySelector('.cm-content')&&document.querySelector('.cm-content').isContentEditable");
        tap(s,".cm-content");
        inst.sendStringSync("Edicion OTA verificada");
        waitFor(s,"document.querySelector('.cm-content')?.textContent.includes('Edicion OTA verificada')&&document.querySelector('.mk-statusbar')?.textContent.includes('Guardado localmente')");
    }
    private JSONObject readRow(ActivityScenario<MainActivity> s)throws Exception{
        eval(s,"window.__qaRows=null;(()=>{const req=indexedDB.open('markora-local-db');req.onsuccess=()=>{const db=req.result;const tr=db.transaction('documents','readonly');const all=tr.objectStore('documents').getAll();all.onsuccess=()=>window.__qaRows=all.result.filter(r=>r.title==='"+NAME+"');tr.oncomplete=()=>db.close();};return true})()");
        waitFor(s,"Array.isArray(window.__qaRows)");
        JSONArray rows=new JSONArray(eval(s,"window.__qaRows"));
        assertEquals("Exactly one synthetic document",1,rows.length());
        return rows.getJSONObject(0);
    }
    private void assertSameRow(JSONObject expected,JSONObject actual)throws Exception{
        for(String key:new String[]{"id","title","content","originalContent"})assertEquals(key,expected.getString(key),actual.getString(key));
        for(String key:new String[]{"createdAt","updatedAt","expiresAt"})assertEquals(key,expected.getLong(key),actual.getLong(key));
        assertEquals("Immutable 30-day expiry",30L*86400000L,actual.getLong("expiresAt")-actual.getLong("createdAt"));
    }
    private byte[] backup(ActivityScenario<MainActivity> s,JSONObject row)throws Exception{
        openSettings(s);tap(s,"[data-qa-backup-export]");
        long end=SystemClock.elapsedRealtime()+30000;boolean clicked=false;
        while(SystemClock.elapsedRealtime()<end){if(tapSystemSave()){clicked=true;break;}SystemClock.sleep(300);}
        assertTrue("Actual SAF Save tapped",clicked);
        waitFor(s,"document.body.innerText.includes('Copia guardada.')");
        AtomicReference<Uri> chosen=new AtomicReference<>();
        s.onActivity(a->chosen.set(OtaQaBackupProbe.take(a)));
        assertNotNull("Actual SAF document URI",chosen.get());
        byte[] bytes=readAll(inst.getTargetContext().getContentResolver().openInputStream(chosen.get()));
        JSONObject json=new JSONObject(new String(bytes,StandardCharsets.UTF_8));
        assertEquals("markora-notebook",json.getString("format"));
        assertEquals("dev.osmanjimenez.markora",json.getString("applicationId"));
        JSONArray docs=json.getJSONArray("documents");JSONObject match=null;
        for(int i=0;i<docs.length();i++)if(docs.getJSONObject(i).getString("id").equals(row.getString("id")))match=docs.getJSONObject(i);
        assertNotNull("Actual SAF backup contains exact document",match);assertSameRow(row,match);
        closeSettings(s);return bytes;
    }
    private void restoreAfterDelete(ActivityScenario<MainActivity> s,byte[] saved,JSONObject row)throws Exception{
        closeSettings(s);
        // Delete only the test document via the real sidebar and confirmation.
        if(!"true".equals(eval(s,"Array.from(document.querySelectorAll('.mk-doc-item')).some(e=>e.textContent.includes('"+NAME+"')&&e.getBoundingClientRect().width>0)")))
            tap(s,"button[aria-label='Mostrar u ocultar libreta lateral']");
        waitFor(s,"Array.from(document.querySelectorAll('.mk-doc-item')).some(e=>e.textContent.includes('"+NAME+"')&&e.getBoundingClientRect().width>0)");
        assertEquals("true",eval(s,"(()=>{const item=Array.from(document.querySelectorAll('.mk-doc-item')).find(e=>e.textContent.includes('"+NAME+"'));const b=item?.querySelector('button[aria-label=\\\"Eliminar documento\\\"]');if(!b)return false;b.setAttribute('data-qa-delete','true');return true})()"));
        tap(s,"[data-qa-delete]");
        waitFor(s,"!!document.querySelector('mk-confirm-dialog [role=alertdialog] .mk-btn-danger')");
        tap(s,"mk-confirm-dialog [role=alertdialog] .mk-btn-danger");
        waitFor(s,"!!document.querySelector('.mk-empty-stage')||!Array.from(document.querySelectorAll('.mk-doc-item')).some(e=>e.textContent.includes('"+NAME+"'))");
        // Actual exported bytes from system SAF are read through the test APK
        // provider probe and delivered to the real backup import input. Restore
        // is still explicitly confirmed via UI, not a direct IndexedDB write.
        openSettings(s);String encoded=Base64.encodeToString(saved,Base64.NO_WRAP);
        assertEquals("true",eval(s,"(()=>{const b=Uint8Array.from(atob('"+encoded+"'),c=>c.charCodeAt(0));const d=new DataTransfer();d.items.add(new File([b],'notebook.markora.json',{type:'application/json'}));const input=document.querySelector('[data-qa-backup-input]');input.files=d.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true})()"));
        waitFor(s,"!!document.querySelector('[data-qa-backup-restore]')");
        tap(s,"[data-qa-backup-restore]");
        waitFor(s,"document.body.innerText.includes('Restaurados: 1')");
        assertSameRow(row,readRow(s));
        closeSettings(s);
    }
    private void inspectCurrent(ActivityScenario<MainActivity> s,String version)throws Exception{
        // The status changes from pending to success after application-level
        // DB + DOM health and notifyAppReady; poll the actual native bridge.
        long end=SystemClock.elapsedRealtime()+60000;
        while(SystemClock.elapsedRealtime()<end){
            eval(s,"window.__otaCurrent=null;Capacitor.nativePromise('CapacitorUpdater','current',{}).then(v=>window.__otaCurrent=v);true");
            SystemClock.sleep(400);
            if("true".equals(eval(s,"Boolean(window.__otaCurrent?.bundle?.version?.includes("+JSONObject.quote(version)+")&&window.__otaCurrent?.bundle?.status==='success')")))return;
        }
        fail("Capgo current never acknowledged healthy signed bundle");
    }
    private void status(ActivityScenario<MainActivity> s)throws Exception{
        eval(s,"window.__otaStatus=null;Capacitor.nativePromise('PhotoLayraOta','status',{}).then(v=>window.__otaStatus=v);true");
        waitFor(s,"!!window.__otaStatus&&window.__otaStatus.enabled===true");
    }
    private String fixtureVersion(byte[] envelope)throws Exception{
        JSONObject data=new JSONObject(new String(envelope,StandardCharsets.UTF_8));
        byte[] payload=Base64.decode(data.getString("payload"),Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
        return new JSONObject(new String(payload,StandardCharsets.UTF_8)).getString("version");
    }
    @Test public void signedUpdatePersistsExactNotebookAndFailedBundleRollsBack()throws Exception{
        assertTrue("Fixture only",BuildConfig.PHOTOLAYRA_OTA_FIXTURE);
        assertEquals(PackageManager.PERMISSION_GRANTED,inst.getTargetContext().checkSelfPermission(Manifest.permission.INTERNET));
        long nativeCode=inst.getTargetContext().getPackageManager().getPackageInfo("dev.osmanjimenez.markora",0).getLongVersionCode();
        try(FixtureServer server=new FixtureServer();ActivityScenario<MainActivity> s=ActivityScenario.launch(MainActivity.class)){
            waitFor(s,"location.origin==='https://localhost'&&!!document.querySelector('.mk-empty-stage')");
            connectFixture(s,server);createEditedDocument(s);JSONObject row=readRow(s);
            assertTrue(row.getString("content").contains("Edicion OTA verificada"));
            assertEquals("# QA original\nTexto previo",row.getString("originalContent"));
            byte[] saved=backup(s,row);openSettings(s);
            server.mode=FixtureServer.Mode.TAMPER_MANIFEST;tap(s,"[data-ota-check]");
            waitFor(s,"!!document.querySelector('[data-ota-check]:not([disabled])')&&(document.body.innerText.includes('No se pudo verificar la actualización')||document.body.innerText.includes('No hay actualización compatible más reciente'))");
            status(s);assertEquals("true",eval(s,"window.__otaStatus.revision===0&&!window.__otaStatus.pending"));
            server.mode=FixtureServer.Mode.TAMPER_BUNDLE;tap(s,"[data-ota-check]");
            waitFor(s,"!!document.querySelector('[data-ota-download]:not([disabled])')");tap(s,"[data-ota-download]");
            waitFor(s,"document.body.innerText.includes('No se pudo validar la descarga')&&!!document.querySelector('[data-ota-check]:not([disabled])')");
            status(s);assertEquals("true",eval(s,"window.__otaStatus.revision===0&&!window.__otaStatus.pending"));
            server.mode=FixtureServer.Mode.GOOD;tap(s,"[data-ota-check]");
            waitFor(s,"!!document.querySelector('[data-ota-download]')");tap(s,"[data-ota-download]");
            waitFor(s,"!!document.querySelector('[data-ota-activate]')");
            status(s);assertEquals("true",eval(s,"window.__otaStatus.revision===1&&window.__otaStatus.pending&&!window.__otaStatus.activationRequested&&!document.querySelector('meta[name=markora-ota-fixture]')"));
            assertSameRow(row,readRow(s));
            tap(s,"[data-ota-activate]");
            waitFor(s,"document.querySelector('meta[name=markora-ota-fixture]')?.content==='good'&&location.origin==='https://localhost'&&!!document.querySelector('.mk-empty-stage,.mk-markdown-body,.cm-content')");
            inspectCurrent(s,fixtureVersion(server.goodManifest));assertSameRow(row,readRow(s));
            assertEquals("APK native version unchanged by web OTA",nativeCode,inst.getTargetContext().getPackageManager().getPackageInfo("dev.osmanjimenez.markora",0).getLongVersionCode());
            openSettings(s);waitFor(s,"document.body.innerText.includes('Versión web: '+"+JSONObject.quote(fixtureVersion(server.goodManifest))+")");closeSettings(s);
            restoreAfterDelete(s,saved,row);openSettings(s);connectFixture(s,server);
            server.mode=FixtureServer.Mode.BAD;tap(s,"[data-ota-check]");
            waitFor(s,"!!document.querySelector('[data-ota-download]')");tap(s,"[data-ota-download]");
            waitFor(s,"!!document.querySelector('[data-ota-activate]')");tap(s,"[data-ota-activate]");
            waitFor(s,"document.querySelector('meta[name=markora-ota-fixture]')?.content==='bad'&&location.origin==='https://localhost'");
            waitFor(s,"document.querySelector('meta[name=markora-ota-fixture]')?.content==='good'&&location.origin==='https://localhost'&&!!document.querySelector('.mk-markdown-body,.cm-content,.mk-empty-stage')");
            inspectCurrent(s,fixtureVersion(server.goodManifest));assertSameRow(row,readRow(s));
            openSettings(s);connectFixture(s,server);status(s);assertEquals("true",eval(s,"window.__otaStatus.revision===2&&!window.__otaStatus.pending"));
            server.mode=FixtureServer.Mode.GOOD;tap(s,"[data-ota-check]");
            waitFor(s,"!!document.querySelector('[data-ota-check]:not([disabled])')&&document.body.innerText.includes('No hay actualización compatible más reciente')");
            assertTrue("Actual streamed manifest, redirects and encrypted bundles",server.manifestRequests>=5&&server.redirectRequests>=3&&server.bundleRequests>=3);
            System.out.println("Markora OTA fixture: tamper rejected, actual signed update and rollback, exact backup restore, immutable expiry, replay rejected.");
        }
    }
}
