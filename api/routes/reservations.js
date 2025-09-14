"use strict";

import validator from "validator";
import db from "../db/connection.js";
import { LockState, setStatus } from "./parking_lots.js";
import { scheduleEndJob } from "../utils/jobs.js";

export async function userReservations(req, res) {
    const reservations = await db("reservation as r")
        .join("parking", "r.gateway_id", "=", "parking.gateway_id")
        .select("r.*", "park_name")
        .where({ email: req.user.email });
    res.json(reservations);
}

export async function newReservation(req, res) {
    const { lotId, lock, plateN, end } = req.body;

    if (!lotId || !lock || !plateN || !end)
        return res.status(400).json({ msg: "Invalid input" });

    const endDate = new Date(validator.escape(end));
    const user = req.user;

    if (isNaN(endDate))
        return res.status(400).json({ msg: "Invalid date" });

    if (!validator.isAlphanumeric(plateN))
        return res.status(400).json({ msg: "Invalid plate number" });

    if (new Date() >= endDate)
        return res.status(400).json({ msg: "The reservation's end date cannot be in the past" });

    try {
        await setStatus(lotId, lock, LockState.Reserved);
        const r = await db("reservation")
            .insert({ 
                email: user.email,
                plate_n: validator.escape(plateN),
                end_date: endDate, 
                gateway_id: lotId, 
                lock_id: lock 
            })
            .returning("*");

        scheduleEndJob(r.at(0));
        res.send();
    } catch(err) {
        console.error(`Error while creating a new reservation: ${err}`);
        await setStatus(lotId, lock, LockState.Free, false);

        if (err.message === "CommandTimeout")
            return res.status(504).json({ msg: "Failed to reach the desired lock. Try again later..." });

        if (err.code == "23503") // Foreign key violation, the lock or gatweay doesn't exists
            return res.status(400).json({ msg: "The provided parking slot does not exists" });

        const msg = err.message.split(" - ").at(-1);
        if (msg === "PastDate")
            return res.status(400).json({ msg: "Cannot create a reservation in the past" });
        else if (msg === "Overlapping")
            return res.status(400).json({ msg: `Overlapping reservation for plate ${plateN}` });

        throw err;
    }
}

export async function deleteReservation(req, res) {
    const reservation = req.reservation;
    const tenMins = 10 * 60 * 1000;

    const dbRes = db("reservation")
        .where({ id: reservation.id, email: req.user.email })
        .first();
    if (!dbRes)
        return res.status(403).json({ msg: "Unauthorized operation" });

    if (new Date() - reservation.start_date > tenMins)
        return res.status(422).json({ msg: "Cannot cancel a reservation after 10 minutes from its starting time" });
    if (reservation.end_date <= new Date())
        return res.status(422).json({ msg: "Cannot cancel a past reservation" });

    await db("reservation")
        .where({ id: reservation.id })
        .del();

    await setStatus(reservation.gateway_id, reservation.lock_id, LockState.Free, false);

    res.send();
}

export async function editReservation(req, res) {
    const current = req.reservation;
    if (current.end_date < new Date())
        return res.status(422).json({ msg: "Cannot extend an ended reservation" });

    const { plateN, end } = req.body;
    if (!plateN && !end)
        return res.status(400).json({ msg: "Invalid input" });

    const endDate = new Date(validator.escape(end));
    
    if (end && isNaN(endDate))
        return res.status(400).json({ msg: "Invalid date" });

    if (end && endDate < new Date())
        return res.status(422).json({ msg: "The new end date cannot be in the past" });

    if (plateN && !validator.isAlphanumeric(plateN))
        return res.status(400).json({ msg: "Invalid plate number" });

    const r = await db("reservation")
        .where({ id: current.id })
        .update({ end_date: endDate, plate_n: plateN })
        .returning("*");
    if (current.end_date != r.end_date)
        scheduleEndJob(r.at(0));
    res.send();
}
