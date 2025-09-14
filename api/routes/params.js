"use strict";

import db from "../db/connection.js";

export async function getLotById(req, res, next, id) {
    if (req.method == "POST")
        return next();

    const parkingLot = await db("parking")
        .where({ gateway_id: id })
        .first();
    
    if (!parkingLot)
        return res.status(404).json({ msg: "Parking lot not found" });
    
    req.parkingLot = parkingLot;
    next();
}

export async function getLockById(req, res, next, id) {
    if (req.method == "POST")
        return next();

    const lock = await db("parking_slot")
        .where({ gateway_id: req.parkingLot.gateway_id, lock_id: id })
        .first();
    
    if (!lock)
        return res.status(404).json({ msg: "Lock not found" });

    req.lock = lock;
    next();
}

export async function getReservationById(req, res, next, id) {
    const reservation = await db("reservation")
        .where({ id: id })
        .first();

    if (!reservation)
        return res.status(400).json({ msg: "Invalid ID supplied" });

    req.reservation = reservation;
    next();
}
