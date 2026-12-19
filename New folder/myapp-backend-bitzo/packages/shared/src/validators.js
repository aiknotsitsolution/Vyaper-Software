import mongoose from "mongoose";
import { z } from "zod";

const blank = (v) => (v === "" || v === null ? undefined : v);

export const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid id.");
export const optId = z.preprocess(blank, objectId.optional());
export const money = z.preprocess(blank, z.coerce.number().finite().min(0).optional());
export const moneyReq = z.coerce.number({ invalid_type_error: "Enter a valid amount." }).finite().min(0);
export const signedNumber = z.preprocess(blank, z.coerce.number().finite().optional());
export const optDate = z.preprocess(blank, z.coerce.date().optional());
export const text = (max = 500) => z.preprocess((v) => (v === null ? undefined : v), z.string().trim().max(max).optional());
export const reqText = (label = "Name", max = 200) => z.string({ required_error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max);
export const bool = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.boolean().optional());
export const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
