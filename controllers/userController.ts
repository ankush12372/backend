import { Request, Response } from 'express';
import prisma from '../config/database';
import { IUser } from '../interfaces/user.interface';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import bcrypt from 'bcryptjs';
import googleAuthService from '../services/googleAuthService';
import FaceBookAuthService from '../services/FaceBookAuthService';

export const createUser = async (req: Request, res: Response) => {
  try {
    const userData: IUser = req.body;
    // Only allow fields from the new model
    const {
      fullName, email, password, termsAccepted,
      googleId, facebookId, instagramId, appleId, avatarUrl, loginMethod, role, bioText, interests, skills, bioCompleted
    } = userData;

    // Default to a placeholder if no password provided (required by schema)
    let hashedPassword = 'NO_PASSWORD_PROVIDED';
    if (password) {
      const salt = await bcrypt.genSalt(10);
      hashedPassword = await bcrypt.hash(password, salt);
    }

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        password: hashedPassword,
        termsAccepted,
        googleId,
        facebookId,
        instagramId,
        appleId,
        avatarUrl,
        loginMethod,
        role,
        bioText,
        interests,
        skills,
        bioCompleted
      },
    });

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'User created successfully',
      user
    );
  } catch (error) {
    console.error('Error creating user:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to create user',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const getUsers = async (_req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany();
    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Users retrieved successfully',
      users
    );
  } catch (error) {
    console.error('Error fetching users:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch users',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const getUserById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: id as any },
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'User not found'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'User retrieved successfully',
      user
    );
  } catch (error) {
    console.error('Error fetching user:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch user',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userData: Partial<IUser> = req.body;
    // Only allow fields from the new model
    const {
      fullName, email, password, termsAccepted,
      googleId, facebookId, instagramId, appleId, avatarUrl, loginMethod, role, bioText, interests, skills, bioCompleted
    } = userData;

    // Only hash password if provided for updates
    let hashedPassword = undefined;
    if (password) {
      const salt = await bcrypt.genSalt(10);
      hashedPassword = await bcrypt.hash(password, salt);
    }

    const user = await prisma.user.update({
      where: { id: id as any },
      data: {
        fullName,
        email,
        password: hashedPassword,
        termsAccepted,
        googleId,
        facebookId,
        instagramId,
        appleId,
        avatarUrl,
        loginMethod,
        role,
        bioText,
        interests,
        skills,
        bioCompleted
      },
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'User updated successfully',
      user
    );
  } catch (error) {
    console.error('Error updating user:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update user',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.user.delete({
      where: { id: id as any },
    });


    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'User deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting user:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete user',
      null,
      error instanceof Error ? error.message : 'Unknown error'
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
    // Check if data is wrapped in updateData or directly in request body
    const updateData = req.body.updateData || req.body;

    // Debug logs to see what data is being received
    console.log('Request body:', JSON.stringify(req.body));
    console.log('Update data extracted:', JSON.stringify(updateData));

    const allowedFields = [
      "fullName",
      "avatarUrl",
      "bioText",
      "interests",
      "skills",
      "bioCompleted",
      "termsAccepted",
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

    // ✅ Auto-set bioCompleted if bioText + interests + skills exist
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
      // If user is updating these fields but not all are filled, mark false
      filteredUpdateData.bioCompleted = false;
    }

    // Log the filtered data that will be used for update
    console.log('Filtered update data:', JSON.stringify(filteredUpdateData));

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

