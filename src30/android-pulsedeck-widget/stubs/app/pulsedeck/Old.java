package app.pulsedeck;
// Only the shapes of the older classes that already live in the app's first dex file. Used to compile, never packed.
import android.content.Context;
import android.content.ComponentName;
final class Stats { int battery, ram, storage; long memoryUsed, memoryTotal, diskAvailable; String network, temperature, thermal; boolean saver, plugged; Stats(Context c) { } static String gib(long b) { return null; } }
final class MotionScene { static boolean requested(Context c) { return false; } static void toggle(Context c) { } }
final class Widget { static ComponentName component(Context c) { return null; } static int refresh(Context c) { return 0; } }
final class SideHub extends android.app.Activity { }
final class DeviceTools extends android.app.Activity { }
