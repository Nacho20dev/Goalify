package com.getcapacitor.myapp;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HabitsWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String action = intent.getAction();
        if (HabitsWidgetProvider.ACTION_COMPLETE.equals(action)) {
            HabitsWidgetProvider.completeActivity(
                this,
                intent.getStringExtra("activityId")
            );
            HabitsWidgetProvider.refreshWidgets(this);
        }
        if (
            HabitsWidgetProvider.ACTION_COMPLETE.equals(action) ||
            HabitsWidgetProvider.ACTION_OPEN.equals(action)
        ) {
            getBridge().triggerWindowJSEvent("habitsWidgetAction");
        }
    }
}
