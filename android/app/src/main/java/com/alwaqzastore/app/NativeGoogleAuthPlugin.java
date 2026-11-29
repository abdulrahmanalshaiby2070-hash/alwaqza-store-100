package com.alwaqzastore.app;

import android.app.Activity;
import android.content.Intent;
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
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    private GoogleSignInClient buildClient(String webClientId) {
        String resolvedClientId = webClientId;
        if (resolvedClientId == null || resolvedClientId.trim().isEmpty()) {
            int resId = getContext().getResources().getIdentifier(
                "default_web_client_id",
                "string",
                getContext().getPackageName()
            );
            if (resId != 0) {
                resolvedClientId = getContext().getString(resId);
            }
        }

        GoogleSignInOptions.Builder builder = new GoogleSignInOptions.Builder(
            GoogleSignInOptions.DEFAULT_SIGN_IN
        )
            .requestEmail()
            .requestProfile();

        if (resolvedClientId != null && !resolvedClientId.trim().isEmpty()) {
            builder.requestIdToken(resolvedClientId.trim());
        }

        return GoogleSignIn.getClient(getActivity(), builder.build());
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("ACTIVITY_UNAVAILABLE: تعذر الوصول إلى نافذة التطبيق الحالية.");
            return;
        }

        String webClientId = call.getString("webClientId", "");
        GoogleSignInClient client = buildClient(webClientId);

        // Clear cached GoogleSignIn account before launching picker so account selection works cleanly
        client.signOut().addOnCompleteListener(activity, task -> {
            if (activity.isFinishing()) {
                call.reject("ACTIVITY_UNAVAILABLE: تم إغلاق شاشة تسجيل الدخول.");
                return;
            }
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleSignInResult");
        });
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        Intent data = result != null ? result.getData() : null;
        if (result != null && result.getResultCode() == Activity.RESULT_CANCELED && data == null) {
            call.reject("SIGN_IN_CANCELLED", "12501");
            return;
        }
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null) {
                call.reject("GOOGLE_ACCOUNT_NULL: تعذر الحصول على بيانات حساب Google.");
                return;
            }
            String idToken = account.getIdToken();
            if (idToken == null || idToken.trim().isEmpty()) {
                call.reject(
                    "GOOGLE_ID_TOKEN_MISSING: لم يتم إرجاع idToken. تأكد من تسجيل بصمة SHA-1 للتطبيق في Firebase Console وتحديث google-services.json."
                );
                return;
            }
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
            call.reject("GOOGLE_SIGN_IN_EXCEPTION: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        try {
            Activity activity = getActivity();
            if (activity == null) {
                call.resolve();
                return;
            }
            GoogleSignInClient client = buildClient("");
            client.signOut().addOnCompleteListener(activity, task -> call.resolve());
        } catch (Exception e) {
            call.resolve();
        }
    }
}
