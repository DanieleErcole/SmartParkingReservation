import { query } from "./util-module.js";
import { loginGate, authRequest } from "./auth-module.js";
import { showError, messageSetup } from "./dom-module.js";

let user = await loginGate();
if(!user) {
    window.location.href = "/";
    throw new Error("Not logged in");
}
// can pass the error message to login page

let userSpan = query("#user");
userSpan.innerText = `${user.name} ${user.surname}`;

messageSetup();
// Get parking lot info
let parkingLot = null;
const params = new URLSearchParams(window.location.search);
let id = params.get('id');
let res = await authRequest(`http://localhost:4000/parkinglots/${id}`);

if(res.ok){
    parkingLot = await res.json();
    let title = query('#park-name');
    title.innerText = parkingLot.park_name;

    // Populate lock select
    let select = query('select[name="lock"]');
    for(let lock of parkingLot.freeSlots){
        let option = document.createElement('option');
        option.value = lock.lock_id;
        option.innerText = lock.lock_id;
        select.appendChild(option);
    }
}

let bookingForm = query("#booking");
bookingForm.onsubmit = async (e) => {
    e.preventDefault();
    let formData = new FormData(bookingForm);

    let hours = formData.get("hours");
    let minutes = formData.get("minutes");
    let duration = parseInt(hours) + parseInt(minutes) / 60;

    let startDate = new Date();
    let endDate = new Date(startDate.getTime() + duration * 60 * 60000);

    try {
        let data = {
            lotId: id,
            lock: formData.get("lock"),
            plateN: formData.get("plate"),
            end: endDate.toISOString()
        }
        
        let res = await authRequest("http://localhost:4000/reservations", "POST", data);
        if(res.ok){
            window.location.href = "./reservations.html";
        } else if(res.status === 400){
            let resp = await res.json();
            console.log(resp);
            showError(resp.msg);
        } else if(res.status === 500){
            showError("Server error. Please reoload the page and try again.");
        }
    } catch (e) {
        showError("Network error");
        console.error(e);
    }
}

