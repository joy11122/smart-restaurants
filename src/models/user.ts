import { Schema, model, models } from "mongoose";
const userSchema = new Schema({
  name: { type: String, trim: true, maxlength: 120, default: "" },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  image: { type: String, default: "" },
  emailVerified: { type: Date, default: null },
  passwordHash: { type: String, select: false, default: undefined },
  platformRole: { type: String, enum: ["user", "admin"], default: "user", required: true },
}, { timestamps: true, versionKey: false });
userSchema.index({ email: 1 }, { unique: true });
export const User = models.User || model("User", userSchema);
