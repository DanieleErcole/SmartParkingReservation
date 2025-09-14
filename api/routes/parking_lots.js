"use strict";

import db from "../db/connection.js";
import { client , awaitAck, GATEWAY_TOPIC_DOWN } from "../mqtt/mqtt.js";

export const LockState = Object.freeze({
    Free: "free",
    Reserved: "reserved",
    Waiting: "waiting",
    Occupied: "occupied",
    OutOfOrder: "out of order"
});

export async function parkingLots(req, res) {
    const upperLeftLat = req.query.upperLeftLat;
    const upperLeftLong = req.query.upperLeftLong;
    const bottomRightLat = req.query.bottomRightLat;
    const bottomRightLong = req.query.bottomRightLong;

    let query = db("parking");
    if (upperLeftLat && upperLeftLong && bottomRightLat && bottomRightLong)
        query = query
            .whereBetween("latitude", [bottomRightLat, upperLeftLat])
            .whereBetween("longitude", [upperLeftLong, bottomRightLong]);

    res.json(await query);
}

export async function lotDetails(req, res) {
    res.json({
        park_name: req.parkingLot.park_name,
        open_time: req.parkingLot.open_time,
        close_time: req.parkingLot.close_time,
        fee: req.parkingLot.fee,
        freeSlots: await db("parking_slot")
            .select("lock_id")
            .where({ gateway_id: req.parkingLot.gateway_id, status: LockState.Free })
    });
}

export function getLockStatus(req, res) {
    res.json({ status: req.lock.status });
}

export async function setStatus(gateway, lock, status, waitForAck = true) {
    client.publish(GATEWAY_TOPIC_DOWN.replace("+", gateway), JSON.stringify({ 
        lock: lock,
        status: status
    }), { qos: 2 });
    if (waitForAck)
        await awaitAck(gateway, lock);
}

export async function setLockStatus(req, res) {
    const gateway = req.params.id;
    const lock = req.params.lid;

    // Get the closest (future or current) reservation done by that user on that lock
    const reservation = await db("reservation as r")
        .join("parking_slot as p", function () {
            this.on("r.gateway_id", "=", "p.gateway_id").andOn("r.lock_id", "=", "p.lock_id")
        })
        .where({ "r.gateway_id": gateway, "r.lock_id": lock, "email": req.user.email })
        .where("end_date", ">=", db.fn.now())
        .where("start_date", "<=", db.fn.now())
        .whereNot({ status: LockState.Occupied })
        .orderBy("end_date", "asc")
        .first();
    if (!reservation)
        return res.status(403).json({ msg: "Unauthorized command" });

    if (!Object.values(LockState).includes(req.body.status))
        return res.status(422).json({ msg: "Invalid status" });

    try {
        await setStatus(gateway, lock, req.body.status);
    } catch (err) {
        return res.status(504).json({ msg: "Command execution timeout" });
    }
    res.send();
}