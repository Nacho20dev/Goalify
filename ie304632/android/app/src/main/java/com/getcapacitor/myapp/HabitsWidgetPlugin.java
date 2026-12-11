package com.getcapacitor.myapp;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

@CapacitorPlugin(name = "HabitsWidget")
public class HabitsWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidget(PluginCall call) {
        JSArray activities = call.getArray("activities");
        if (activities == null) {
            call.reject("La lista de actividades del widget no es válida.");
            return;
        }
        HabitsWidgetProvider.saveActivities(getContext(), activities.toString());
        call.resolve();
    }

    @PluginMethod
    public void consumeActions(PluginCall call) {
        String saved = getContext()
            .getSharedPreferences(HabitsWidgetProvider.PREFERENCES, android.content.Context.MODE_PRIVATE)
            .getString(HabitsWidgetProvider.ACTIONS_KEY, "[]");
        try {
            JSArray actions = new JSArray(saved);
            getContext()
                .getSharedPreferences(
                    HabitsWidgetProvider.PREFERENCES,
                    android.content.Context.MODE_PRIVATE
                )
                .edit()
                .putString(HabitsWidgetProvider.ACTIONS_KEY, "[]")
                .commit();
            JSObject result = new JSObject();
            result.put("actions", actions);
            call.resolve(result);
        } catch (JSONException exception) {
            call.reject("No se pudieron leer las acciones del widget.", exception);
        }
    }
}
