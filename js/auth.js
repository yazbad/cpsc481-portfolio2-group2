// Hardcoded credentials
const DEMO_EMAIL = "student@ucalgary.ca";
const DEMO_PASSWORD = "password123";
const DEMO_CODE = "123456";

// Handle sign-in
function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
        sessionStorage.setItem("authPending", "true");
        window.location.href = "verify.html";
    } else {
        error.textContent = "Invalid email or password. Please try again.";
    }
}

// Handle two-factor verification
function handleVerification(event) {
    event.preventDefault();

    const code = document.getElementById("verificationCode").value.trim();
    const error = document.getElementById("verificationError");

    if (code === DEMO_CODE) {
        sessionStorage.setItem("isAuthenticated", "true");
        sessionStorage.removeItem("authPending");
        window.location.href = "index.html";
    } else {
        error.textContent = "Incorrect verification code. Please try again.";
    }
}

// Attach event listeners when the page loads
document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const verificationForm = document.getElementById("verificationForm");

    if (loginForm) {
        if (sessionStorage.getItem("isAuthenticated") === "true") {
            window.location.replace("index.html");
            return;
        }

        loginForm.addEventListener("submit", handleLogin)
    }

    if (verificationForm) {
        if (sessionStorage.getItem("authPending") !== "true") {
            window.location.replace("login.html");
            return;
        }

        verificationForm.addEventListener("submit", handleVerification)
    }
});
