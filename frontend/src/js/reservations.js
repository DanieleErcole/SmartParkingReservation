import { query } from "./util-module.js";
import { loginGate, authRequest } from "./auth-module.js";
import { createReservationCard, showError, resetMessageBlock, messageSetup } from "./dom-module.js";

let user = await loginGate();
if(!user) {
    window.location.href = "/";
    throw new Error("Not logged in");
}

let userSpan = query("#user");
userSpan.innerText = `${user.name} ${user.surname}`;
messageSetup();

// set up edit dialog
let currentReservation = null;
let dialogBg = query("#dialog-bg");
let dialog = query("#dialog");
let editForm = query("#edit-form");
editForm.onsubmit = async (e) => {
    e.preventDefault();

    let form = dialogBg.querySelector("#edit-form");
    let formData = new FormData(form);
    let newPlate = formData.get("plate");
    let hours = formData.get("hours");
    let minutes = formData.get("minutes");

    let start = new Date(currentReservation.start_date);
    let durationMs = (parseInt(hours) * 60 + parseInt(minutes)) * 60 * 1000;
    let newEndDate = new Date(start.getTime() + durationMs);

    if(Math.abs(newEndDate - new Date(currentReservation.end_date)) < 100 && newPlate === currentReservation.plate_n){
        showError("No changes made");
        return false;
    }
    newEndDate = newEndDate.toISOString();

    let res = await authRequest(`http://localhost:4000/reservations/${currentReservation.id}`, "POST", {
        plateN: newPlate,
        end: newEndDate
    });

    if (res.ok) {
        dialogBg.classList.add("hidden");
        dialogBg.classList.remove("flex");
        getReservations();
    } else {
        let error = await res.json();
        showError(error.msg);
    }
}
dialog.querySelector(".btn-close").onclick = (e) => {
    e.preventDefault();
    dialogBg.classList.add("hidden");
    dialogBg.classList.remove("flex");
};

async function getReservations(){
    query("#reservations-list").innerHTML = '';

    // Get reservations
    let res = await authRequest("http://localhost:4000/reservations");
    if(res.ok){
        let reservations = await res.json();

        if(reservations.length === 0){
            query("#no-reservations").classList.remove("hidden");
            query("#no-reservations").classList.add("flex");
        }
        reservations.forEach(async r => {
            // check if reservation is active
            let isActive = new Date(r.end_date) > new Date();
            let isLessThanTenMinOld = (new Date() - new Date(r.start_date)) < 10 * 60 * 1000;

            let lockState = "";
            //if is active, need to request lock state
            if(isActive){
                // get lock stat
                let lockRes = await authRequest(`http://localhost:4000/parkinglots/${r.gateway_id}/locks/${r.lock_id}`);
                if(lockRes.ok){
                    let lockData = await lockRes.json();
                    lockState = lockData.status;
                }
            }

            let onDelete = async () => {
                let res = await authRequest(`http://localhost:4000/reservations/${r.id}`, "DELETE");
                if (res.ok) {
                    query("#reservations-list").removeChild(card);
                }
            };

            let onEdit = async () => {
                currentReservation = r;
                resetMessageBlock();
                dialogBg.classList.remove("hidden");
                dialogBg.classList.add("flex");

                // calculate duration in hours and minutes
                let durationMs = new Date(r.end_date) - new Date(r.start_date);
                let totalMinutes = Math.round(durationMs / 1000 / 60);
                let hours = Math.floor(totalMinutes / 60);
                let minutes = totalMinutes % 60;

                dialog.querySelector("#park-name").innerText = r.park_name;
                dialog.querySelector("#plate").value = r.plate_n;
                dialog.querySelector("#hours").value = parseInt(hours);
                dialog.querySelector("#minutes").value = parseInt(minutes);
            };

            let onActivate = async () => {
                let status = lockState === 'waiting' ? 'reserved' : 'waiting';
                let res = await authRequest(`http://localhost:4000/parkinglots/${r.gateway_id}/locks/${r.lock_id}`, "POST", { status: status });
                if (res.ok) {
                    getReservations();
                } else {
                    let error = await res.json();
                    console.error(error);
                }
            };

            let card = createReservationCard({
                lock: r.lock_id,
                plate_n: r.plate_n,
                park_name: r.park_name,
                start: new Date(r.start_date).toLocaleString(),
                end: new Date(r.end_date).toLocaleString(),
            }, onDelete, onEdit, onActivate, isActive, isLessThanTenMinOld, lockState);
            query("#reservations-list").appendChild(card);
        });
    }
}
getReservations();