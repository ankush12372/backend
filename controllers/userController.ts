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
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        "User not authenticated"
      );
    }

    const userId = String(req.user.id);
    const updateData = req.body.updateData || req.body;

    const allowedFields = [
      "fullName",
      "avatarUrl",
      "bioText",
      "interests",
      "skills",
      "bioCompleted",
      "termsAccepted",
      "role"
    ];

    const filteredUpdateData: Record<string, any> = {};
    for (const field of allowedFields) {
      if (field in updateData) {
        filteredUpdateData[field] = updateData[field];
      }
    }

    // Password update
    if (updateData.password) {
      const salt = await bcrypt.genSalt(10);
      filteredUpdateData.password = await bcrypt.hash(updateData.password, salt);
    }

    // Check if role is being updated to pilot
    const isBecomingPilot = updateData.role === 'pilot';
    let shouldJoinDefaultCommunity = false;

    if (isBecomingPilot) {
      const currentUser = await prisma.user.findUnique({
        where: { id: userId as any }
      });
      // Only join if they weren't already a pilot
      if (currentUser && currentUser.role !== 'pilot') {
        shouldJoinDefaultCommunity = true;
      }
    }

    // Auto-set bioCompleted if bioText + interests + skills exist
    const hasBioText = (filteredUpdateData.bioText ?? "").trim() !== "";
    const hasInterests =
      Array.isArray(filteredUpdateData.interests) &&
      filteredUpdateData.interests.length > 0;
    const hasSkills =
      Array.isArray(filteredUpdateData.skills) &&
      filteredUpdateData.skills.length > 0;

    if (hasBioText && hasInterests && hasSkills) {
      filteredUpdateData.bioCompleted = true;
    } else if ("bioText" in filteredUpdateData || "interests" in filteredUpdateData || "skills" in filteredUpdateData) {
      filteredUpdateData.bioCompleted = false;
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId as any },
      data: filteredUpdateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        bioText: true,
        interests: true,
        skills: true,
        bioCompleted: true,
        termsAccepted: true,
        createdAt: true,
        updatedAt: true,
        role: true,
      },
    });

    // Auto-join default community if user became pilot
    if (shouldJoinDefaultCommunity) {
      const defaultCommunity = await prisma.community.findFirst({
        where: { isDefaultCommunity: true }
      });

      if (defaultCommunity) {
        // Check if not already a member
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
              role: 'member'
            }
          });

          await prisma.community.update({
            where: { id: defaultCommunity.id },
            data: { memberCount: { increment: 1 } }
          });
        }
      }
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      "Profile updated successfully",
      updatedUser
    );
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

//