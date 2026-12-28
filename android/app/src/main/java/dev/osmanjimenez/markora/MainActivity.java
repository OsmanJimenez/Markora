package dev.osmanjimenez.markora;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(MarkoraDocumentPlugin.class);
        if (BuildConfig.PHOTOLAYRA_OTA_ENABLED) {
            try {
                Class<? extends Plugin> ota = Class.forName(
                    "dev.osmanjimenez.markora.ota.PhotoLayraOtaPlugin"
                ).asSubclass(Plugin.class);
                registerPlugin(ota);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException("Enabled Markora OTA plugin missing", e);
            }
        }
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
