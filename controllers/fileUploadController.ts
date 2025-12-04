import { Request, Response } from "express";
import { sendResponse, HTTP_STATUS } from "../utils/response";
import S3Service from "../services/S3Service";

export const createUploadUrl = async (req: Request, res: Response) => {
    try {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };

        // Validate 
        if (!files || Object.keys(files).length === 0) {
            return sendResponse(
                res,
                HTTP_STATUS.BAD_REQUEST,
                "Please provide at least one file: bannerUrl or avatarUrl"
            );
        }

        // Check if 
        const hasBanner = files.bannerUrl && files.bannerUrl.length > 0;
        const hasAvatar = files.avatarUrl && files.avatarUrl.length > 0;
        const commonFile = files.file && files.file.length > 0;

        if (!hasBanner && !hasAvatar && !commonFile) {
            return sendResponse(
                res,
                HTTP_STATUS.BAD_REQUEST,
                "Invalid request. Allowed upload fields: bannerUrl or avatarUrl or file fields"
            );
        }
        let folder = "";
        let file: Express.Multer.File | undefined;

        if (hasBanner) {
            folder = "banner";
            file = files.bannerUrl[0];
        } else if (hasAvatar) {
            folder = "avatar";
            file = files.avatarUrl[0];
        } else if (commonFile) {
            folder = "lesson";
            file = files.file[0];
        }

        if (!file) {
            return sendResponse(
                res,
                HTTP_STATUS.BAD_REQUEST,
                "File not found. Upload using field name: bannerUrl or avatarUrl or file fields"
            );
        }

        // Upload to S3 
        const fileUrl = await S3Service.uploadFile(file, folder);

        return sendResponse(
            res,
            HTTP_STATUS.OK,
            "File uploaded successfully",
            { url: fileUrl, type: folder }
        );

    } catch (error) {
        console.error("Error uploading file:", error);
        return sendResponse(
            res,
            HTTP_STATUS.BAD_REQUEST,
            "Failed to upload file",
            null,
            error instanceof Error ? error.message : "Unknown error"
        );
    }
};


