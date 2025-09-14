import { query } from "./util-module.js";
import { authRequest } from "./auth-module.js";

// Logout button
let logoutBtns = query(".logout");
logoutBtns.forEach(logoutBtn => {
    logoutBtn.onclick = async () => {
        let res = await authRequest('http://localhost:4000/user/logout', 'GET');
        if(res.ok){
            localStorage.removeItem("token");
            window.location.href = "/";
        }
    };
});

// Mobile menu toggle
let menuToggle = query("#menu-toggle");
let menu = query("nav > div.absolute");
menuToggle.onclick = () => {
    menu.classList.toggle("hidden");
};