"use strict";

import jwt from "jsonwebtoken";
import { promisify } from "util";
import { readFileSync } from "node:fs";

const verifyAsync = promisify(jwt.verify);

const key = readFileSync(process.env.KEY_FILE);

export async function authenticate(req, res, next) {
    const header = req.headers["authorization"];
    const token = header && header.split(" ")[1];

    if (!token)
        return res.status(401).json({ msg: "Unauthenticated" });

    try {
        req.user = await verifyAsync(token, key);
        delete req.user.exp;
        delete req.user.iat;
        next();
    } catch (err) {
        console.error("Invalid token", err);
        return res.status(403).json({ msg: "Invalid/Expired token" });
    }
}

export function genAccessToken(user) {
    delete user.exp;
    delete user.iat;

    return jwt.sign(
        user,
        key,
        { expiresIn: "10m" }
    );
}

export function genRefreshToken(user, rememberMe) {
    delete user.exp;
    delete user.iat;

    return jwt.sign(
        user,
        key,
        { expiresIn: rememberMe ? "30d" : "1h" }
    );
}