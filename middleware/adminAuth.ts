import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { sendResponse, HTTP_STATUS } from '../utils/response';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

export const authenticateAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return sendResponse(
      res,
      HTTP_STATUS.UNAUTHORIZED,
      'Access denied. No token provided.'
    );
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as {
      id: string;
      email: string;
      role: string;
    };
    
    // Check if user has admin role
    if (decoded.role !== 'admin') {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Access denied. Admin privileges required.'
      );
    }
    
    // Set user information from token payload
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role
    };
    
    next();
  } catch (error) {
    return sendResponse(
      res,
      HTTP_STATUS.FORBIDDEN,
      'Invalid or expired token.'
    );
  }
};
