import React, { useContext, useState } from 'react'
import cross_icon from '../../assets/cross_icon.png'
import './Login_popup.css'
import { StoreContext } from '../../context/StoreContext.jsx';
import axios from 'axios';
import { GoogleLogin } from '@react-oauth/google';

const Login_popup = ({setshowlogin}) => {
  const [currstate,setcurrstate]=useState("Login");
  const [registrationId,setRegistrationId]=useState("");
  const [otp,setOtp]=useState("");
  const {url,settoken}=useContext(StoreContext);
  const [data,setData]=useState({
    name:"",
    email:"",
    phone:"",
    password:""
  });

  const onchangeHandler=(event)=>{
    const {name,value}=event.target;
    setData(currentData=>({...currentData,[name]:value}));
  };

  const saveToken=(token)=>{
    settoken(token);
    localStorage.setItem("token",token);
    setshowlogin(false);
  };

  const onGoogleSuccess=async (credentialResponse)=>{
    try {
      const response=await axios.post(`${url}/api/user/google`,{
        credential:credentialResponse.credential
      });

      if(response.data.success){
        saveToken(response.data.token);
      } else {
        alert(response.data.message || "Google sign-in failed");
      }
    } catch (error) {
      console.error("Google sign-in request failed:",error);
      alert("Google sign-in failed. Please try again.");
    }
  };

  const onLogin=async (event)=>{
    event.preventDefault();

    try {
      if(currstate==="Verify OTP"){
        const response=await axios.post(`${url}/api/user/verify-register-otp`,{
          registrationId,
          otp
        });

        if(!response.data.success){
          alert(response.data.message || "OTP verification failed");
          return;
        }

        saveToken(response.data.token);
        return;
      }

      const endpoint=currstate==="Login"?"login":"register";
      const response=await axios.post(`${url}/api/user/${endpoint}`,data);

      if(!response.data.success){
        alert(response.data.message || "Request failed");
        return;
      }

      if(currstate==="Sign Up"){
        if(!response.data.registrationId){
          alert("Registration started, but no verification ID was returned.");
          return;
        }
        setRegistrationId(response.data.registrationId);
        setOtp("");
        setcurrstate("Verify OTP");
        return;
      }

      saveToken(response.data.token);
    } catch (error) {
      alert(
        (error.response && error.response.data.message) ||
        "Request failed. Please try again."
      );
    }
  };

  return (
    <div className='login-popup'>
      <form onSubmit={onLogin} className="login-popup-container">
        <div className="login-popup-title">
          <h2>{currstate}</h2>
          <img onClick={()=>setshowlogin(false)} src={cross_icon} alt="Close" />
        </div>
        <div className="login-popup-inputs">
          {currstate==="Verify OTP" ? (
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              name="otp"
              value={otp}
              onChange={(event)=>setOtp(event.target.value.replace(/\D/g,"").slice(0,6))}
              placeholder="Enter the 6-digit OTP"
              required
            />
          ) : (
            <>
              {currstate==="Sign Up" && (
                <input
                  type="text"
                  name="name"
                  onChange={onchangeHandler}
                  value={data.name}
                  placeholder="Your name"
                  required
                />
              )}
              <input
                type="email"
                name="email"
                onChange={onchangeHandler}
                value={data.email}
                placeholder="Your email"
                required
              />
              {currstate==="Sign Up" && (
                <input
                  type="tel"
                  name="phone"
                  onChange={onchangeHandler}
                  value={data.phone}
                  placeholder="Phone, e.g. +91..."
                  autoComplete="tel"
                  required
                />
              )}
              <input
                type="password"
                name="password"
                onChange={onchangeHandler}
                value={data.password}
                placeholder="Password"
                required
              />
            </>
          )}
        </div>
        <button type="submit">
          {currstate==="Verify OTP"
            ? "Verify OTP"
            : currstate==="Sign Up"
              ? "Create account"
              : "Login"}
        </button>

        {currstate!=="Verify OTP" && (
          <GoogleLogin
            onSuccess={onGoogleSuccess}
            onError={() => alert("Google sign-in failed")}
          />
        )}
        {currstate!=="Verify OTP" && (
          <div className="login-popup-condition">
            <input type="checkbox" required/>
            <p>By continuing, i agree to the terms of use & policy.</p>
          </div>
        )}
        {currstate==="Verify OTP" ? (
          <p>
            Enter the code sent to your phone. It expires in 5 minutes. If the
            number is incorrect, restart registration after the code expires.
          </p>
        ) : currstate==="Login" ? (
          <p>Create a new account? <span onClick={()=>setcurrstate("Sign Up")}>Click here</span></p>
        ) : (
          <p>Already have an account? <span onClick={()=>setcurrstate("Login")}>Login here</span></p>
        )}
      </form>
    </div>
  );
};

export default Login_popup;
