import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"
import validator from "validator"
import { OAuth2Client } from "google-auth-library";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import pendingRegistrationModel from "../models/pendingRegistrationModel.js";
import { sendOtpSms } from "../services/smsService.js";
// Validate the input (validator).
// Hash the password before storing it (bcrypt).
// Store/Retrieve user data from MongoDB (userModel).
// Authenticate users with tokens (jwt).

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const createOtp = () => String(randomInt(100000, 1000000));

const hashOtp = (registrationId, otp) =>
    createHmac("sha256", process.env.OTP_HASH_SECRET)
        .update(`${registrationId}:${otp}`)
        .digest("hex");
const googleLogin = async (req, res) => {
    const { credential } = req.body;

    if (!credential) {
        return res.status(400).json({
            success: false,
            message: "Google credential is required"
        });
    }

    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        if (!payload?.sub || !payload.email || payload.email_verified !== true) {
            return res.status(401).json({
                success: false,
                message: "Google account email is not verified"
            });
        }

        let user = await userModel.findOne({ googleId: payload.sub });

        if (!user) {
            user = await userModel.findOne({ email: payload.email });

            if (user) {
                // Link this verified Google account to the existing email account.
                user.googleId = payload.sub;
                await user.save();
            } else {
                user = await userModel.create({
                    name: payload.name || payload.email,
                    email: payload.email,
                    googleId: payload.sub
                });
            }
        }

        return res.json({
            success: true,
            token: createToken(user._id)
        });
    } catch (error) {
        console.error("Google sign-in failed:", error.message);
        return res.status(401).json({
            success: false,
            message: "Google sign-in verification failed"
        });
    }
};

//login user
const loginUser=async(req,res)=>{
    const {email,password}=req.body;
    try {
        const user=await userModel.findOne({email});//— A method that searches the database for ONE document matching the criteria. 
        //In this case, it's looking for a user with an email that matches the value of the email variable.
        if(!user){
return res.json({success:false,message:"User doesn't exist"});
        }
        const isMatch=await bcrypt.compare(password,user.password);//it compares hashed password and orginal by changing hashed to original and compare
        if(!isMatch){
            return res.json({success:false,message:"Invalid Credentials"});
        }
        const token=createToken(user._id);
        res.json({success:true,token});
    } catch (error) {
        console.log(error);
        res.json({success:true,message:"Error"});
    }

}
//create token
const createToken=(id)=>{
    return jwt.sign({id},process.env.JWT_SECRET);
}
//register user
// const registerUser= async(req,res)=>{
//     const{name,email,password}=req.body;
//     try {
//         // checking is user already exists
//      const exists=await userModel.findOne({email});
//      if(exists){
//         return res.json({success:false,message:"User Already Exists"});
//      }
//      //validating email format & strong password
//      if(!validator.isEmail(email)){
//         return res.json({success:false,message:"Please enter a valid email"});
//      }
//      if(password.length<8){
//         return res.json({success:false,message:"Please enter a strong password"});
//      }
//      const salt=await bcrypt.genSalt(10);//genSalt(10) creates a random salt(string) with a cost factor of 10.
//      const hashedPassword=await bcrypt.hash(password,salt); //hash() combines the password and salt to create a secure hash.
// //Store only hashedPassword in the database.
// const newUser=new userModel({
//     name:name,
//     email:email,
//     password:hashedPassword

// })
// const user=await newUser.save();//saved user in database
// const token=createToken(user._id);
// res.json({success:true,token});
//     } catch (error) {
//         console.log(error);
//         res.json({success:false,message:"Error"});
//     }
    
// }

const registerUser = async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const phone = typeof req.body.phone === "string"
        ? req.body.phone.replace(/[\s()-]/g, "")
        : "";
    const password = req.body.password;

    if (!name || !validator.isEmail(email)) {
        return res.status(400).json({
            success: false,
            message: "Enter a name and valid email"
        });
    }

    // Require international format, e.g. +14155552671.
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
        return res.status(400).json({
            success: false,
            message: "Enter your phone number with country code, e.g. +91..."
        });
    }

    if (typeof password !== "string" || password.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Password must be at least 8 characters"
        });
    }

    if (!process.env.OTP_HASH_SECRET) {
        console.error("OTP_HASH_SECRET is not configured");
        return res.status(500).json({
            success: false,
            message: "Registration OTP is not configured"
        });
    }

    try {
        const existingUser = await userModel.findOne({
            $or: [{ email }, { phone }]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with that email or phone already exists"
            });
        }

        const activePending = await pendingRegistrationModel.findOne({
            $or: [{ email }, { phone }],
            otpExpiresAt: { $gt: new Date() }
        });

        if (activePending) {
            return res.status(429).json({
                success: false,
                message: "An OTP was recently sent. Please wait before trying again."
            });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);
        const otp = createOtp();
        const now = Date.now();

        const pendingRegistration = new pendingRegistrationModel({
            name,
            email,
            phone,
            passwordHash,
            otpExpiresAt: new Date(now + 5 * 60 * 1000),
            expiresAt: new Date(now + 10 * 60 * 1000)
        });

        pendingRegistration.otpHash = hashOtp(
            pendingRegistration._id.toString(),
            otp
        );

        await pendingRegistration.save();

        try {
            await sendOtpSms(phone, otp);
        } catch (error) {
            await pendingRegistrationModel.deleteOne({
                _id: pendingRegistration._id
            });
            console.error("Registration OTP SMS failed:", error.message);

            return res.status(502).json({
                success: false,
                message: "Could not send OTP. Please try again later."
            });
        }

        return res.status(202).json({
            success: true,
            registrationId: pendingRegistration._id,
            message: "OTP sent. Verify it to finish creating your account."
        });
    } catch (error) {
        console.error("Registration request failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Could not start registration"
        });
    }
};
const verifyRegistrationOtp = async (req, res) => {
    const { registrationId, otp } = req.body;

    if (
        typeof registrationId !== "string" ||
        !/^[a-f\d]{24}$/i.test(registrationId) ||
        typeof otp !== "string" ||
        !/^\d{6}$/.test(otp)
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid registration ID and six-digit OTP"
        });
    }

    try {
        const now = new Date();
        const pending = await pendingRegistrationModel.findOne({
            _id: registrationId,
            expiresAt: { $gt: now },
            otpExpiresAt: { $gt: now }
        });

        if (!pending) {
            return res.status(400).json({
                success: false,
                message: "Registration or OTP has expired"
            });
        }

        if (pending.otpAttempts >= 5) {
            return res.status(429).json({
                success: false,
                message: "Too many incorrect attempts. Start registration again."
            });
        }

        const expectedHash = Buffer.from(pending.otpHash, "hex");
        const submittedHash = Buffer.from(
            hashOtp(registrationId, otp),
            "hex"
        );

        const isValid =
            expectedHash.length === submittedHash.length &&
            timingSafeEqual(expectedHash, submittedHash);

        if (!isValid) {
            pending.otpAttempts += 1;
            await pending.save();

            return res.status(400).json({
                success: false,
                message: "Incorrect OTP"
            });
        }

        const existingUser = await userModel.findOne({
            $or: [{ email: pending.email }, { phone: pending.phone }]
        });

        if (existingUser) {
            await pendingRegistrationModel.deleteOne({ _id: pending._id });
            return res.status(409).json({
                success: false,
                message: "An account with that email or phone already exists"
            });
        }

        const user = await userModel.create({
            name: pending.name,
            email: pending.email,
            phone: pending.phone,
            password: pending.passwordHash,
            isPhoneVerified: true
        });

        await pendingRegistrationModel.deleteOne({ _id: pending._id });

        return res.json({
            success: true,
            token: createToken(user._id)
        });
    } catch (error) {
        console.error("OTP verification failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Could not verify OTP"
        });
    }
};
export { loginUser, registerUser,googleLogin,verifyRegistrationOtp };
