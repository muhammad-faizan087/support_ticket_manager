(() => {
  const API_BASE_URL = (
    window.TICKETDESK_CONFIG?.API_BASE_URL || ""
  ).replace(/\/+$/, "");
  const API_BASE = `${API_BASE_URL}/api/auth`;
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MIN_PASSWORD_LENGTH = 8;

  const pageType = document.body.dataset.authPage;
  const alertEl = document.getElementById("auth-alert");

  const apiRequest = async (endpoint, options = {}) => {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    return { ok: response.ok, status: response.status, data };
  };

  const showAlert = (message, type = "error") => {
    if (!alertEl) return;

    alertEl.textContent = message;
    alertEl.className = "mb-5 rounded-lg px-3.5 py-2.5 text-sm border";

    if (type === "success") {
      alertEl.classList.add(
        "bg-emerald-50",
        "border-emerald-200",
        "text-emerald-700",
      );
    } else {
      alertEl.classList.add("bg-rose-50", "border-rose-200", "text-rose-700");
    }
  };

  const clearAlert = () => {
    if (!alertEl) return;
    alertEl.textContent = "";
    alertEl.classList.add("hidden");
  };

  const setFieldError = (inputEl, errorEl, message) => {
    if (!inputEl || !errorEl) return;

    if (message) {
      errorEl.textContent = message;
      errorEl.classList.remove("hidden");
      inputEl.classList.remove(
        "border-slate-300",
        "focus:ring-indigo-500",
        "focus:border-indigo-500",
      );
      inputEl.classList.add(
        "border-rose-400",
        "focus:ring-rose-500",
        "focus:border-rose-500",
      );
      inputEl.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.classList.add("hidden");
      inputEl.classList.remove(
        "border-rose-400",
        "focus:ring-rose-500",
        "focus:border-rose-500",
      );
      inputEl.classList.add(
        "border-slate-300",
        "focus:ring-indigo-500",
        "focus:border-indigo-500",
      );
      inputEl.removeAttribute("aria-invalid");
    }
  };

  const setButtonLoading = (buttonEl, isLoading, loadingText, defaultText) => {
    if (!buttonEl) return;
    buttonEl.disabled = isLoading;
    buttonEl.textContent = isLoading ? loadingText : defaultText;
  };

  const redirectIfAuthenticated = async () => {
    try {
      const { ok } = await apiRequest("/me", { method: "GET" });
      if (ok) {
        window.location.replace("./index.html");
      }
    } catch {
      return;
    }
  };

  const initLoginPage = () => {
    const form = document.getElementById("login-form");
    const emailInput = document.getElementById("login-email");
    const passwordInput = document.getElementById("login-password");
    const emailError = document.getElementById("login-email-error");
    const passwordError = document.getElementById("login-password-error");
    const submitBtn = document.getElementById("login-submit-btn");

    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "1") {
      showAlert(
        "Account created successfully! Please sign in to continue.",
        "success",
      );
    }

    redirectIfAuthenticated();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAlert();
      setFieldError(emailInput, emailError, "");
      setFieldError(passwordInput, passwordError, "");

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;
      let hasError = false;

      if (!email) {
        setFieldError(emailInput, emailError, "Email address is required.");
        hasError = true;
      } else if (!EMAIL_REGEX.test(email)) {
        setFieldError(
          emailInput,
          emailError,
          "Please provide a valid email address.",
        );
        hasError = true;
      }

      if (!password) {
        setFieldError(passwordInput, passwordError, "Password is required.");
        hasError = true;
      }

      if (hasError) return;

      setButtonLoading(submitBtn, true, "Signing in...", "Sign In");

      try {
        const { ok, data } = await apiRequest("/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });

        if (!ok) {
          if (data.errors) {
            setFieldError(emailInput, emailError, data.errors.email || "");
            setFieldError(
              passwordInput,
              passwordError,
              data.errors.password || "",
            );
          }
          showAlert(
            data.message || "Invalid email or password. Please try again.",
            "error",
          );
          return;
        }

        window.location.replace("./index.html");
      } catch {
        showAlert(
          "Unable to reach the server. Please check your connection and try again.",
          "error",
        );
      } finally {
        setButtonLoading(submitBtn, false, "Signing in...", "Sign In");
      }
    });
  };

  const initSignupPage = () => {
    const form = document.getElementById("signup-form");
    const nameInput = document.getElementById("signup-name");
    const emailInput = document.getElementById("signup-email");
    const passwordInput = document.getElementById("signup-password");
    const confirmInput = document.getElementById("signup-confirm-password");

    const nameError = document.getElementById("signup-name-error");
    const emailError = document.getElementById("signup-email-error");
    const passwordError = document.getElementById("signup-password-error");
    const confirmError = document.getElementById(
      "signup-confirm-password-error",
    );
    const submitBtn = document.getElementById("signup-submit-btn");

    redirectIfAuthenticated();

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAlert();
      setFieldError(nameInput, nameError, "");
      setFieldError(emailInput, emailError, "");
      setFieldError(passwordInput, passwordError, "");
      setFieldError(confirmInput, confirmError, "");

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;
      const confirmPassword = confirmInput.value;
      let hasError = false;

      if (!name) {
        setFieldError(nameInput, nameError, "Full name is required.");
        hasError = true;
      } else if (name.length < 2) {
        setFieldError(
          nameInput,
          nameError,
          "Full name must be at least 2 characters long.",
        );
        hasError = true;
      } else if (name.length > 80) {
        setFieldError(
          nameInput,
          nameError,
          "Full name must not exceed 80 characters.",
        );
        hasError = true;
      }

      if (!email) {
        setFieldError(emailInput, emailError, "Email address is required.");
        hasError = true;
      } else if (!EMAIL_REGEX.test(email)) {
        setFieldError(
          emailInput,
          emailError,
          "Please provide a valid email address.",
        );
        hasError = true;
      }

      if (!password) {
        setFieldError(passwordInput, passwordError, "Password is required.");
        hasError = true;
      } else if (password.length < MIN_PASSWORD_LENGTH) {
        setFieldError(
          passwordInput,
          passwordError,
          `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        );
        hasError = true;
      }

      if (!confirmPassword) {
        setFieldError(
          confirmInput,
          confirmError,
          "Please confirm your password.",
        );
        hasError = true;
      } else if (password && confirmPassword !== password) {
        setFieldError(confirmInput, confirmError, "Passwords do not match.");
        hasError = true;
      }

      if (hasError) return;

      setButtonLoading(
        submitBtn,
        true,
        "Creating account...",
        "Create Account",
      );

      try {
        const { ok, data } = await apiRequest("/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password, confirmPassword }),
        });

        if (!ok) {
          if (data.errors) {
            setFieldError(nameInput, nameError, data.errors.name || "");
            setFieldError(emailInput, emailError, data.errors.email || "");
            setFieldError(
              passwordInput,
              passwordError,
              data.errors.password || "",
            );
            setFieldError(
              confirmInput,
              confirmError,
              data.errors.confirmPassword || "",
            );
          }
          showAlert(
            data.message || "Registration failed. Please check your details.",
            "error",
          );
          return;
        }

        window.location.replace("./login.html?registered=1");
      } catch {
        showAlert(
          "Unable to reach the server. Please check your connection and try again.",
          "error",
        );
      } finally {
        setButtonLoading(
          submitBtn,
          false,
          "Creating account...",
          "Create Account",
        );
      }
    });
  };

  const initDashboardAuth = async () => {
    const loadingOverlay = document.getElementById("auth-loading-overlay");
    const userNameEl = document.getElementById("auth-user-name");
    const userAvatarEl = document.getElementById("auth-user-avatar");
    const userBadgeEl = document.getElementById("auth-user-badge");
    const logoutBtn = document.getElementById("logout-btn");

    try {
      const { ok, data } = await apiRequest("/me", { method: "GET" });

      if (!ok || !data.user) {
        window.location.replace("./login.html");
        return;
      }

      const displayName = data.user.name || data.user.email || "User";
      if (userNameEl) {
        userNameEl.textContent = displayName;
      }
      if (userAvatarEl) {
        userAvatarEl.textContent = displayName.trim().charAt(0).toUpperCase();
      }
      if (userBadgeEl && data.user.email) {
        userBadgeEl.title = data.user.email;
      }

      window.ticketDeskUser = data.user;
      window.dispatchEvent(
        new CustomEvent("ticketdesk:authenticated", {
          detail: { user: data.user },
        }),
      );

      if (loadingOverlay) {
        loadingOverlay.classList.add("hidden");
      }
    } catch {
      window.location.replace("./login.html");
      return;
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        setButtonLoading(logoutBtn, true, "Logging out...", "Logout");

        try {
          const { ok } = await apiRequest("/logout", { method: "POST" });
          if (ok) {
            window.ticketDeskUser = null;
            window.location.replace("./login.html");
            return;
          }
          alert("Failed to log out. Please try again.");
        } catch {
          alert("Unable to reach the server. Please try again.");
        } finally {
          setButtonLoading(logoutBtn, false, "Logging out...", "Logout");
        }
      });
    }
  };

  if (pageType === "login") {
    initLoginPage();
  } else if (pageType === "signup") {
    initSignupPage();
  } else if (pageType === "dashboard") {
    initDashboardAuth();
  }
})();
