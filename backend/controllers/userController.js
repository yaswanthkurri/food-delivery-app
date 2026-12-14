import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"
import validator from "validator"
import { OAuth2Client } from "google-auth-library";
// Validate the input (validator).
// Hash the password before storing it (bcrypt).
// Store/Retrieve user data from MongoDB (userModel).
// Authenticate users with tokens (jwt).

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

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
const registerUser= async(req,res)=>{
    const{name,email,password}=req.body;
    try {
        // checking is user already exists
     const exists=await userModel.findOne({email});
     if(exists){
        return res.json({success:false,message:"User Already Exists"});
     }
     //validating email format & strong password
     if(!validator.isEmail(email)){
        return res.json({success:false,message:"Please enter a valid email"});
     }
     if(password.length<8){
        return res.json({success:false,message:"Please enter a strong password"});
     }
     const salt=await bcrypt.genSalt(10);//genSalt(10) creates a random salt(string) with a cost factor of 10.
     const hashedPassword=await bcrypt.hash(password,salt); //hash() combines the password and salt to create a secure hash.
//Store only hashedPassword in the database.
const newUser=new userModel({
    name:name,
    email:email,
    password:hashedPassword

})
const user=await newUser.save();//saved user in database
const token=createToken(user._id);
res.json({success:true,token});
    } catch (error) {
        console.log(error);
        res.json({success:false,message:"Error"});
    }
    
}
export { loginUser, registerUser,googleLogin };
