package com.alwaqzastore.app;

import android.app.Activity;
import android.content.Intent;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    private static final String TAG = "NativeGoogleAuth";

    private String resolveWebClientId(String webClientId) {
        String resolvedClientId = webClientId != null ? webClientId.trim() : "";
        if (resolvedClientId.isEmpty()) {
            int resId = getContext().getResources().getIdentifier(
                "default_web_client_id",
                "string",
                getContext().getPackageName()
            );
            if (resId != 0) {
                resolvedClientId = getContext().getString(resId).trim();
            }
        }
        return resolvedClientId;
    }

    private GoogleSignInClient buildClient(Activity activity, String webClientId) {
        String resolvedClientId = resolveWebClientId(webClientId);

        GoogleSignInOptions.Builder builder = new GoogleSignInOptions.Builder(
            GoogleSignInOptions.DEFAULT_SIGN_IN
        )
            .requestEmail()
            .requestProfile();

        if (!resolvedClientId.isEmpty()) {
            builder.requestIdToken(resolvedClientId);
        } else {
            Log.e(TAG, "Web Client ID is empty! ID Token will not be returned.");
        }

        return GoogleSignIn.getClient(activity, builder.build());
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            Log.e(TAG, "signIn failed: activity unavailable");
            call.reject("ACTIVITY_UNAVAILABLE: تعذر الوصول إلى نافذة التطبيق الحالية.");
            return;
        }

        int playStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity);
        if (playStatus != ConnectionResult.SUCCESS) {
            String errorString = GoogleApiAvailability.getInstance().getErrorString(playStatus);
            Log.e(TAG, "Google Play Services unavailable: status=" + playStatus + " (" + errorString + ")");
            call.reject(
                "GOOGLE_PLAY_SERVICES_UNAVAILABLE: خدمات Google Play غير متوفرة أو تحتاج إلى تحديث (" + errorString + ").",
                String.valueOf(playStatus)
            );
            return;
        }

        String webClientId = call.getString("webClientId", "");
        String resolvedClientId = resolveWebClientId(webClientId);
        if (resolvedClientId.isEmpty()) {
            Log.e(TAG, "signIn aborted: missing Web Client ID");
            call.reject("MISSING_WEB_CLIENT_ID: معرّف Web Client ID غير متوفر في إعدادات التطبيق.");
            return;
        }

        Log.d(TAG, "Starting Google Sign-In flow, clientIdLength=" + resolvedClientId.length());
        GoogleSignInClient client = buildClient(activity, resolvedClientId);

        // Clear cached GoogleSignIn account before launching picker so account selection works cleanly
        client.signOut().addOnCompleteListener(activity, task -> {
            if (!task.isSuccessful() && task.getException() != null) {
                Log.w(TAG, "Pre-signIn signOut warning: " + task.getException().getMessage());
            }
            if (activity.isFinishing() || activity.isDestroyed()) {
                call.reject("ACTIVITY_UNAVAILABLE: تم إغلاق شاشة تسجيل الدخول.");
                return;
            }
            try {
                Intent signInIntent = client.getSignInIntent();
                startActivityForResult(call, signInIntent, "handleSignInResult");
            } catch (Exception e) {
                Log.e(TAG, "Failed to launch Google Sign-In intent", e);
                call.reject("GOOGLE_SIGN_IN_LAUNCH_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            Log.e(TAG, "handleSignInResult: PluginCall is null");
            return;
        }
        int resultCode = result != null ? result.getResultCode() : Activity.RESULT_CANCELED;
        Intent data = result != null ? result.getData() : null;
        Log.d(TAG, "handleSignInResult: resultCode=" + resultCode + ", hasData=" + (data != null));

        if (resultCode == Activity.RESULT_CANCELED && data == null) {
            Log.i(TAG, "User cancelled Google Sign-In picker");
            call.reject("SIGN_IN_CANCELLED", "12501");
            return;
        }

        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null) {
                Log.e(TAG, "GoogleSignInAccount is null");
                call.reject("GOOGLE_ACCOUNT_NULL: تعذر الحصول على بيانات حساب Google.");
                return;
            }
            String rawIdToken = account.getIdToken();
            String idToken = rawIdToken != null ? rawIdToken.trim() : "";
            if (idToken.isEmpty() || idToken.split("\\.").length != 3) {
                Log.e(TAG, "Google ID Token missing or invalid format. length=" + idToken.length());
                call.reject(
                    "GOOGLE_ID_TOKEN_MISSING: لم يتم إرجاع idToken صالح. تأكد من تسجيل بصمة SHA-1 للتطبيق في Firebase Console وتحديث google-services.json."
                );
                return;
            }

            Log.d(TAG, "Google Sign-In succeeded for email=" + account.getEmail() + ", idTokenLength=" + idToken.length());
            JSObject ret = new JSObject();
            ret.put("idToken", idToken);
            if (account.getEmail() != null) {
                ret.put("email", account.getEmail());
            }
            if (account.getDisplayName() != null) {
                ret.put("displayName", account.getDisplayName());
            }
            if (account.getPhotoUrl() != null) {
                ret.put("photoUrl", account.getPhotoUrl().toString());
            }
            call.resolve(ret);
        } catch (ApiException e) {
            int code = e.getStatusCode();
            Log.e(TAG, "Google Sign-In ApiException statusCode=" + code + ", message=" + e.getMessage(), e);
            if (code == 12501) {
                call.reject("SIGN_IN_CANCELLED", "12501", e);
            } else if (code == 12502) {
                call.reject("GOOGLE_SIGN_IN_IN_PROGRESS: عملية تسجيل دخول جارية بالفعل، يرجى المحاولة بعد لحظة.", "12502", e);
            } else if (code == 10) {
                call.reject(
                    "GOOGLE_DEVELOPER_ERROR: خطأ إعدادات OAuth / SHA-1 (كود 10). أضف SHA-1 إلى Firebase Console ثم أعد تحميل google-services.json.",
                    "10",
                    e
                );
            } else if (code == 7) {
                call.reject(
                    "GOOGLE_NETWORK_ERROR: تعذر الاتصال بخدمات Google (كود 7).",
                    "7",
                    e
                );
            } else if (code == 12500) {
                call.reject(
                    "GOOGLE_SIGN_IN_FAILED: فشل تسجيل الدخول (كود 12500). تحقق من تفعيل Google Sign-In وإضافة بريد الدعم في Firebase Console.",
                    "12500",
                    e
                );
            } else {
                call.reject(
                    "GOOGLE_SIGN_IN_ERROR (" + code + "): " + e.getMessage(),
                    String.valueOf(code),
                    e
                );
            }
        } catch (Exception e) {
            Log.e(TAG, "Unexpected Google Sign-In exception: " + e.getMessage(), e);
            call.reject("GOOGLE_SIGN_IN_EXCEPTION: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        try {
            Activity activity = getActivity();
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
                call.resolve();
                return;
            }
            GoogleSignInClient client = buildClient(activity, "");
            client.signOut().addOnCompleteListener(activity, task -> call.resolve());
        } catch (Exception e) {
            Log.w(TAG, "signOut exception (ignored): " + e.getMessage());
            call.resolve();
        }
    }
}
