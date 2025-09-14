const mqtt = require("mqtt");

const gateway = "1"
const BROKER_URL = "mqtt://localhost:2000";

const GATEWAY_TOPIC_DOWN = "/+/down_link";

const client = mqtt.connect(BROKER_URL);

const lock = process.argv[2] || 1;
const status = process.argv[3] || "free";

client.on("connect", () => {
    console.log(`Connected to MQTT broker`);

    client.publish(GATEWAY_TOPIC_DOWN.replace("+", gateway), JSON.stringify({
        lock: lock,
        status: status
    }), (err) => {
        if (!err) console.log("Status set command sent");
        client.end();
    });
});

