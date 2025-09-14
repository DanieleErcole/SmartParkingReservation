"use strict";

import jwt from "jsonwebtoken";
import argon2 from "argon2";
import validator from "validator";
import { promisify } from "util";
import { readFileSync } from "node:fs";

import * as auth from "../middlewares/auth.js";
import db from "../db/connection.js";

const verifyAsync = promisify(jwt.verify);
// Minimum recommended argon2id options by OWASP
const argonOptions = {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
};

const key = readFileSync(process.env.KEY_FILE);

// Possible extension: detect when a different IP is used and force a re-authentication 
// (add the request ip == ipAddr db field)

export async function refresh(req, res) {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken || !validator.isJWT(refreshToken))
        return res.status(401).json({ msg: "Unauthenticated" });
    
    const refresh = await db("refresh_token")
        .select("token")
        .where({ token: refreshToken })
        .first();

    if (!refresh.token || refresh.token !== refreshToken)
        return res.status(403).json({ msg: "Invalid token" });

    try {
        const user = await verifyAsync(refreshToken, key);
        res.json({ accessToken: auth.genAccessToken(user) });
    } catch (err) {
        await db("refresh_token")
            .where({ token: refreshToken })
            .del(); // Delete the token if expired
        console.error("Invalid refresh token", err);
        return res.status(403).json({ msg: "Invalid/Expired token" });
    }
}

export async function create(req, res) {
    let { name, surname, email, psw } = req.body;

    if (!name || !surname || !email || !psw)
        return res.status(400).json({ msg: "Invalid credentials" });

    email = validator.normalizeEmail(email.trim());
    if (!validator.isEmail(email))
        return res.status(400).json({ msg: "Invalid email" });

    const dbUser = await db("customer").where({ email: email }).first();
    if (dbUser)
        return res.status(400).json({ msg: "The email already exists" });

    name = validator.escape(name.trim());
    if (name === "" || !validator.isAlpha(name))
        return res.status(400).json({ msg: "Invalid name" });

    surname = validator.escape(surname.trim());
    if (surname === "" || !validator.isAlpha(surname))
        return res.status(400).json({ msg: "Invalid surname" });

    psw = psw.trim();
    if (psw === "" || !validator.isStrongPassword(psw))
        return res.status(400).json({ 
            msg: "The password must contain at least: 1 lowercase and uppercase character, 1 number and 1 symbol. It must be at least 8 characters long" 
        });

    await db("customer").insert({ email: email, name: name, surname: surname, psw: await argon2.hash(psw, argonOptions) });
    res.send();
}

export async function login(req, res) {
    const { email, psw, rememberMe } = req.body;

    const dbUser = await db("customer")
        .where({ email: email })
        .first();

    if (!dbUser || !await argon2.verify(dbUser.psw, psw, argonOptions))
        return res.status(400).json({ msg: "Invalid credentials" });

    const user = { email: dbUser.email, name: dbUser.name, surname: dbUser.surname };
    const refreshToken = auth.genRefreshToken(user, rememberMe);
    const token = auth.genAccessToken(user);

    await db("refresh_token")
        .insert({ token: refreshToken, email: user.email, device: req.headers['user-agent'], ip_addr: req.ip });

    res.cookie("refreshToken", refreshToken, {
        //httpOnly: true,
        //secure: true,
        //sameSite: "Strict",
        maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 60 * 60 * 1000 // 30d : 1h
    });

    res.json({ accessToken: token });
}

export async function logout(req, res) {
    const refreshToken = req.cookies.refreshToken;
    await db("refresh_token")
        .where({ token: refreshToken })
        .del();
    res.send()
}

