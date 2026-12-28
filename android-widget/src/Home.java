package app.apna.pihu.demo;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowInsets;
import android.view.View;
import java.io.*;

public final class Home extends Activity {
    private WebView browser;
    private static final String ROOT="https://apna.invalid/";
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        browser=new WebView(this);
        browser.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){
          @SuppressWarnings("deprecation") public WindowInsets onApplyWindowInsets(View view,WindowInsets insets){
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets; }
        });
        setContentView(browser);
        WebSettings settings=browser.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        browser.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !ROOT.equals(r.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String path=r.getUrl().getPath();
                if(r.getUrl().toString().startsWith(ROOT) && path!=null && !path.contains("..")){
                    if(path.equals("/"))path="/index.html";
                    String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(path.substring(path.lastIndexOf('.')+1));
                    if(path.endsWith(".js")) type="application/javascript";
                    if(path.endsWith(".woff2")) type="font/woff2";
                    if(path.endsWith(".svg")) type="image/svg+xml";
                    try {
                        return new WebResourceResponse(type==null?"application/octet-stream":type,null,
                            getAssets().open("demo"+path));
                    }catch(IOException missing){ /* No remote API in this build. */ }
                }
                return new WebResourceResponse("application/json","UTF-8",503,"Offline",null,
                    new ByteArrayInputStream("{}".getBytes()));
            }
        });
        browser.addJavascriptInterface(new Object(){
            @JavascriptInterface public void show(String scene,String locale,String state){
                if(scene==null || !scene.matches("apna-scene-(sharma|chatterjee|iyer)") ||
                   locale==null || !locale.matches("[a-z]{2}-IN"))return;
                getSharedPreferences("perch",0).edit().putString("scene",scene).putString("locale",locale)
                    .putBoolean("new","new".equals(state)).apply();
                Perch.render(Home.this);
            }
        },"ApnaWidget");
        browser.loadUrl(ROOT+(Perch.OPEN.equals(getIntent().getAction())?"#pihu":""));
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if(Perch.OPEN.equals(intent.getAction()))
            browser.evaluateJavascript("window.dispatchEvent(new Event('apna-widget'))",null);
    }
    @Override protected void onDestroy(){
        browser.removeJavascriptInterface("ApnaWidget");
        browser.destroy();
        super.onDestroy();
    }
}
