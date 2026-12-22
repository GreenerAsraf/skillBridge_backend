import express from 'express';
import { UserController } from './user.controller';
import { authMiddleware } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { userValidationSchema } from './user.validation';
import { upload } from '../../middlewares/upload';

const router = express.Router();

// Admin — users
router.get('/users', authMiddleware('ADMIN'), UserController.getAllUsers);
router.patch(
  '/users/:id',
  authMiddleware('ADMIN'),
  validateRequest(userValidationSchema.updateUserByAdminValidationSchema),
  UserController.updateUserStatus
);

// Admin — tutors management
router.get('/tutors', authMiddleware('ADMIN'), UserController.getAllAdminTutors);
router.patch('/tutors/:id/approve', authMiddleware('ADMIN'), UserController.approveTutor);

export const AdminRoutes = router;

// User profile & password — mounted on /api/users
const userRouter = express.Router();
userRouter.patch('/profile', authMiddleware('STUDENT', 'TUTOR', 'ADMIN'), UserController.updateProfile);
userRouter.post('/avatar', authMiddleware('STUDENT', 'TUTOR', 'ADMIN'), upload.single('avatar'), UserController.uploadAvatar);
userRouter.patch('/change-password', authMiddleware('STUDENT', 'TUTOR', 'ADMIN'), UserController.changePassword);

export const UserRoutes = userRouter;
