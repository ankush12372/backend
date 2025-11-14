import { Request, Response } from "express";
import { sendResponse, HTTP_STATUS } from "../utils/response";
import S3Service from "../services/S3Service";

export const createUploadUrl = async (req: Request, res: Response) => {
    try {

        const files = req.files as { [fieldname: string]: Express.Multer.File[] };

        if (!files || !files.file || files.file.length === 0) {
            return sendResponse(
                res,
                HTTP_STATUS.BAD_REQUEST,
                "No file provided"
            );
        }

        // Upload the first file 
        const file = files.file[0];
        const fileUrl = await S3Service.uploadFile(file, "lessons");

        return sendResponse(
            res,
            HTTP_STATUS.OK,
            "File uploaded successfully",
            { url: fileUrl }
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
