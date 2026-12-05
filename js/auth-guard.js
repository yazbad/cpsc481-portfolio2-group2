// Prevent access to application pages without authentication
if (sessionStorage.getItem("isAuthenticated") !== "true") {
    window.location.replace("login.html");
}

// Add logout button to the sidebar
document.addEventListener("DOMContentLoaded", () => {
    const navigation = document.querySelector(".sidebar nav");

    if(navigation) {
        const logoutButton = document.createElement("button");

        logoutButton.textContent = "Sign Out";
        logoutButton.className = "auth-logout";

        logoutButton.addEventListener("click", () => {
            sessionStorage.removeItem("isAuthenticated");
            sessionStorage.removeItem("authPending");
            window.location.replace("login.html")
        });

        navigation.appendChild(logoutButton);
    }
});

