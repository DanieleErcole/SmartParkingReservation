import { query } from "./util-module.js";
import { showError, messageSetup } from "./dom-module.js";

let signinForm = query("#signin");
messageSetup();

signinForm.onsubmit = async (e) => {
    e.preventDefault();
    let formData = new FormData(signinForm);
    try {
        let data = {
            email: formData.get("email"),
            psw: formData.get("psw"),
            name: formData.get("name"),
            surname: formData.get("surname")
        }

        let res = await fetch('http://localhost:4000/user', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        if (res.ok) {
            window.location.href = '/?status=success';
        } else {
            let error = await res.json();
            showError(`Error: ${error.msg}`);
        }
    } catch (e) {
        showError("Network error");
        console.error(e);
    }
};