"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { Mail, Lock, User, MapPin, Phone, UserCheck, AlertCircle } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import MapPicker from "./MapPicker";

export function AuthCard({ onSuccess }: { onSuccess?: () => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const supabase = createClient();

  // Unified Form States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("restaurant");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState(10.8050); // Trichy default
  const [longitude, setLongitude] = useState(78.6856);
  const [contact, setContact] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [userExistsError, setUserExistsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setIsLoading(false);
    if (error) setErrorMsg(error.message);
    else if (onSuccess) onSuccess(); 
    else window.location.href = "/dashboard";
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setUserExistsError(false);

    // Minor local validations for "pakka" robustness
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setErrorMsg("Please enter a perfectly formatted email (e.g. example@gmail.com).");
      return;
    }
    
    const contactRegex = /^\d{10}$/;
    if (!contactRegex.test(contact)) {
      setErrorMsg("Contact number precisely requires 10 numeric digits.");
      return;
    }

    setIsLoading(true);
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      setIsLoading(false);
      // Supabase user already exists common messages
      if (authError.message.toLowerCase().includes("registered") || authError.message.toLowerCase().includes("already exists")) {
        setUserExistsError(true);
      } else {
        setErrorMsg(authError.message);
      }
      return;
    }

    if (authData.user) {
      // @ts-ignore
      const { error: profileError } = await supabase.from("users").insert([
        {
          id: authData.user.id,
          role,
          address,
          latitude,
          longitude,
          contact_details: contact,
          full_name: name,
        },
      ]);
      setIsLoading(false);
      
      if (profileError) {
        setErrorMsg(profileError.message);
      } else {
        if (onSuccess) onSuccess();
        else window.location.href = "/dashboard";
      }
    } else {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="relative w-full max-w-md"
      style={{ perspective: "1000px", minHeight: isLogin ? "400px" : "880px" }}
    >
      <motion.div
        className="w-full h-full absolute inset-0"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateY: isLogin ? 0 : 180 }}
        transition={{ duration: 0.8, type: "spring", bounce: 0.4 }}
      >
        {/* Front (Login) */}
        <div
          className="absolute inset-0 glass-card p-8 flex flex-col justify-between z-10"
          style={{ backfaceVisibility: "hidden" }}
        >
          <div>
            <h2 className="text-3xl font-bold mb-2">Welcome Back</h2>
            <p className="text-gray-400 mb-6">Sign in to coordinate surplus food.</p>
            {errorMsg && isLogin && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-500 text-sm p-3 rounded-lg mb-6 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                  required
                />
              </div>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50 mt-2 hover:shadow-[0_0_20px_rgba(79,70,229,0.4)]"
              >
                {isLoading ? "Authenticating..." : "Secure Sign In"}
              </button>
            </form>
          </div>
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => { setIsLogin(false); setErrorMsg(""); setUserExistsError(false); }}
              className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
            >
              Don't have an account? Create one
            </button>
          </div>
        </div>

        {/* Back (Register) */}
        <div
          className="absolute inset-0 glass-card p-8 flex flex-col h-full z-20"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            height: "100%",
            minHeight: "880px",
          }}
        >
          <div className="flex-1">
            <h2 className="text-3xl font-bold mb-2">Create Account</h2>
            <p className="text-gray-400 mb-4">Join the zero-waste movement.</p>
            
            <AnimatePresence>
              {userExistsError && !isLogin && (
                <motion.div 
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-5 mb-4 flex flex-col items-center justify-center text-center shadow-lg overflow-hidden"
                >
                  <div className="w-16 h-16 bg-orange-500/20 rounded-full flex items-center justify-center mb-3">
                    <UserCheck className="w-8 h-8 text-orange-400" />
                  </div>
                  <span className="text-orange-400 font-bold text-lg">User Already Exists!</span>
                  <span className="text-gray-300 text-xs mb-4 mt-1 leading-relaxed">
                    This email is already registered in our network.
                  </span>
                  <button 
                    type="button" 
                    onClick={() => { setIsLogin(true); setErrorMsg(""); setUserExistsError(false); }} 
                    className="w-full bg-orange-500 hover:bg-orange-400 text-white py-2.5 rounded-lg text-sm font-bold transition-all shadow-[0_0_15px_rgba(249,115,22,0.3)] hover:shadow-[0_0_25px_rgba(249,115,22,0.5)] tracking-wide"
                  >
                    RETURN TO LOGIN
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {!userExistsError && errorMsg && !isLogin && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-400 text-sm p-3 rounded-lg mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            {!userExistsError && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {["restaurant", "ngo", "volunteer"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                        role === r
                          ? "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20"
                          : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                      }`}
                    >
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="relative group">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="text"
                    placeholder="Full Name / Org Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    required
                  />
                </div>
                <div className="relative group">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="email"
                    placeholder="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    required
                  />
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="password"
                    placeholder="Create Secure Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    required
                  />
                </div>
                <div className="relative group">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="text"
                    placeholder="Complete Street Address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    required
                  />
                </div>
                
                {/* Map Picker for Lat/Lng */}
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">
                    PINPOINT EXACT LOCATION
                  </label>
                  <MapPicker 
                    latitude={latitude} 
                    longitude={longitude} 
                    setLatitude={setLatitude} 
                    setLongitude={setLongitude} 
                  />
                  <div className="flex justify-between mt-1 text-[10px] text-gray-500 font-medium px-1">
                    <span>Lat: {latitude.toFixed(4)}</span>
                    <span>Lng: {longitude.toFixed(4)}</span>
                  </div>
                </div>

                <div className="relative group">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="tel"
                    pattern="[0-9]{10}"
                    title="Exactly 10 numeric digits required"
                    placeholder="10-Digit Contact Number"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    maxLength={10}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold tracking-wide py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 mt-6 disabled:opacity-50 hover:shadow-[0_0_20px_rgba(79,70,229,0.4)]"
                >
                  {isLoading ? "Registering..." : "Create Account"}
                </button>
              </form>
            )}
          </div>
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => { setIsLogin(true); setErrorMsg(""); setUserExistsError(false); }}
              className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
            >
              Already have an account? Sign in here
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
