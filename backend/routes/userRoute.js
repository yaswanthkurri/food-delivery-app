import express from "express"
import {
    loginUser,
    registerUser,
    googleLogin,
    verifyRegistrationOtp
} from "../controllers/userController.js"

const userRouter=express.Router();
userRouter.post("/register",registerUser);
userRouter.post("/login",loginUser);
userRouter.post("/google",googleLogin);
userRouter.post("/verify-register-otp", verifyRegistrationOtp);
export default userRouter;