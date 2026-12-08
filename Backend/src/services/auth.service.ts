import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { User, type IUser, type UserRole } from "../models/user.model.js";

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
    return jwt.sign(payload, env.jwtSecret || "dev_secret_fallback", {
      expiresIn: "7d",
    });
  }

  static async register(dto: RegisterDTO): Promise<AuthResponse> {
    const existing = await User.findOne({ email: dto.email.toLowerCase() });
    if (existing) {
      throw new AppError(400, "User with this email already exists");
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const roles: UserRole[] = ["student"];
    let teacherProfile = { status: "none" as const };

    if (dto.role === "teacher") {
      roles.push("teacher");
      teacherProfile = {
        status: "pending",
        bio: dto.bio || "",
        appliedAt: new Date(),
      } as any;
    }

    const user = await User.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      roles,
      teacherProfile,
    });

    const token = this.generateToken(user);
    return {
      token,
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
    const user = await User.findOne({ email: dto.email.toLowerCase() });
    if (!user) {
      throw new AppError(401, "Invalid email or password");
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) {
      throw new AppError(401, "Invalid email or password");
    }

    const token = this.generateToken(user);
    return {
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        roles: user.roles,
        teacherStatus: user.teacherProfile.status,
      },
    };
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
      bio: bio ?? "",
      appliedAt: new Date(),
    };
    await user.save();

    const token = this.generateToken(user);
    return {
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        roles: user.roles,
        teacherStatus: user.teacherProfile.status,
      },
    };
  }
}
