"use strict";

import mqtt from "mqtt";
import { checkMissedHeartbeats, heartbeatReceived, HEARTBEAT_INTERVAL, onStatusChange} from "./locks.js";

const GATEWAY_TOPIC_HEARTBEAT = "/+/heartbeat";
const GATEWAY_TOPIC_UP = "/+/up_link";
const GATEWAY_TOPIC_DOWN_ACK = "/+/down_link_ack";
export const GATEWAY_TOPIC_DOWN = "/+/down_link";

export const client = mqtt.connect(process.env.BROKER_URL);

client.on("connect", () => {
    console.log(`Connected to ${process.env.BROKER_URL} MQTT broker...`);

    client.subscribe(GATEWAY_TOPIC_HEARTBEAT, (err) => {
        if (!err)
            console.log(`Listening on ${GATEWAY_TOPIC_HEARTBEAT}...`);
    });

    client.subscribe(GATEWAY_TOPIC_UP, (err) => {
        if (!err)
            console.log(`Listening on ${GATEWAY_TOPIC_UP}...`);
    });

    client.subscribe(GATEWAY_TOPIC_DOWN_ACK, (err) => {
        if (!err)
            console.log(`Listening on ${GATEWAY_TOPIC_DOWN_ACK}...`);
    });
});

client.on("message", async (topic, msg) => {
    let payload;
    try {
        payload = JSON.parse(msg.toString());
    } catch (err) {
        console.error(`Invalid MQTT payload on topic ${topic}: ${err}`);
        return;
    }

    const id = parseInt(topic.split('/')[1]);

    if (topic == GATEWAY_TOPIC_DOWN_ACK.replace("+", id)) 
        return;

    if (topic == GATEWAY_TOPIC_UP.replace("+", id)) {
        await onStatusChange(id, payload.lock, payload.status);
        return;
    }

    if (topic == GATEWAY_TOPIC_HEARTBEAT.replace("+", id)) {
        const { timestamp, locks } = payload;
        await heartbeatReceived(id, locks, timestamp);
        return;
    }
});

setInterval(async () => {
    await checkMissedHeartbeats();
}, HEARTBEAT_INTERVAL);

export async function awaitAck(gateway, lockId) {
    return await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("CommandTimeout")), 5000); // 5 seconds to receive an ack message

        let ackListener = (topic, msg) => {
            const { lock } = JSON.parse(msg.toString());
            const id = parseInt(topic.split('/')[1]);

            if (topic == GATEWAY_TOPIC_DOWN_ACK.replace("+", id) && lockId == lock && gateway == id) {
                clearTimeout(timeout);
                client.off("message", ackListener);
                return resolve();
            }
        }

        client.on("message", ackListener);
    });
}