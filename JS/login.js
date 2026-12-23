<!DOCTYPE html>
<html lang="en">
<head>
      <link rel="icon" href="IMG/favicon.png" sizes="any">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#e2171f">
  <meta name="color-scheme" content="light dark">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="My Store">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="IMG/favicon.png">
  <title>Login — My Store</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
</head>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }

:root {
   --primary: #e2171f;
  --primary-dark: #e23232;
  --primary-light: #e0e7ff;
  --secondary: #ff7373;
  --accent: #1a1919;
  --bg: #f8fafc;
  --surface: #ffffff;
  --text: #0f172a;
  --text-secondary: #64748b;
  --text-muted: #94a3b8;
  --border: #e2e8f0;
  --shadow: 0 4px 6px -1px rgba(0,0,0,0.07), 0 2px 4px -2px rgba(0,0,0,0.05);
  --shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.08), 0 4px 6px -4px rgba(0,0,0,0.04);
  --shadow-xl: 0 20px 25px -5px rgba(0,0,0,0.08), 0 8px 10px -6px rgba(0,0,0,0.03);
  --radius: 16px;
  --radius-sm: 10px;
  --transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%);
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  position: relative;
  overflow: hidden;
}

body::before {
  content: '';
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px);
  background-size: 30px 30px;
}

/* ===== AUTH CARD ===== */
.auth-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 420px;
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow-xl);
  overflow: hidden;
  animation: slideUp 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

@keyframes slideUp {
  0% { transform: translateY(30px); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
}

.auth-header {
  background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%);
  padding: 36px 32px 28px;
  text-align: center;
  color: #fff;
}

.auth-logo {
  /* width: 56px;
  height: 56px;
  background: rgba(255,255,255,0.2);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
  font-size: 24px;
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,0.3); */
}

.auth-header h1 {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  margin-bottom: 4px;
}

.auth-header p {
  font-size: 0.9rem;
  color: rgba(255,255,255,0.85);
}

/* ===== TABS ===== */
.auth-tabs {
  display: flex;
  border-bottom: 1px solid var(--border);
}

.auth-tab {
  flex: 1;
  padding: 16px;
  background: none;
  border: none;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-muted);
  cursor: pointer;
  transition: var(--transition);
  font-family: inherit;
  position: relative;
}

.auth-tab:hover {
  color: var(--text-secondary);
}

.auth-tab.active {
  color: var(--primary);
}

.auth-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 20%;
  right: 20%;
  height: 2.5px;
  background: var(--primary);
  border-radius: 2px;
}

/* ===== FORM BODY ===== */
.auth-body {
  padding: 28px 32px 32px;
}

.form {
  display: none;
  animation: fadeIn 0.3s ease;
}

.form.active {
  display: block;
}

@keyframes fadeIn {
  0% { opacity: 0; transform: translateX(8px); }
  100% { opacity: 1; transform: translateX(0); }
}

.form-group {
  margin-bottom: 18px;
}

.form-group label {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
}

.input-wrapper {
  position: relative;
}

.input-wrapper i {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  font-size: 14px;
  transition: var(--transition);
}

.input-wrapper input,
.input-wrapper select {
  width: 100%;
  padding: 12px 14px 12px 40px;
  font-size: 0.95rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  outline: none;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  transition: var(--transition);
}

.input-wrapper input:focus,
.input-wrapper select:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-light);
}

.input-wrapper input:focus + i,
.input-wrapper select:focus + i {
  color: var(--primary);
}

.input-wrapper select {
  appearance: none;
  cursor: pointer;
  padding-right: 36px;
}

.input-wrapper .select-arrow {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  font-size: 12px;
  pointer-events: none;
}

/* ===== SUBMIT BUTTON ===== */
.btn-submit {
  width: 100%;
  padding: 14px;
  background: var(--primary);
  color: #fff;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: var(--transition);
  font-family: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 4px;
}

.btn-submit:hover:not(:disabled) {
  background: var(--primary-dark);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.35);
}

#google-login-btn:hover:not(:disabled) {
  background: #f8f9fa;
  border-color: #ccc;
  transform: translateY(-2px);
}

.btn-submit:disabled {
  background: var(--text-muted);
  cursor: not-allowed;
  opacity: 0.7;
}

/* ===== TOGGLE LINK ===== */
.auth-toggle {
  text-align: center;
  margin-top: 20px;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.auth-toggle button {
  background: none;
  border: none;
  color: var(--primary);
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
  transition: var(--transition);
}

.auth-toggle button:hover {
  color: var(--primary-dark);
  text-decoration: underline;
}

/* ===== STATUS MESSAGE ===== */
.status-message {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
  font-weight: 500;
  display: none;
  align-items: center;
  gap: 8px;
  animation: slideDown 0.3s ease;
}

.status-message.show {
  display: flex;
}

.status-message.error {
  background: #fef2f2;
  color: #ef4444;
  border: 1px solid #fecaca;
}

.status-message.success {
  background: #f0fdf4;
  color: #10b981;
  border: 1px solid #bbf7d0;
}

@keyframes slideDown {
  0% { opacity: 0; transform: translateY(-8px); }
  100% { opacity: 1; transform: translateY(0); }
}

/* ===== FOOTER ===== */
.auth-footer {
  text-align: center;
  padding: 16px 32px 24px;
  border-top: 1px solid var(--border);
  font-size: 0.8rem;
  color: var(--text-muted);
}

/* ===== RESPONSIVE ===== */
@media (max-width: 480px) {
  .auth-card {
    border-radius: var(--radius-sm);
  }

  .auth-header {
    padding: 28px 24px 22px;
  }

  .auth-body {
    padding: 22px 24px 24px;
  }
}
</style>

<body>

<div class="auth-card">
  <!-- Header -->
  <div class="auth-header">
    <div class="auth-logo">
      <!-- <i class="fas fa-store"></i> -->
       <img src="IMG/login-logo-2.png" alt="" width="90">
    </div>
    <p>Veuillez vous connecter pour continuer.</p>
  </div>

  <!-- Tabs -->
  <div class="auth-tabs">
    <button class="auth-tab active" onclick="showLogin()">Se connecter</button>
    <button class="auth-tab" onclick="showSignup()">Créer un compte</button>
  </div>

  <!-- Forms -->
  <div class="auth-body">
    <!-- LOGIN FORM -->
    <div id="login-form" class="form active">
      <div class="form-group">
        <label>Email Address</label>
        <div class="input-wrapper">
          <i class="fas fa-envelope"></i>
          <input type="email" id="login-email" placeholder="entre votre email" autocomplete="email">
        </div>
      </div>

      <div class="form-group">
        <label>Mot de passe</label>
        <div class="input-wrapper">
          <i class="fas fa-lock"></i>
          <input type="password" id="login-password" placeholder="entre votre mot de passe" autocomplete="current-password">
        </div>
      </div>

      <button class="btn-submit" onclick="login()">
        <i class="fas fa-sign-in-alt"></i> Continue
      </button>

      <button id="google-login-btn" class="btn-submit" onclick="googleLogin()" style="background: #fff; color: #333; border: 2px solid #e0e0e0; margin-top: 12px;">
        <i class="fab fa-google"></i> Continue with Google
      </button>

      <div style="text-align: center; margin-top: 16px;" class="btn-submit">
        <a href="index.html" style="display: inline-flex; align-items: center; color: white; text-decoration: none; font-size: 0.9rem; font-weight: 500; transition: var(--transition);">
          Continuer en tant qu'invité
        </a>
      </div>

      <div class="auth-toggle">
        Vous n'avez pas de compte? <button onclick="showSignup()">Créez-en un.</button>
      </div>
    </div>

    <!-- SIGNUP FORM -->
    <div id="signup-form" class="form">
      <div class="form-group">
        <label>Email Address</label>
        <div class="input-wrapper">
          <i class="fas fa-envelope"></i>
          <input type="email" id="signup-email" placeholder="you@example.com" autocomplete="email">
        </div>
      </div>

      <div class="form-group">
        <label>Mot de passe</label>
        <div class="input-wrapper">
          <i class="fas fa-lock"></i>
          <input type="password" id="signup-password" placeholder="entre votre mot de passe" autocomplete="new-password">
        </div>
      </div>

      <div class="form-group">
        <label>Choisissez votre pays</label>
        <div class="input-wrapper">
          <i class="fas fa-globe-africa"></i>
          <select id="signup-country">
            <option value="+223">🇲🇱 Mali (+223)</option>
            <option value="+225">🇨🇮 Côte d'Ivoire (+225)</option>
            <option value="+221">🇸🇳 Senegal (+221)</option>
            <option value="+226">🇧🇫 Burkina Faso (+226)</option>
            <option value="+242">🇨🇬 Congo (+242)</option>
          </select>
          <i class="fas fa-chevron-down select-arrow"></i>
        </div>
      </div>

      <div class="form-group">
        <label>Numéro de téléphone</label>
        <div class="input-wrapper">
          <i class="fas fa-phone"></i>
          <input type="tel" id="signup-phone" placeholder="Enter your mobile number">
        </div>
      </div>

      <button class="btn-submit" onclick="signup()">
        <i class="fas fa-user-plus"></i> Créer un compte
      </button>
      <div class="auth-toggle">
        Vous avez déjà un compte ? <button onclick="showLogin()">Connexion</button>
      </div>
    </div>

    <!-- Status -->
    <div id="status" class="status-message"></div>
  </div>

  <!-- Footer -->
  <!-- <div class="auth-footer">
    Secure login powered by Firebase Authentication
  </div> -->
</div>

<script>
  function showSignup() {
    document.getElementById("login-form").classList.remove("active");
    document.getElementById("signup-form").classList.add("active");
    document.querySelectorAll(".auth-tab")[0].classList.remove("active");
    document.querySelectorAll(".auth-tab")[1].classList.add("active");
    hideStatus();
  }

  function showLogin() {
    document.getElementById("signup-form").classList.remove("active");
    document.getElementById("login-form").classList.add("active");
    document.querySelectorAll(".auth-tab")[1].classList.remove("active");
    document.querySelectorAll(".auth-tab")[0].classList.add("active");
    hideStatus();
  }

  function hideStatus() {
    const status = document.getElementById("status");
    status.classList.remove("show", "error", "success");
  }
</script>

<script type="module" src="JS/login.js"></script>
<script type="module" src="JS/google-login.js"></script>

</body>
</html>

