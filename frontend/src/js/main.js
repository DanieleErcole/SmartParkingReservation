import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { query } from "./util-module.js";
import { createParkingCard, closeOverlay } from "./dom-module.js";
import { loginGate } from "./auth-module.js";
import { makeMarker, searchMarkers, requestParkDetails } from "./map-module.js";

let user = await loginGate();
if(!user) {
    window.location.href = "/";
    throw new Error("Not logged in");
}
// can pass the error message to login page

let userSpan = query("#user");
userSpan.innerText = `${user.name} ${user.surname}`;

let parks = new Map();

const map = L.map('map').setView([0, 0], 3);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

searchMarkers(map.getBounds()).then(data => {
    updateLots(data);
});

map.on('moveend', () => {
    searchMarkers(map.getBounds().pad(0.5)).then(data => {
        updateLots(data);
    });
});

window.onload = () => {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            console.log("Ciao");
            map.setView([lat, lng], 13);
        });
    }
}

function updateLots(data){
    data = data.map(park => ({
        id: park.gateway_id,
        name: park.park_name,
        hours: {start: park.open_time.slice(0, 5), 
            end: park.close_time.slice(0, 5)},
        status: park.open,
        price: park.fee,
        location: [park.latitude, park.longitude]
    }));

    // delete parks that are no longer present
    let dataIds = new Set(data.map(p => p.id));
    for(let key of parks.keys()){
        if(!dataIds.has(key)){
            let park = parks.get(key);
            park.marker.removeFrom(map);
            parks.delete(key);
        }
    }

    data.forEach(park => {
        // if is already present, update info
        if(parks.has(park.id)){
            let existingPark = parks.get(park.id);
            existingPark.name = park.name;
            existingPark.hours = park.hours;
            existingPark.status = park.status;
            existingPark.price = park.price;
            existingPark.location = park.location;
            return;
        }

        parks.set(park.id, park);
        if(park.marker){
            park.marker.removeFrom(map);
            park.marker = null;
        }

        let marker = makeMarker(park.location, park, async () => {
            // On marker click
            closeOverlay();

            let parkData = await requestParkDetails(park.id);

            let overlay = query("#bottom-overlay");
            let card = createParkingCard(park, parkData.freeSlots);

            card.querySelector(".btn-close").onclick = () => {
                overlay.removeChild(card);
            };
            overlay.appendChild(card);
        });
        park.marker = marker;
        marker.addTo(map);
    });
}