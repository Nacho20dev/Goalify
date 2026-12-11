package com.getcapacitor.myapp;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public class HabitsWidgetProvider extends AppWidgetProvider {

    static final String PREFERENCES = "habits_widget";
    static final String ACTIVITIES_KEY = "activities";
    static final String ACTIONS_KEY = "pending_actions";
    static final String ACTION_COMPLETE = "com.getcapacitor.myapp.WIDGET_COMPLETE";
    static final String ACTION_OPEN = "com.getcapacitor.myapp.WIDGET_OPEN";
    private static final int MAX_ROWS = 4;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            manager.updateAppWidget(appWidgetId, createViews(context));
        }
    }

    static void saveActivities(Context context, String activitiesJson) {
        context
            .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .edit()
            .putString(ACTIVITIES_KEY, activitiesJson)
            .apply();
        refreshWidgets(context);
    }

    static void refreshWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, HabitsWidgetProvider.class));
        for (int id : ids) {
            manager.updateAppWidget(id, createViews(context));
        }
    }

    private static RemoteViews createViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_habits);
        views.setOnClickPendingIntent(R.id.widget_root, openPendingIntent(context));
        views.removeAllViews(R.id.widget_activity_list);

        String saved = context
            .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(ACTIVITIES_KEY, "[]");
        int pendingCount = 0;
        int shown = 0;
        try {
            JSONArray activities = new JSONArray(saved);
            for (int i = 0; i < activities.length(); i++) {
                JSONObject activity = activities.optJSONObject(i);
                if (activity == null || !activity.optBoolean("isDue")) {
                    continue;
                }
                int remaining = Math.max(0, activity.optInt("remaining"));
                if (remaining == 0) {
                    continue;
                }
                pendingCount++;
                if (shown >= MAX_ROWS) {
                    continue;
                }

                String activityId = activity.optString("id");
                RemoteViews row = new RemoteViews(
                    context.getPackageName(),
                    R.layout.widget_habit_row
                );
                row.setTextViewText(R.id.widget_habit_name, activity.optString("title"));
                row.setTextViewText(
                    R.id.widget_habit_remaining,
                    "Restan " + remaining + (remaining == 1 ? " repetición" : " repeticiones")
                );
                row.setOnClickPendingIntent(
                    R.id.widget_habit_complete,
                    completePendingIntent(context, activityId)
                );
                views.addView(R.id.widget_activity_list, row);
                shown++;
            }
        } catch (JSONException exception) {
            views.setTextViewText(R.id.widget_empty, "Abre la app para actualizar el widget.");
            views.setViewVisibility(R.id.widget_empty, android.view.View.VISIBLE);
            views.setViewVisibility(R.id.widget_activity_list, android.view.View.GONE);
            views.setTextViewText(R.id.widget_summary, "No se pudieron leer las actividades");
            return views;
        }

        views.setTextViewText(
            R.id.widget_summary,
            pendingCount == 0
                ? "No hay actividades pendientes"
                : pendingCount + (pendingCount == 1 ? " actividad pendiente" : " actividades pendientes")
        );
        views.setViewVisibility(
            R.id.widget_empty,
            pendingCount == 0 ? android.view.View.VISIBLE : android.view.View.GONE
        );
        views.setTextViewText(
            R.id.widget_empty,
            pendingCount == 0 ? "¡Todo al día! Toca aquí para abrir la app." : ""
        );
        views.setViewVisibility(
            R.id.widget_activity_list,
            pendingCount == 0 ? android.view.View.GONE : android.view.View.VISIBLE
        );
        views.setTextViewText(
            R.id.widget_footer,
            pendingCount > MAX_ROWS
                ? "Mostrando " + MAX_ROWS + " · toca para ver todas"
                : "Toca ✓ para completar · Goalify"
        );
        return views;
    }

    private static PendingIntent completePendingIntent(Context context, String activityId) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(ACTION_COMPLETE);
        intent.setData(Uri.parse("habits-widget://complete/" + Uri.encode(activityId)));
        intent.putExtra("activityId", activityId);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(
            context,
            activityId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent openPendingIntent(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(ACTION_OPEN);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    static void completeActivity(Context context, String activityId) {
        if (activityId == null || activityId.isEmpty()) {
            return;
        }
        android.content.SharedPreferences preferences = context.getSharedPreferences(
            PREFERENCES,
            Context.MODE_PRIVATE
        );
        try {
            JSONArray activities = new JSONArray(preferences.getString(ACTIVITIES_KEY, "[]"));
            String periodStart = null;
            boolean changed = false;
            for (int i = 0; i < activities.length(); i++) {
                JSONObject activity = activities.optJSONObject(i);
                if (
                    activity != null &&
                    activityId.equals(activity.optString("id")) &&
                    activity.optBoolean("isDue") &&
                    activity.optInt("remaining") > 0
                ) {
                    periodStart = activity.optString("periodStart");
                    int remaining = activity.optInt("remaining") - 1;
                    activity.put("remaining", remaining);
                    activity.put(
                        "completedCount",
                        activity.optInt("completedCount") + 1
                    );
                    changed = true;
                    break;
                }
            }
            if (!changed) {
                return;
            }

            JSONArray actions = new JSONArray(
                preferences.getString(ACTIONS_KEY, "[]")
            );
            JSONObject action = new JSONObject();
            action.put("activityId", activityId);
            action.put("periodStart", periodStart);
            actions.put(action);
            preferences
                .edit()
                .putString(ACTIVITIES_KEY, activities.toString())
                .putString(ACTIONS_KEY, actions.toString())
                .apply();
            refreshWidgets(context);
        } catch (JSONException exception) {
            android.util.Log.e("HabitsWidget", "Could not update widget activity", exception);
        }
    }
}
