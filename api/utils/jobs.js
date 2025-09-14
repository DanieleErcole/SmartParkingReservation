import schedule from "node-schedule";
import db from "../db/connection.js";
import { LockState, setStatus } from "../routes/parking_lots.js";

async function onExpiration(res) {
    const lock = await db("reservation as r")
        .join("parking_slot as p", function () {
            this.on("r.gateway_id", "=", "p.gateway_id").andOn("r.lock_id", "=", "p.lock_id")
        })
        .where({ id: res.id, end_date: res.end_date }) // If the user extended the reservation this will fail
        .where((builder) => {
            builder.where({ status: LockState.Reserved }).orWhere({ status: LockState.Waiting })
        })
        .first();
    if (!lock) {
        console.log("There's no lock");
        return;
    }
    await setStatus(res.gateway_id, res.lock_id, LockState.Free, false);
}

export function scheduleEndJob(res) {
    schedule.scheduleJob(res.end_date, async () => await onExpiration(res));
}

export async function rescheduleJobs() {
    const currentReservations = await db("reservation")
        .where("end_date", ">", db.fn.now());
    currentReservations.forEach((it) => scheduleEndJob(it));

    const expiredReservations = await db("reservation as r")
        .join("parking_slot as p", function () {
            this.on("r.gateway_id", "=", "p.gateway_id").andOn("r.lock_id", "=", "p.lock_id")
        })
        .where("end_date", "<", db.fn.now())
        .where((builder) => {
            builder.where({ status: LockState.Reserved }).orWhere({ status: LockState.Waiting })
        });
    expiredReservations.forEach(async (it) => {
        await setStatus(it.gateway_id, it.lock_id, LockState.Free, false);
    });
}