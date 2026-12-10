import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env, getJwtSecret } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  User,
  type ITeacherProfile,
  type IUser,
  type UserRole,
} from "../models/user.model.js";

export interface RegisterDTO {
  name: string;
  email: string;
  password: string;
  role?: "student" | "teacher";
  bio?: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    roles: UserRole[];
    teacherStatus: string;
  };
}

export class AuthService {
  private static generateToken(user: IUser): string {
    const payload = {
      id: user._id.toString(),
      email: user.email,
      roles: user.roles,
    };
    return jwt.sign(payload, getJwtSecret(), {
      expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
    });
  }

  private static validateRegistration(dto: RegisterDTO): void {
    const name = dto.name.trim();
    const email = dto.email.trim().toLowerCase();
    if (name.length < 2 || name.length > 80) {
      throw new AppError(400, "Name must be between 2 and 80 characters");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, "A valid email address is required");
    }
    if (dto.password.length < 8 || dto.password.length > 128) {
      throw new AppError(400, "Password must be between 8 and 128 characters");
    }
  }

  static async register(dto: RegisterDTO): Promise<AuthResponse> {
    this.validateRegistration(dto);

    const email = dto.email.trim().toLowerCase();
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError(400, "User with this email already exists");
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const roles: UserRole[] = ["student"];
    let teacherProfile: ITeacherProfile = { status: "none" };

    if (dto.role === "teacher") {
      roles.push("teacher");
      teacherProfile = {
        status: "pending",
        bio: dto.bio?.trim() || undefined,
        appliedAt: new Date(),
      };
    }

    try {
      const user = await User.create({
        name: dto.name.trim(),
        email,
        passwordHash,
        roles,
        teacherProfile,
      });

      return this.toAuthResponse(user);
    } catch (err) {
      // Unique index race: two concurrent registrations for the same email.
      if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
        throw new AppError(400, "User with this email already exists");
      }
      throw err;
    }
  }

  private static toAuthResponse(user: IUser): AuthResponse {
    return {
      token: this.generateToken(user),
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        roles: user.roles,
        teacherStatus: user.teacherProfile.status,
      },
    };
  }

  static async login(dto: LoginDTO): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError(401, "Invalid email or password");
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) {
      throw new AppError(401, "Invalid email or password");
    }

    return this.toAuthResponse(user);
  }

  static async getMe(userId: string) {
    const user = await User.findById(userId).select("-passwordHash");
    if (!user) {
      throw new AppError(404, "User not found");
    }
    return user;
  }

  static async applyAsTeacher(userId: string, bio?: string): Promise<AuthResponse> {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError(404, "User not found");
    }
    if (user.roles.includes("teacher")) {
      throw new AppError(400, `Teacher application already ${user.teacherProfile.status}`);
    }

    user.roles.push("teacher");
    user.teacherProfile = {
      status: "pending",
      bio: bio?.trim() || undefined,
      appliedAt: new Date(),
    };
    await user.save();

    return this.toAuthResponse(user);
  }
}
