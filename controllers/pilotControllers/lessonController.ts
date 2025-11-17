import { Request, Response } from 'express';
import prisma from '../../config/database';
import { sendResponse, HTTP_STATUS } from '../../utils/response';
import S3Service from "../../services/S3Service";

export const createLesson = async (req: Request, res: Response) => {
    try {
        const { title, description, thumbNail, introVideo, modules } = req.body;
        if (!title || typeof title !== "string" || title.trim() === "") {
            return res.status(400).json({ error: "Lesson title is required" });
        }

        if (!modules || !Array.isArray(modules) || modules.length === 0) {
            return res.status(400).json({ error: "At least one module is required" });
        }

        for (const [index, module] of modules.entries()) {
            if (!module.moduleNumber || module.moduleNumber.trim() === "") {
                return res.status(400).json({ error: `Module ${index + 1} title is required` });
            }

            if (!module.fileType || !["Video", "Pdf", "Assignment"].includes(module.fileType)) {
                return res.status(400).json({ error: `Module ${index + 1} has invalid file type` });
            }

            if (!module.url || module.url.trim() === "") {
                return res.status(400).json({ error: `Module ${index + 1} URL is required` });
            }
        }

        const lesson = await prisma.lesson.create({
            data: {
                title,
                description,
                thumbNail,
                introVideo,
                status: "notpublish",
                userId: req.user?.id,
                modules: {
                    create: modules.map((m: any) => ({
                        moduleNumber: m.moduleNumber,
                        description: m.moduleDescription || "",
                        fileType: m.fileType,
                        url: m.url,
                    })),
                },
            },
            include: {
                modules: true,
            },
        });
        return sendResponse(res,
            HTTP_STATUS.CREATED,
            'Lesson created successfully', lesson);

    } catch (error: any) {
        return sendResponse(res,
            HTTP_STATUS.INTERNAL_SERVER,
            'error');
    }
};

//for listing of lesson

export const getLessons = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, 'User not authorized');
        }

        const lessons = await prisma.lesson.findMany({
            where: { userId },
            include: {
                modules: true,
            },
            orderBy: {
                createdAt: 'desc',
            }
        });

        return sendResponse(res, HTTP_STATUS.OK, 'Lessons fetched successfully', lessons);
    } catch (error) {
        console.error('Error fetching lessons:', error);
        return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER, 'Something went wrong', error);
    }
};

//for id of lesson

export const getLessonById = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        const { id } = req.params;

        if (!userId) {
            return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, 'User not authorized');
        }

        if (!id) {
            return sendResponse(res, HTTP_STATUS.BAD_REQUEST, 'Lesson ID is required');
        }

        const lesson = await prisma.lesson.findFirst({
            where: {
                id,
                userId,
            },
            include: {
                modules: true,
            },
        });

        if (!lesson) {
            return sendResponse(res, HTTP_STATUS.NOT_FOUND, 'Lesson not found');
        }

        return sendResponse(res, HTTP_STATUS.OK, 'Lesson details fetched successfully', lesson);
    } catch (error) {
        console.error('Error fetching lesson by ID:', error);
        return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER, 'Something went wrong', error);
    }
};

//for delete
export const deleteLesson = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        const { id } = req.params;

        if (!userId) {
            return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authorized");
        }

        if (!id) {
            return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Lesson ID is required");
        }
        const lesson = await prisma.lesson.findFirst({
            where: { id, userId },
        });

        if (!lesson) {
            return sendResponse(res, HTTP_STATUS.NOT_FOUND, "Lesson not found");
        }
        await prisma.lessonModule.deleteMany({
            where: { lessonId: id },
        });
        await prisma.lesson.delete({
            where: { id },
        });

        return sendResponse(
            res,
            HTTP_STATUS.OK,
            "Lesson deleted successfully"
        );

    } catch (error) {
        console.error("Error deleting lesson:", error);
        return sendResponse(
            res,
            HTTP_STATUS.INTERNAL_SERVER,
            "Something went wrong",
            error
        );
    }
};
