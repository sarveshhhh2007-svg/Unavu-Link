"use client";

import { AuthCard } from "@/components/AuthCard";
import { ImageSequenceBackground } from "@/components/ImageSequenceBackground";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthPage() {
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 bg-[#0B0E14] overflow-hidden">
      {!isSuccess && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-10">
          <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-600/10 blur-[150px]" />
          <div className="absolute top-[60%] -right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-600/10 blur-[130px]" />
        </div>
      )}
      
      <ImageSequenceBackground 
        isSuccess={isSuccess} 
        onAnimationComplete={() => router.push("/dashboard")} 
      />

      <div className={`relative z-20 w-full flex items-center justify-center transition-opacity duration-1000 ${isSuccess ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'}`}>
        <AuthCard onSuccess={() => setIsSuccess(true)} />
      </div>
    </div>
  );
}
