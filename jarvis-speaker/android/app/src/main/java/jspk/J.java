package jspk;
import java.util.regex.*;
/** The few JSON reads the messages need. */
public final class J {
  public static Double num(String s, String k) { Matcher m = Pattern.compile("\"" + k + "\"\\s*:\\s*(-?[0-9.]+(?:[eE][-+]?[0-9]+)?)").matcher(s); return m.find() ? Double.valueOf(m.group(1)) : null; }
  public static String str(String s, String k) { Matcher m = Pattern.compile("\"" + k + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(s); return m.find() ? m.group(1).replace("\\\"", "\"").replace("\\\\", "\\") : null; }
  public static boolean yes(String s, String k) { return Pattern.compile("\"" + k + "\"\\s*:\\s*true").matcher(s).find(); }
  public static String q(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ") + "\""; }
  public static double now() { return System.nanoTime() / 1e6; }
}
