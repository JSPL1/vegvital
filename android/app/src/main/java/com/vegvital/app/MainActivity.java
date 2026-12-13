package com.vegvital.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BandLinkPlugin.class);
        super.onCreate(savedInstanceState);
        applyTextZoom();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyTextZoom(); // the user may have changed the system font size while away
    }

    /**
     * The web view follows the system font size. Very large sizes (130%+) push text out of the
     * compact cards, so app text follows it up to 115% (and any size below 100%).
     */
    private void applyTextZoom() {
        try {
            float scale = getResources().getConfiguration().fontScale;
            int zoom = Math.round(Math.min(scale, 1.15f) * 100);
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().getSettings().setTextZoom(zoom);
            }
        } catch (Exception ignored) {
            // keep the default zoom
        }
    }
}
