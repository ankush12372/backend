import { Request, Response } from 'express';
import prisma from '../config/database';
import { IUser } from '../interfaces/user.interface';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import bcrypt from 'bcryptjs';
import googleAuthService from '../services/googleAuthService';
import FaceBookAuthService from '../services/FaceBookAuthService';

export const updateProfile = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authenticated");
    }

    const userId = String(req.user.id);
    // Support multiple body formats
    const updateData = req.body.updateData ?? req.body.updatedData ?? req.body;

    if (!updateData || typeof updateData !== "object") {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Invalid request format. Expected JSON object.");
    }
    // Allowed fields only
    const allowedFields = [
      "fullName",
      "avatarUrl",
      "bioText",
      "interests",
      "skills",
      "bioCompleted",
      "termsAccepted",
      "role",
      "bannerUrl",
      "location",
      "occupation",
      "time"
    ];

    const filteredUpdateData: Record<string, any> = {};
    for (const field of allowedFields) {
      if (field in updateData) {
        filteredUpdateData[field] = updateData[field];
      }
    }
    //for password api
    if (updateData.password) {
      if (!updateData.oldPassword) {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Old password is required to set a new password.");
      }

      const existingUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!existingUser) {
        return sendResponse(res, HTTP_STATUS.NOT_FOUND, "User not found");
      }

      const match = await bcrypt.compare(updateData.oldPassword, existingUser.password);
      if (!match) {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Old password is incorrect");
      }

      const salt = await bcrypt.genSalt(10);
      filteredUpdateData.password = await bcrypt.hash(updateData.password, salt);
    }

    const isBecomingPilot = updateData.role === "pilot";
    let shouldJoinDefaultCommunity = false;
    if (isBecomingPilot) {
      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      if (currentUser && currentUser.role !== "pilot") {
        shouldJoinDefaultCommunity = true;
      }
    }

    const hasBioText = (filteredUpdateData.bioText ?? "").trim() !== "";
    const hasInterests = Array.isArray(filteredUpdateData.interests) && filteredUpdateData.interests.length > 0;
    const hasSkills = Array.isArray(filteredUpdateData.skills) && filteredUpdateData.skills.length > 0;
    if (hasBioText && hasInterests && hasSkills) {
      filteredUpdateData.bioCompleted = true;
    }
    //for sessions 
    const sessionsInput = Array.isArray(updateData.sessions) ? updateData.sessions : [];
    const sessionCreates: { timeing: string; price: number; date: Date; status?: boolean }[] = [];

    for (const s of sessionsInput) {
      if (!s || typeof s !== "object") {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Each session must be an object.");
      }

      const { timeing, price, date } = s as any;

      if (typeof timeing !== "string" || timeing.trim() === "") {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Session timeing is required and must be a string.");
      }

      const parsedPrice = Number(price);
      if (Number.isNaN(parsedPrice)) {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Session price must be a number.");
      }
      const parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) {
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Session date is invalid. Use ISO format (YYYY-MM-DD).");
      }

      sessionCreates.push({
        timeing: timeing.trim(),
        price: parsedPrice,
        date: parsedDate,
        status: true,
      });
    }
    const prismaUpdateData: any = { ...filteredUpdateData };
    if (sessionCreates.length > 0) {

      prismaUpdateData.sessions = { create: sessionCreates };
    }

    // Perform update 
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: prismaUpdateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        bannerUrl: true,
        bioText: true,
        interests: true,
        skills: true,
        bioCompleted: true,
        termsAccepted: true,
        createdAt: true,
        updatedAt: true,
        role: true,
        location: true,
        occupation: true,
        sessions: {
          orderBy: { createdAt: "desc" },
          take: sessionCreates.length > 0 ? sessionCreates.length : 0,
          select: { id: true, timeing: true, date: true, price: true, status: true }
        }
      },
    });

    // Auto join default community 
    if (shouldJoinDefaultCommunity) {
      const defaultCommunity = await prisma.community.findFirst({ where: { isDefaultCommunity: true } });
      if (defaultCommunity) {
        const existingMember = await prisma.communityMember.findUnique({
          where: {
            communityId_userId: {
              communityId: defaultCommunity.id,
              userId: userId
            }
          }
        });

        if (!existingMember) {
          await prisma.communityMember.create({
            data: {
              communityId: defaultCommunity.id,
              userId: userId,
              role: "member"
            }
          });

          await prisma.community.update({
            where: { id: defaultCommunity.id },
            data: { memberCount: { increment: 1 } }
          });
        }
      }
    }

    return sendResponse(res, HTTP_STATUS.OK, "Profile updated successfully", updatedUser);

  } catch (error) {
    console.error("Error updating profile:", error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      "Unable to update profile",
      null,
      error instanceof Error ? error.message : "Unknown error"
    );
  }
};

//user exist 
export const userExist = async (req: Request, res: Response) => {
  try {
    const { loginMethod, token } = req.body;

    if (!loginMethod || !token) {
      return sendResponse(
        res,
        HTTP_STATUS.VALIDATION_ERROR,
        "Login method and token are required"
      );
    }

    let email: string | undefined;

    switch (loginMethod.toLowerCase()) {
      case "google":
        const googleUser = await googleAuthService.verifyGoogleToken(token);
        email = googleUser.email;
        break;

      case "facebook":
        const fbUser = await FaceBookAuthService.verifyFacebookToken(token);
        email = fbUser.email;
        break;

      case "instagram":
        return sendResponse(
          res,
          HTTP_STATUS.BAD_REQUEST,
          "Instagram login not implemented yet",
          { exist: false }
        );

      default:
        return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Invalid login method", {
          exist: false,
        });
    }

    if (!email) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Unable to fetch email from token", {
        exist: false,
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (user) {
      const isSameMethod = user.loginMethod === loginMethod.toLowerCase();

      if (isSameMethod) {
        return sendResponse(res, HTTP_STATUS.OK, "User exists", {
          exist: true,
          sameMethod: true,
        });
      }

      return sendResponse(res, HTTP_STATUS.OK, "User exists with a different login method", {
        exist: true,
        sameMethod: false,
        existingMethod: user.loginMethod,
      });
    }

    return sendResponse(res, HTTP_STATUS.OK, "User does not exist", {
      exist: false,
    });
  } catch (error: any) {
    return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER, "Something went wrong", {
      exist: false,
      error: error.message,
    });
  }
};

// Get all available interests (static list)
export const getInterests = async (req: Request, res: Response) => {
  try {
    const interests = [
      { id: "finance", label: "Finance" },
      { id: "ai", label: "AI" },
      { id: "stocks", label: "Stocks" },
      { id: "startup", label: "Startup" },
      { id: "crypto", label: "Crypto" },
      { id: "languages", label: "Languages" },
      { id: "politics", label: "Politics" },
      { id: "investing", label: "Investing" },
      { id: "trading", label: "Trading" },
      { id: "health", label: "Health" },
      { id: "creativity", label: "Creativity" },
      { id: "ui-ux", label: "UI/UX" }
    ];

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      "Interests retrieved successfully",
      interests
    );
  } catch (error) {
    console.error("Error fetching interests:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Unable to fetch interests",
      null,
      error instanceof Error ? error.message : "Unknown error"
    );
  }
};