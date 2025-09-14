const mqtt = require("mqtt");

const LockState = Object.freeze({
    Free: "free",
    Reserved: "reserved",
    Waiting: "waiting",
    Occupied: "occupied",
    OutOfOrder: "out of order"
});

const LOCK_ID = process.argv[2];
const BROKER_URL = process.env.BROKER_URL;

const HEARTBEAT_TOPIC_UP = "/up_link/heartbeat";
const HEARTBEAT_TOPIC_DOWN = "/down_link/heartbeat";
const STATUS_TOPIC_UP = `/${LOCK_ID}/up_link`;
const STATUS_TOPIC_DOWN = `/${LOCK_ID}/down_link`;
const STATUS_TOPIC_ACK = `/${LOCK_ID}/down_link_ack`;

let state = LockState.Free;
let nextState = state;
const client = mqtt.connect(BROKER_URL);

const logPrefix = `[Lock ${LOCK_ID}]`;

client.on("connect", () => {
    console.log(`${logPrefix} Connected to MQTT broker`);

    client.subscribe(HEARTBEAT_TOPIC_DOWN, (err) => {
        if (!err) console.log(`${logPrefix} Listening on ${HEARTBEAT_TOPIC_DOWN}`);
    });

    client.subscribe(STATUS_TOPIC_DOWN, (err) => {
        if (!err) console.log(`${logPrefix} Listening on ${STATUS_TOPIC_DOWN}`);
    });

    setTimeout(() => {
        publishStatus();
    }, 2000);
});

client.on("message", (topic, message) => {
    let payload;
    try {
        payload = JSON.parse(message.toString());
    } catch (e) {
        console.warn(`${logPrefix} Invalid payload (not JSON), ignored: ${message.toString()}`);
        return;
    }

    if (topic === HEARTBEAT_TOPIC_DOWN)
        if (payload.id === -1)  // The gateway sends heartbeat broadcast with id = -1
            publishHeartbeat();

    if (topic === STATUS_TOPIC_DOWN) {
        if (payload.status) {
            if (payload.status === LockState.Free || payload.status === LockState.Reserved)
                nextState = payload.status;
            
            if (state === LockState.Occupied) // We have to simulate the car entering and leaving so it will be a message
                state = nextState;
            else state = payload.status;
            console.log(`${logPrefix} State changed to: ${state}`);

            publishStatus();

            client.publish(STATUS_TOPIC_ACK, JSON.stringify({
                id: LOCK_ID,
                status: state,
            }), { qos: 2, retain: true });
        }
    }
});

function publishStatus() {
    client.publish(STATUS_TOPIC_UP, JSON.stringify({
        id: LOCK_ID,
        status: state,
    }), { qos: 2, retain: true });
}

function publishHeartbeat() {
    client.publish(HEARTBEAT_TOPIC_UP, JSON.stringify({
        id: LOCK_ID,
    }));
}
