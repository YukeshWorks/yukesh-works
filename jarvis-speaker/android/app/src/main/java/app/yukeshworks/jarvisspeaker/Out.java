package app.yukeshworks.jarvisspeaker;
import android.media.*; import android.os.Process; import jspk.*;
/** Feeds the phone's speaker and works out when each sample is really heard. */
final class Out extends Thread {
  final Speaker sp; final int usage; volatile boolean run = true; volatile double lag; volatile String how = "waiting";
  Out(Speaker sp, int usage) { super("jspk-out"); this.sp = sp; this.usage = usage; }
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
      t.play(); int n = rate / 100; short[] b = new short[n]; long written = 0; double m = Double.NaN, born = J.now(), last = 0; int odd = 0; AudioTimestamp ts = new AudioTimestamp();
      while (run) {
        double now = J.now();
        if (now - last > (Double.isNaN(m) ? 20 : 150)) { last = now; double x = Double.NaN;
          if (t.getTimestamp(ts) && ts.framePosition > 0 && Math.abs(ts.nanoTime / 1e6 - now) < 2000) { x = ts.nanoTime / 1e6 - ts.framePosition * 1000.0 / rate; how = "exact"; }
          else if (now - born > 1500) { long h = t.getPlaybackHeadPosition() & 0xffffffffL; x = now - h * 1000.0 / rate + 60; how = "estimate"; }
          if (!Double.isNaN(x)) { if (Double.isNaN(m)) m = x; else if (Math.abs(x - m) > 15) { if (++odd >= 3) { m = x; odd = 0; } } else { odd = 0; m += (x - m) * .08; } } }
        if (Double.isNaN(m)) java.util.Arrays.fill(b, (short) 0); else { double heard = m + written * 1000.0 / rate; lag = heard - now; sp.render(b, n, rate, heard); }
        int w = t.write(b, 0, n); if (w < 0) throw new IllegalStateException("sound " + w); written += w;
      }
    } finally { try { t.pause(); t.flush(); } catch (Exception e) { } t.release(); }
  }
}
