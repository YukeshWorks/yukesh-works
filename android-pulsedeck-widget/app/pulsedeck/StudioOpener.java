package app.pulsedeck;

import android.content.Context;
import android.content.Intent;

final class StudioOpener implements Runnable {
    private final Context c;
    StudioOpener(Context c) { this.c = c; }
    @Override public void run() { c.startActivity(new Intent(c, WidgetStudio.class)); }
}
