import { Schema, model, models } from "mongoose";

const authTokenSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  purpose: { type: String, enum: ["email_verification", "password_reset"], required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });
authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthToken = models.AuthToken || model("AuthToken", authTokenSchema);
