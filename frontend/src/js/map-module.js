import L from "leaflet";
import { authRequest } from "./auth-module.js";

function makeMarker(location, park, onClick) {
    let icon = L.icon({
        iconUrl: '/marker.png',
        iconSize: [38, 42],
        iconAnchor: [19, 42],
        shadowAnchor: [12, 42],
        shadowUrl: '/marker-shadow.png',
        shadowSize: [38, 42]
    })
    let marker = L.marker(location, {icon: icon});

    marker.on('click', onClick);

    return marker;
}

async function searchMarkers(bounds) {
    let boundData = {
        upperLeftLat: bounds.getNorthWest().lat,
        upperLeftLong: bounds.getNorthWest().lng,
        bottomRightLat: bounds.getSouthEast().lat,
        bottomRightLong: bounds.getSouthEast().lng
    }
    const query = new URLSearchParams(boundData).toString();

    // query params
    let res = await authRequest(`http://localhost:4000/parkinglots?${query}`);
    if(res.ok){
        return res.json();
    }

    return [];
}

async function requestParkDetails(id) {
    let res = await authRequest(`http://localhost:4000/parkinglots/${id}`);
    if(res.ok){
        return res.json();
    }

    return [];
}

export { makeMarker, searchMarkers, requestParkDetails };