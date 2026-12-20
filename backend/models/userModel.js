import mongoose from 'mongoose'
const userSchema= new mongoose.Schema({
   name:{type:String,required:true},
   email:{type:String,required:true},
   phone:{type:String,unique:true,sparse:true},
   isPhoneVerified:{type:Boolean,default:false},
   password:{type:String,required:false},
   googleId: { type: String },
   cartData:{type:Object,default:{}}
}, {minimize:false}) //minimize: true (default): Empty objects are removed from the document.
//minimize: false: Empty objects are saved in the database.

const userModel=mongoose.models.user || mongoose.model("user",userSchema);
export default userModel;
