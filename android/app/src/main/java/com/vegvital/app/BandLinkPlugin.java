package com.vegvital.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * Reads live heart rate straight from a fitness band over Bluetooth LE, using the standard
 * Heart Rate service (0x180D) that many budget bands (e.g. Da Halo / Moyoung bands) expose next to
 * their own private protocol. Works while the band stays paired with its own app: Android lets two
 * apps share one Bluetooth link. Only heart rate and battery are read; nothing is written to the band.
 */
@CapacitorPlugin(
    name = "BandLink",
    permissions = {
        @Permission(alias = "ble", strings = { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT }),
        @Permission(alias = "bleOld", strings = { Manifest.permission.ACCESS_FINE_LOCATION }),
    }
)
public class BandLinkPlugin extends Plugin {
    private static final UUID HR_SERVICE = uuid16(0x180D);
    private static final UUID HR_MEASUREMENT = uuid16(0x2A37);
    private static final UUID BATTERY_SERVICE = uuid16(0x180F);
    private static final UUID BATTERY_LEVEL = uuid16(0x2A19);
    private static final UUID CCCD = uuid16(0x2902);
    // results channel the band broadcasts to every listening app (Da Halo / Moyoung bands):
    // FD DA 10 <len> 01 <type> <value, little-endian>; 02 = measurement finished
    private static final UUID RESULT_SERVICE = uuid16(0xFDDA);
    private static final UUID RESULT_CHAR = uuid16(0xFDD3);
    // second channel on the same service; the band answers its own app's history requests here
    private static final UUID DATA_CHAR = uuid16(0xFDD1);
    private final java.util.ArrayDeque<BluetoothGattDescriptor> cccdQueue = new java.util.ArrayDeque<>();
    // readings kept until the app collects them: events sent while the app is in the background
    // (e.g. while measuring in Da Halo) may never reach the web view
    private final java.util.ArrayList<JSObject> outbox = new java.util.ArrayList<>();
    private long lastHrKept = 0;

    private void keep(String kind, JSObject o) {
        synchronized (outbox) {
            o.put("kind", kind);
            outbox.add(o);
            if (outbox.size() > 600) outbox.remove(0);
        }
    }

    /** Readings received since the last call (heart rate at most every 30 s, every measurement result). */
    @PluginMethod
    public void drain(PluginCall call) {
        com.getcapacitor.JSArray a = new com.getcapacitor.JSArray();
        synchronized (outbox) { for (JSObject o : outbox) a.put(o); outbox.clear(); }
        JSObject r = new JSObject();
        r.put("items", a);
        r.put("connected", gatt != null);
        r.put("lastCheck", lastCheck);
        r.put("lastData", lastData);
        call.resolve(r);
    }

    // timed check: every N minutes reconnect if the link dropped and re-read the battery, so results
    // keep coming in while VegVital is in the background (as long as Android keeps the app alive)
    private long autoMs = 0, lastCheck = 0, lastData = 0;
    private String autoAddress;
    private final Runnable tick = new Runnable() {
        @SuppressLint("MissingPermission")
        @Override public void run() {
            if (autoMs <= 0) return;
            check();
            main.postDelayed(this, autoMs);
        }
    };

    @SuppressLint("MissingPermission")
    private void check() {
        lastCheck = System.currentTimeMillis();
        BluetoothAdapter a = adapter();
        if (a == null || !a.isEnabled() || getPermissionState(alias()) != PermissionState.GRANTED) return;
        if (gatt != null) { readBattery(gatt); return; }
        if (pending != null || scanCb != null) return;
        if (autoAddress == null || !BluetoothAdapter.checkBluetoothAddress(autoAddress)) return;
        candidates.clear();
        candidates.add(a.getRemoteDevice(autoAddress));
        tryNext();
    }

    /** Timed check every `minutes` (0 = off). `now: true` also checks straight away. */
    @PluginMethod
    public void setAuto(PluginCall call) {
        autoMs = Math.max(0, call.getInt("minutes", 0)) * 60000L;
        String ad = call.getString("address");
        if (ad != null) autoAddress = ad;
        main.removeCallbacks(tick);
        if (autoMs > 0) main.postDelayed(tick, autoMs);
        if (Boolean.TRUE.equals(call.getBoolean("now", false))) check();
        JSObject r = new JSObject();
        r.put("lastCheck", lastCheck);
        call.resolve(r);
    }
    private static final long SCAN_MS = 12000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private BluetoothGatt gatt;
    private PluginCall pending;          // the connect() call waiting for a band
    private final List<BluetoothDevice> candidates = new ArrayList<>();
    private BluetoothLeScanner scanner;
    private ScanCallback scanCb;
    private String wantAddress;

    private static UUID uuid16(int v) {
        return UUID.fromString(String.format("0000%04x-0000-1000-8000-00805f9b34fb", v));
    }

    private String alias() { return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? "ble" : "bleOld"; }

    private BluetoothAdapter adapter() {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m == null ? null : m.getAdapter();
    }

    @PluginMethod
    public void connect(PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(alias(), call, "permDone");
            return;
        }
        start(call);
    }

    @PermissionCallback
    private void permDone(PluginCall call) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) start(call);
        else call.reject("Bluetooth permission not allowed", "PERMISSION");
    }

    @SuppressLint("MissingPermission")
    private void start(PluginCall call) {
        BluetoothAdapter a = adapter();
        if (a == null) { call.reject("This phone has no Bluetooth", "NO_BT"); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth is off. Turn it on and try again", "BT_OFF"); return; }
        closeGatt();
        stopScan();
        if (pending != null) pending.reject("Replaced by a new connect", "REPLACED");
        pending = call;
        call.setKeepAlive(true);
        wantAddress = call.getString("address");
        candidates.clear();

        // 1) the remembered band
        if (wantAddress != null && BluetoothAdapter.checkBluetoothAddress(wantAddress)) {
            candidates.add(a.getRemoteDevice(wantAddress));
        }
        // 2) devices already connected by another app (the band's own app holds the link)
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        for (BluetoothDevice d : m.getConnectedDevices(BluetoothProfile.GATT)) addCandidate(d);
        // 3) paired devices that are low-energy
        for (BluetoothDevice d : a.getBondedDevices()) {
            if (d.getType() == BluetoothDevice.DEVICE_TYPE_LE || d.getType() == BluetoothDevice.DEVICE_TYPE_DUAL) addCandidate(d);
        }
        if (!candidates.isEmpty()) tryNext();
        else scan();
    }

    private void addCandidate(BluetoothDevice d) {
        for (BluetoothDevice c : candidates) if (c.getAddress().equals(d.getAddress())) return;
        candidates.add(d);
    }

    /** Nothing known yet: look for any band advertising the Heart Rate service. */
    @SuppressLint("MissingPermission")
    private void scan() {
        BluetoothAdapter a = adapter();
        scanner = a == null ? null : a.getBluetoothLeScanner();
        if (scanner == null) { fail("Bluetooth scan is not available", "NO_SCAN"); return; }
        state("scanning", null);
        scanCb = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                BluetoothDevice d = r.getDevice();
                stopScan();
                candidates.add(d);
                tryNext();
            }
            @Override public void onScanFailed(int code) { stopScan(); fail("Bluetooth scan failed (" + code + ")", "SCAN_FAILED"); }
        };
        List<ScanFilter> f = Collections.singletonList(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(HR_SERVICE)).build());
        scanner.startScan(f, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), scanCb);
        main.postDelayed(() -> {
            if (scanCb != null) { stopScan(); fail("No band found. Keep the band close and its Bluetooth on", "NOT_FOUND"); }
        }, SCAN_MS);
    }

    @SuppressLint("MissingPermission")
    private void stopScan() {
        if (scanner != null && scanCb != null) {
            try { scanner.stopScan(scanCb); } catch (Exception ignored) { }
        }
        scanCb = null;
    }

    /** Connect to the next candidate and keep it only if it has the Heart Rate service. */
    @SuppressLint("MissingPermission")
    private void tryNext() {
        if (candidates.isEmpty()) {
            if (scanCb == null && pending != null && gatt == null) scan();
            return;
        }
        BluetoothDevice d = candidates.remove(0);
        state("connecting", d);
        gatt = d.connectGatt(getContext(), false, callback, BluetoothDevice.TRANSPORT_LE);
        // a device that never answers must not block the others
        final BluetoothGatt g = gatt;
        main.postDelayed(() -> { if (gatt == g && pending != null) { closeGatt(); tryNext(); } }, 10000);
    }

    private final BluetoothGattCallback callback = new BluetoothGattCallback() {
        @SuppressLint("MissingPermission")
        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int newState) {
            if (newState == BluetoothProfile.STATE_CONNECTED) {
                g.discoverServices();
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                g.close();
                if (g != gatt) return;
                gatt = null;
                if (pending != null) main.post(() -> tryNext());
                else state("disconnected", g.getDevice());
            }
        }

        @SuppressLint("MissingPermission")
        @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
            BluetoothGattService hr = g.getService(HR_SERVICE);
            BluetoothGattCharacteristic m = hr == null ? null : hr.getCharacteristic(HR_MEASUREMENT);
            if (m == null) {   // not a heart-rate band: try the next device
                main.post(() -> { if (g == gatt) { closeGatt(); tryNext(); } });
                return;
            }
            cccdQueue.clear();
            subscribe(g, m);
            BluetoothGattService rs = g.getService(RESULT_SERVICE);
            BluetoothGattCharacteristic rc = rs == null ? null : rs.getCharacteristic(RESULT_CHAR);
            if (rc != null) subscribe(g, rc);
            BluetoothGattCharacteristic dc = rs == null ? null : rs.getCharacteristic(DATA_CHAR);
            if (dc != null) subscribe(g, dc);
            nextCccd(g);
            if (pending != null) {
                JSObject r = info(g.getDevice());
                PluginCall c = pending;
                pending = null;
                c.setKeepAlive(false);
                c.resolve(r);
            }
            state("connected", g.getDevice());
        }

        @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) { nextCccd(g); }

        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            if (BATTERY_LEVEL.equals(c.getUuid()) && status == BluetoothGatt.GATT_SUCCESS && c.getValue() != null && c.getValue().length > 0) {
                JSObject o = new JSObject();
                o.put("battery", c.getValue()[0] & 0xff);
                notifyListeners("battery", o);
            }
        }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            if (RESULT_CHAR.equals(c.getUuid())) { byte[] rv = c.getValue(); if (!history(rv)) result(rv); return; }
            if (DATA_CHAR.equals(c.getUuid())) return;
            if (!HR_MEASUREMENT.equals(c.getUuid())) return;
            byte[] v = c.getValue();
            if (v == null || v.length < 2) return;
            int bpm = (v[0] & 0x01) != 0 && v.length >= 3 ? ((v[1] & 0xff) | ((v[2] & 0xff) << 8)) : (v[1] & 0xff);
            if (bpm <= 0) return;   // 0 = band not measuring right now
            JSObject o = new JSObject();
            long now = System.currentTimeMillis();
            lastData = now;
            o.put("bpm", bpm);
            o.put("at", now);
            if (now - lastHrKept >= 30000) {
                lastHrKept = now;
                JSObject k = new JSObject();
                k.put("bpm", bpm);
                k.put("at", now);
                keep("heartRate", k);
            }
            notifyListeners("heartRate", o);
        }
    };

    @SuppressLint("MissingPermission")
    private void subscribe(BluetoothGatt g, BluetoothGattCharacteristic c) {
        g.setCharacteristicNotification(c, true);
        BluetoothGattDescriptor d = c.getDescriptor(CCCD);
        if (d != null) cccdQueue.add(d);
    }

    /** Descriptor writes must go one at a time; the battery is read after the last one. */
    @SuppressLint("MissingPermission")
    private void nextCccd(BluetoothGatt g) {
        while (!cccdQueue.isEmpty()) {
            BluetoothGattDescriptor d = cccdQueue.poll();
            d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            if (g.writeDescriptor(d)) return;
        }
        readBattery(g);
    }

    /**
     * The band's stored history (sleep stages, timed heart rate / HRV / SpO2 / stress, measurement
     * lists). The band answers its own app's sync on the shared results channel, so every such
     * packet that arrives while VegVital is connected is passed on as raw bytes and decoded in the app.
     */
    private boolean history(byte[] v) {
        if (v == null || v.length < 7) return false;
        if ((v[0] & 0xff) != 0xFD || (v[1] & 0xff) != 0xDA || (v[2] & 0xff) != 0x10) return false;
        int kind = v[4] & 0xff;
        if (kind != 0x02 && kind != 0x07) return false;
        StringBuilder b = new StringBuilder();
        for (byte x : v) b.append(String.format("%02X", x & 0xff));
        long at = System.currentTimeMillis();
        lastData = at;
        JSObject o = new JSObject();
        o.put("hex", b.toString());
        o.put("at", at);
        JSObject k = new JSObject();
        k.put("hex", b.toString());
        k.put("at", at);
        keep("raw", k);
        notifyListeners("raw", o);
        return true;
    }

    /** A measurement result from the band: FD DA 10 len 01 type value(LE). */
    private void result(byte[] v) {
        if (v == null || v.length < 7) return;
        if ((v[0] & 0xff) != 0xFD || (v[1] & 0xff) != 0xDA || (v[2] & 0xff) != 0x10) return;
        int len = Math.min(v[3] & 0xff, v.length);
        if ((v[4] & 0xff) != 0x01 || len < 7) return;
        int type = v[5] & 0xff;
        long value = 0;
        for (int i = len - 1; i >= 6; i--) value = (value << 8) | (v[i] & 0xff);
        StringBuilder raw = new StringBuilder();
        for (int i = 0; i < v.length; i++) raw.append(String.format("%02X", v[i] & 0xff));
        JSObject o = new JSObject();
        o.put("type", type);
        o.put("value", value);
        o.put("raw", raw.toString());
        long at = System.currentTimeMillis();
        lastData = at;
        o.put("at", at);
        JSObject k = new JSObject();
        k.put("type", type);
        k.put("value", value);
        k.put("at", at);
        keep("reading", k);
        notifyListeners("reading", o);
    }

    @SuppressLint("MissingPermission")
    private void readBattery(BluetoothGatt g) {
        BluetoothGattService s = g.getService(BATTERY_SERVICE);
        BluetoothGattCharacteristic c = s == null ? null : s.getCharacteristic(BATTERY_LEVEL);
        if (c != null) g.readCharacteristic(c);
    }

    @SuppressLint("MissingPermission")
    private JSObject info(BluetoothDevice d) {
        JSObject o = new JSObject();
        if (d == null) return o;
        o.put("address", d.getAddress());
        String n = null;
        try { n = d.getName(); } catch (SecurityException ignored) { }
        o.put("name", n);
        return o;
    }

    private void state(String s, BluetoothDevice d) {
        JSObject o = info(d);
        o.put("state", s);
        notifyListeners("state", o);
    }

    private void fail(String msg, String code) {
        if (pending != null) {
            PluginCall c = pending;
            pending = null;
            c.setKeepAlive(false);
            c.reject(msg, code);
        }
        state("disconnected", null);
    }

    @SuppressLint("MissingPermission")
    private void closeGatt() {
        if (gatt != null) {
            BluetoothGatt g = gatt;
            gatt = null;
            try { g.disconnect(); g.close(); } catch (Exception ignored) { }
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        stopScan();
        candidates.clear();
        if (pending != null) { pending.setKeepAlive(false); pending.reject("Stopped", "STOPPED"); pending = null; }
        closeGatt();
        state("disconnected", null);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        autoMs = 0;
        main.removeCallbacks(tick);
        stopScan();
        closeGatt();
    }
}
