package app.yukeshworks.jarvisspeaker;
import android.media.*; import java.util.*; import jspk.*;
/** The microphone, only while matching. Nothing is saved. */
final class Mic {
  interface Piece { void got(Frame f); }
  @SuppressWarnings("MissingPermission")
  static void listen(AudioManager am, double until, Piece w) {
    int R = 48000, n = 2400, min = AudioRecord.getMinBufferSize(R, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
    int src = "true".equals(am.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED)) ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.VOICE_RECOGNITION;
    AudioRecord r = new AudioRecord(src, R, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, R));
    try { r.startRecording(); long f = 0; AudioTimestamp ts = new AudioTimestamp(); double at = Double.NaN;
      while (J.now() < until) { short[] b = new short[n]; int g = 0; while (g < n) { int k = r.read(b, g, n - g); if (k <= 0) return; g += k; }
        double x = r.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC) == AudioRecord.SUCCESS ? ts.nanoTime / 1e6 + (f - ts.framePosition) * 1000.0 / R : J.now() - 50; at = Double.isNaN(at) || Math.abs(x - at) > 40 ? x : at + (x - at) * .05; w.got(new Frame(at, R, 0, b)); at += 50; f += n; }
    } finally { r.release(); }
  }
}
