package app.yukeshworks.jarvisspeaker;
import android.media.*; import android.os.Process; import jspk.*;
/** Feeds the phone's speaker and works out when each sample is really heard. */
final class Out extends Thread {
  final Speaker sp; final int usage; volatile boolean run = true; volatile double lag; volatile String how = "waiting"; volatile int hiccups; volatile OutClock clock; final AudioManager am; final Moved moved; interface Moved { void to(int type); }
  Out(Speaker sp, int usage, AudioManager am, Moved moved) { super("jspk-out"); this.am = am; this.moved = moved; this.sp = sp; this.usage = usage; }
  @Override public void run() {
    Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO);
    while (run) try { play(); } catch (Throwable e) { try { Thread.sleep(500); } catch (InterruptedException x) { } }
  }
  void play() {
    int rate = AudioTrack.getNativeOutputSampleRate(AudioManager.STREAM_MUSIC); if (rate < 8000 || rate > 96000) rate = 48000;
    int min = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
    AudioTrack t = new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
      .setAudioFormat(new AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
      .setBufferSizeInBytes(Math.max(min * 2, rate / 10 * 2)).setTransferMode(AudioTrack.MODE_STREAM).build();
    try {
      t.play(); int n = rate / 100; short[] b = new short[n]; long written = 0; double born = J.now(), last = 0; OutClock c = new OutClock(); AudioTimestamp ts = new AudioTimestamp(); int gaps = 0, route = -1; boolean call = false; clock = c;
      while (run) {
        double now = J.now();
        if (now - last > (c.ready() ? OutClock.EVERY : 20)) { last = now; call = am.getMode() != AudioManager.MODE_NORMAL; int g = t.getUnderrunCount(); if (g != gaps) { gaps = g; hiccups++; last = 0; }
          AudioDeviceInfo dev = t.getRoutedDevice(); if (dev != null && dev.getId() != route) { if (route != -1) { c.reset(); born = now; } route = dev.getId(); moved.to(dev.getType()); }   // earbuds or a Bluetooth speaker came or went
          if (t.getTimestamp(ts) && ts.framePosition > 0 && Math.abs(ts.nanoTime / 1e6 - now) < 500) { c.read(ts.nanoTime / 1e6 - ts.framePosition * 1000.0 / rate); how = "exact"; }
          else if (!"exact".equals(how) && now - born > 1500) { long h = t.getPlaybackHeadPosition() & 0xffffffffL; c.read(now - h * 1000.0 / rate + 60); how = "estimate"; } }
        if (!c.ready() || call) java.util.Arrays.fill(b, (short) 0); else { double heard = c.heard(written, rate); lag = heard - now; sp.render(b, n, rate, heard); }
        int w = t.write(b, 0, n); if (w < 0) throw new IllegalStateException("sound " + w); written += w;
      }
    } finally { try { t.pause(); t.flush(); } catch (Exception e) { } t.release(); }
  }
}
