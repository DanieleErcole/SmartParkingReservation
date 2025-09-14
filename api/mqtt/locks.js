"use strict";

import db from "../db/connection.js";
import { LockState, setStatus } from "../routes/parking_lots.js";

export const HEARTBEAT_INTERVAL = 20 * 1000;
const MISSED_LIMIT = 5;
const RECOVER_COUNT = 3; // Heartbeats to receive to recover from Out of order state

const recoverCounts = new Map();

async function changeReservedLock(old) {
    const res = await db("reservation")
        .where({ gateway_id: old.gateway_id, lock_id: lock_id })
        .where("start_date", "<=", db.fn.now())
        .where("end_date", ">", db.fn.now())
        .first();
    if (!res)
        return;

    const newLock = await db("parking_slot")
        .where({ gateway_id: old.gateway_id, status: LockState.Free })
        .first();

    if (!newLock) {
        console.log(`Lock ${old.lock_id} of ${old.gateway_id} went out of order, no free slots available, cancelling reservation...`);
        await db("reservation")
            .where({ id: res.id })
            .del();
    } else setStatus(old.gateway_id, newLock.lock_id, old.status); // It will be reserved or waiting
}

export async function checkMissedHeartbeats() {
    //console.log(`Checking last sent heartbeats...`);
    const locks = await db("parking_slot")
        .select("lock_id", "last_seen", "gateway_id", "status")
        .whereNot({ status: LockState.OutOfOrder });

    const unavailable = locks.filter((it) => {
        const elapsed = new Date() - it.last_seen;
        return elapsed > MISSED_LIMIT * HEARTBEAT_INTERVAL;
    });

    if (unavailable.length == 0) return;

    console.log(`${unavailable.length} locks have missed more than ${MISSED_LIMIT} heartbeats...`);
    await db("parking_slot")
        .whereIn(
            ["lock_id", "gateway_id"],
            unavailable.map((it) => [ it.lock_id, it.gateway_id ])
        ).update({ status: LockState.OutOfOrder });
    
    unavailable.forEach((it) => recoverCounts.set(it.lock_id, 0));
    // if a lock's status is reserved or waiting, change it if there's available slots and cancel the user's reservation 
    // otherwise
    unavailable.filter((it) => it.status === LockState.Reserved || it.status === LockState.Waiting).forEach(async (it) => {
        await changeReservedLock(it);
    });
}

export async function heartbeatReceived(gateway, locks, timestamp) {
    //console.log(`Received heartbeat from gateway ${gateway} with ${locks.length} locks...`);

    const updated = await db("parking_slot")
        .where({ gateway_id: gateway})
        .whereIn("lock_id", locks)
        .returning("lock_id", "status")
        .update({ last_seen: new Date(timestamp) });

    // I process the heartbeat of the locks that could have recovered from the out of order status
    const outOfOrder = updated.filter((it) => it.status === LockState.OutOfOrder);
    if (outOfOrder.length == 0) 
        return;

    outOfOrder.forEach((it) => {
        recoverCounts.set(it.lock_id, recoverCounts.get(it.lock_id) + 1);
    });

    const recovered = outOfOrder.filter((it) => recoverCounts.get(it.lock_id) >= RECOVER_COUNT);
    if (recovered.length == 0)
        return;

    console.log(`${recovered.length} locks have recovered after ${RECOVER_COUNT} successful heartbeats...`);
    await db("parking_slot")
        .where({ gateway_id: gateway })
        .whereIn("lock_id", recovered.map((it) => it.lock_id))
        .update({ status: LockState.Free });
    recovered.forEach((it) => recoverCounts.delete(it.lock_id));
}

export async function onStatusChange(gateway, lock, status) {
    if (!Object.values(LockState).includes(status))
            return;
    
    // If a lock is restarted after being repaired it will send a status change to free, I increase it's recovery count
    if (recoverCounts.has(lock)) {
        recoverCounts.set(lock, recoverCounts.get(lock) + 1);
        return;
    }

    await db("parking_slot")
        .where({ gateway_id: gateway, lock_id: lock })
        .update("status", status);
}