import { Response } from 'express';

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403, 
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR:422,
  INTERNAL_SERVER: 500,
  INTERNAL_SERVER_ERROR: 500,
} as const;


export const sendResponse = (
  res: Response,
  status: number,
  message: string,
  data?: any,
  error?: string
) => {
  return res.status(status).json({
    status,
    message,
    data: data || null,
    error: error || null,
  });
};