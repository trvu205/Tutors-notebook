import { useEffect, useRef, useState } from "react";
import { authApi, authError } from "../api/authApi";
import { Alert, ButtonSpinner } from "./ui";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let googleLibrary;

function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  googleLibrary ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve(window.google?.accounts?.oauth2);
    script.onerror = () => {
      script.remove();
      reject(new Error("Không tải được dịch vụ Google."));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    googleLibrary = undefined;
    throw error;
  });
  return googleLibrary;
}

export default function GoogleAuth({ onAuthenticated, disabled }) {
  const [oauth, setOauth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    active.current = true;
    loadGoogle().then((library) => {
      if (!active.current) return;
      if (library) setOauth(library);
      else setError("Không tải được dịch vụ Google.");
    }).catch((err) => {
      if (active.current) setError(err.message);
    });
    return () => { active.current = false; };
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;

  const start = () => {
    setError("");
    setLoading(true);
    const fail = (message) => {
      if (!active.current) return;
      setLoading(false);
      setError(message);
    };

    try {
      oauth.initCodeClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: "openid email profile",
        include_granted_scopes: false,
        ux_mode: "popup",
        select_account: true,
        error_callback: () => fail("Chưa hoàn tất xác thực Google. Vui lòng mở lại cửa sổ Google."),
        callback: async (response) => {
          if (!active.current) return;
          if (!response.code) {
            fail("Chưa nhận được xác thực Google. Vui lòng thử lại.");
            return;
          }
          try {
            const { data } = await authApi.startGoogle(response.code);
            if (!active.current) return;
            onAuthenticated(data);
            setLoading(false);
          } catch (err) {
            fail(authError(err, "Xác thực Google thất bại."));
          }
        },
      }).requestCode();
    } catch {
      fail("Không mở được cửa sổ Google. Vui lòng thử lại.");
    }
  };

  return (
    <div className="auth-google form">
      <span className="login-divider">hoặc</span>
      {error && <Alert>{error}</Alert>}
      <button type="button" className="btn btn-block" onClick={start} disabled={!oauth || loading || disabled}>
        {loading ? <ButtonSpinner /> : (
          <svg className="login-google-mark" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
            <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z"/>
            <path fill="#EA4335" d="M12 5.36a6 6 0 0 1 4.21 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/>
          </svg>
        )}
        Tiếp tục với Google
      </button>
    </div>
  );
}
