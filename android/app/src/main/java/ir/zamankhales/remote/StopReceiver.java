package ir.zamankhales.remote;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** دکمه‌های روی نوتیف (قطع، شروع، استراحت، ...): کار را به سرویس می‌دهد. */
public class StopReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent in) {
        Intent s = new Intent(ctx, PollService.class);
        s.setAction(PollService.ACTION_DO);
        s.putExtra("item", in.getLongExtra("item", -1));
        s.putExtra("gen", in.getLongExtra("gen", -1));
        s.putExtra("act", in.getStringExtra("act"));
        ctx.startForegroundService(s);
    }
}
