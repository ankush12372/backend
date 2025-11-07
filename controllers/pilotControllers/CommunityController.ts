import { Request, Response } from 'express';
import prisma from '../../config/database';
import { sendResponse, HTTP_STATUS } from '../../utils/response';

export const create = async (req: Request, res: Response) => {
    try {
        const { name, description } = req.body;
        const user_id = req.user?.id; // from auth middleware
        const thumbnail = req.body.thumbnail || null; // optional, can be null

        // Validation
        if (!name || !description) {
            return sendResponse(res, HTTP_STATUS.VALIDATION_ERROR, "Name and description are required");
        }

        if (!user_id) {
            return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authenticated");
        }

        // Create community user
        const newCommunity = await prisma.communityUser.create({
            data: {
                name,
                description,
                userId:user_id,
                thumbnail
            },
        });

        return sendResponse(res, HTTP_STATUS.CREATED, "Community created successfully", newCommunity);
    } catch (error) {
        console.error("Error creating community:", error);
        return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER, "Error creating community");
    }
};
