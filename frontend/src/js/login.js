import { query } from "./util-module.js";
import { showError, showSuccess, messageSetup } from "./dom-module.js";

if (new URLSearchParams(window.location.search).get("status") === "success") {
    showSuccess("Sign in successful! You can now log in.");
}

let loginForm = query("#login");
messageSetup();

loginForm.onsubmit = async (e) => {
    e.preventDefault();
    let formData = new FormData(loginForm);
    try {
        let data = {
            email: formData.get("email"),
            psw: formData.get("psw"),
            rememberMe: formData.get("rememberMe") === 'on'
        }

        let res = await fetch('http://localhost:4000/user/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(data)
        });

        if (res.ok) {
            let body = await res.json();
            localStorage.setItem('token', body.accessToken);
            window.location.href = './src/pages/map.html';
        } else {
            let error = await res.json();
            showError(error.msg);
        }
    } catch (e) {
        showError("Network error");
        console.error(e);
    }
};