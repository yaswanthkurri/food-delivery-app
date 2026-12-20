import mongoose from "mongoose";
const pendingRegistrationSchema=new mongoose.Schema({
    name:{type:String,required:true},
    email:{type:String,required:true},
    phone:{type:String,required:true},
    passwordHash:{type:String,required:true},
    otpHash:{type:String,required:true},
    otpExpiresAt:{type:Date,required:true},
    otpAttempts:{type:Number,default:0},
    expiresAt:{
        type:Date,
        required:true,
        expires:0
    }
})
const pendingRegistrationModel=mongoose.models.pendingRegistration||mongoose.model("pendingRegistration",pendingRegistrationSchema);
export default pendingRegistrationModel;