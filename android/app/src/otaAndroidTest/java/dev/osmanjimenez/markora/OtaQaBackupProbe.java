package dev.osmanjimenez.markora;

import android.net.Uri;

/** Only the instrumented test consumes the actual SAF-selected URI. */
public final class OtaQaBackupProbe {
    private OtaQaBackupProbe(){}
    public static Uri take(MainActivity activity){
        if(!BuildConfig.PHOTOLAYRA_OTA_FIXTURE)throw new SecurityException("QA backup fixture disabled");
        MarkoraDocumentPlugin plugin=(MarkoraDocumentPlugin)activity.getBridge().getPlugin("MarkoraDocument").getInstance();
        return plugin.consumeFixtureDocument();
    }
}
