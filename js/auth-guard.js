// Prevent access to application pages without authentication
if (sessionStorage.getItem("isAuthenticated") !== "true") {
    window.location.replace("login.html");
}

// Add logout button to the sidebar
document.addEventListener("DOMContentLoaded", () => {
    const sidebar = document.querySelector(".sidebar");
    const navigation = sidebar?.querySelector("nav");
    const cart = sidebar?.querySelector(".cart-title");

    if (navigation && cart) {
        const logoutButton = document.createElement("button");
        const cartActions = document.createElement("div");

        logoutButton.textContent = "Sign Out";
        logoutButton.className = "auth-logout";

        logoutButton.addEventListener("click", () => {
            sessionStorage.removeItem("isAuthenticated");
            sessionStorage.removeItem("authPending");
            window.location.replace("login.html")
        });

        cartActions.className = "auth-sidebar-actions";
        cart.replaceWith(cartActions);
        cartActions.append(cart, logoutButton);
    }
});

