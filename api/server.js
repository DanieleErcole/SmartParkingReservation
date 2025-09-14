"use strict";

import express from "express";
import { unless } from "express-unless";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import * as auth from "./middlewares/auth.js";
import { errHandler } from "./middlewares/errors.js";
import { getLotById, getLockById, getReservationById } from "./routes/params.js";
import * as users from "./routes/users.js";
import * as parking from "./routes/parking_lots.js";
import * as reservations from "./routes/reservations.js";
import { rescheduleJobs } from "./utils/jobs.js";

auth.authenticate.unless = unless;

const app = express();

const allowedOrigins = ["http://localhost:8080", "http://localhost:5173", "http://localhost:4000"];

app.use(
    helmet(),
    cors({ 
        //origin: "http://localhost:4000",
        origin: function (origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true
    }),
    cookieParser(),
    express.json(),
    auth.authenticate.unless({
        path: [
            { url: "/user", methods: [ "POST" ] },
            "/user/login",
            "/user/refresh"
        ]
    })
);

const wrapRoute = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};
const wrapParam = fn => (req, res, next, value) => {
    Promise.resolve(fn(req, res, next, value)).catch(next);
};

app.param("id", wrapParam(getLotById));
app.param("lid", wrapParam(getLockById));
app.param("rid", wrapParam(getReservationById));

app.get("/user", wrapRoute((req, res) => res.json(req.user)));
app.post("/user", wrapRoute(users.create)); // Create a new user
app.post("/user/login", wrapRoute(users.login)); // Login into a new session (refresh + access token saves the info)
app.get("/user/refresh", wrapRoute(users.refresh)); // Regen a new access token
app.get("/user/logout", wrapRoute(users.logout)); // Invalidate the refresh token (session)

app.get("/parkinglots", wrapRoute(parking.parkingLots));
app.get("/parkinglots/:id", wrapRoute(parking.lotDetails));
app.get("/parkinglots/:id/locks/:lid", parking.getLockStatus);
app.post("/parkinglots/:id/locks/:lid", wrapRoute(parking.setLockStatus));

app.get("/reservations", wrapRoute(reservations.userReservations));
app.post("/reservations", wrapRoute(reservations.newReservation));
app.delete("/reservations/:rid", wrapRoute(reservations.deleteReservation));
app.post("/reservations/:rid", wrapRoute(reservations.editReservation));

app.use(errHandler);

await rescheduleJobs();

export default app;