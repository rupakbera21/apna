package app.apna.pihu.demo;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public final class Perch extends AppWidgetProvider {
    static final String OPEN = "app.apna.pihu.demo.OPEN";
    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        render(c);
    }
    static void render(Context c) {
        SharedPreferences p = c.getSharedPreferences("perch", 0);
        RemoteViews view = new RemoteViews(c.getPackageName(), R.layout.perch);
        String scene = p.getString("scene", "");
        int art = "apna-scene-iyer".equals(scene) ? R.drawable.iyer :
            "apna-scene-chatterjee".equals(scene) ? R.drawable.chatterjee : R.drawable.sharma;
        view.setImageViewResource(R.id.bird, art);
        view.setContentDescription(R.id.bird, "Pihu · " + label(p.getString("locale","en-IN"), p.getBoolean("new",false)));
        Intent intent = new Intent(c, Home.class).setAction(OPEN);
        view.setOnClickPendingIntent(R.id.card, PendingIntent.getActivity(c, 0, intent, PendingIntent.FLAG_IMMUTABLE));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c,Perch.class),view);
    }
    private static String label(String locale, boolean fresh) {
        switch(locale) {
            case "hi-IN": return fresh?"घर की नई ख़बर":"पीहू से पूछें";
            case "bn-IN": return fresh?"বাড়ির নতুন খবর":"পিহুকে জিজ্ঞেস করুন";
            case "ta-IN": return fresh?"வீட்டுச் செய்தி":"பிஹுவிடம் கேளுங்கள்";
            case "kn-IN": return fresh?"ಮನೆಯ ಸುದ್ದಿ":"ಪಿಹುವನ್ನು ಕೇಳಿ";
            case "te-IN": return fresh?"ఇంటి వార్త":"పిహును అడగండి";
            case "ml-IN": return fresh?"വീട്ടിലെ വാർത്ത":"പിഹുവിനോട് ചോദിക്കൂ";
            case "gu-IN": return fresh?"ઘરના સમાચાર":"પિહુને પૂછો";
            case "mr-IN": return fresh?"घरची बातमी":"पिहूला विचारा";
            case "or-IN": return fresh?"ଘରର ଖବର":"ପିହୁକୁ ପଚାରନ୍ତୁ";
            case "pa-IN": return fresh?"ਘਰ ਦੀ ਖ਼ਬਰ":"ਪੀਹੂ ਨੂੰ ਪੁੱਛੋ";
            default: return fresh?"News from home":"Ask Pihu";
        }
    }
}
