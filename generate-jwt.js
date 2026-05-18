import jwt from "jsonwebtoken";
import fs from "fs";

const teamId = "XH3MSPWQV7";
const clientId = "com.steadyself";
const keyId = "UUU4S96HFD";

const privateKey = fs.readFileSync("./AuthKey.p8");

const token = jwt.sign({}, privateKey, {
  algorithm: "ES256",
  expiresIn: "180d",
  audience: "https://appleid.apple.com",
  issuer: teamId,
  subject: clientId,
  keyid: keyId,
});

console.log(token);
