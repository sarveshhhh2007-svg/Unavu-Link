"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { ArrowLeft, Activity, Users, Utensils, Zap, BarChart3, TrendingUp } from "lucide-react";
import Link from "next/link";

export default function TrackingDashboard() {
  const [stats, setStats] = useState({
    totalPosts: 0,
    claimed: 0,
    available: 0,
    vegCount: 0,
    nonVegCount: 0,
  });
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const supabase = createClient();

  useEffect(() => {
    // Fetch aggregated data
    supabase
      .from("food_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) {
          const claimed = (data as any[]).filter((d) => d.status === "claimed").length;
          const available = (data as any[]).filter((d) => d.status === "available").length;
          const vegCount = (data as any[]).filter((d) => d.type === "veg").length;
          const nonVegCount = (data as any[]).filter((d) => d.type === "non-veg").length;

          setStats({
            totalPosts: data.length,
            claimed,
            available,
            vegCount,
            nonVegCount,
          });

          setRecentLogs(data.slice(0, 10)); // keep top 10 logs
        }
      });

    // Sub to realtime
    const channel = supabase
      .channel("tracking_metrics")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "food_posts" },
        () => {
          // just refetch on any change to keep stats perfectly synced
          supabase
            .from("food_posts")
            .select("*")
            .order("created_at", { ascending: false })
            .then(({ data }) => {
              if (data) {
                const claimed = (data as any[]).filter((d) => d.status === "claimed").length;
                const available = (data as any[]).filter((d) => d.status === "available").length;
                const vegCount = (data as any[]).filter((d) => d.type === "veg").length;
                const nonVegCount = (data as any[]).filter((d) => d.type === "non-veg").length;
      
                setStats({
                  totalPosts: data.length,
                  claimed,
                  available,
                  vegCount,
                  nonVegCount,
                });
                setRecentLogs(data.slice(0, 10));
              }
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#0B0E14] text-[#ededed] p-4 md:p-8 relative overflow-hidden"
    >
      {/* Dynamic Background */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      <header className="mb-8 flex items-center justify-between glass p-6 z-10 relative shadow-sm">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Activity className="w-6 h-6 text-indigo-500" />
              Real-Time Tracking
            </h1>
            <p className="text-sm text-gray-400 font-medium mt-1">Live Network Impact Analytics</p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
          <Zap className="w-3.5 h-3.5" /> Live Sync Active
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        
        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 md:col-span-2">
          <div className="glass-card p-6 flex flex-col justify-center items-center">
             <BarChart3 className="w-8 h-8 text-indigo-400 mb-3" />
             <span className="text-4xl font-extrabold text-white mb-1">{stats.totalPosts}</span>
             <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Total Listings</span>
          </div>
          <div className="glass-card p-6 flex flex-col justify-center items-center">
             <Users className="w-8 h-8 text-emerald-400 mb-3" />
             <span className="text-4xl font-extrabold text-white mb-1">{stats.claimed}</span>
             <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Meals Successfully Saved</span>
          </div>
          <div className="glass-card p-6 flex flex-col justify-center items-center">
             <Utensils className="w-8 h-8 text-orange-400 mb-3" />
             <span className="text-4xl font-extrabold text-white mb-1">{stats.available}</span>
             <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Currently Available</span>
          </div>
          <div className="glass-card p-6 flex flex-col justify-center items-center">
             <TrendingUp className="w-8 h-8 text-blue-400 mb-3" />
             <span className="text-4xl font-extrabold text-white mb-1">{((stats.claimed / (stats.totalPosts || 1)) * 100).toFixed(1)}%</span>
             <span className="text-xs text-gray-400 uppercase tracking-widest font-semibold">Network Efficiency</span>
          </div>
        </div>

        {/* Dietary Distribution */}
        <div className="glass-card p-6 relative overflow-hidden flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-200 mb-6 border-b border-white/10 pb-4">Dietary Distribution</h3>
            <div className="space-y-6 mt-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                   <span className="text-emerald-400 font-medium">Vegetarian</span>
                   <span className="text-white font-bold">{stats.vegCount}</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2">
                  <motion.div 
                    className="bg-emerald-500 h-2 rounded-full" 
                    initial={{ width: 0 }}
                    animate={{ width: `${(stats.vegCount / (stats.totalPosts || 1)) * 100}%` }}
                    transition={{ duration: 1 }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                   <span className="text-red-400 font-medium">Non-Vegetarian</span>
                   <span className="text-white font-bold">{stats.nonVegCount}</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2">
                  <motion.div 
                    className="bg-red-500 h-2 rounded-full" 
                    initial={{ width: 0 }}
                    animate={{ width: `${(stats.nonVegCount / (stats.totalPosts || 1)) * 100}%` }}
                    transition={{ duration: 1, delay: 0.2 }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Transaction Log */}
        <div className="glass-card md:col-span-3 p-6 min-h-[300px]">
          <h3 className="text-lg font-bold text-gray-200 mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-400" /> Live Transaction Log
          </h3>
          <div className="w-full relative overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-400">
              <thead className="text-xs text-gray-500 uppercase bg-white/[0.02] border-b border-white/5 relative z-10">
                <tr>
                  <th scope="col" className="px-6 py-4 font-semibold">Timestamp</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Item Title</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Quantity</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Type</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((log, i) => (
                  <motion.tr 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    key={log.id} 
                    className="bg-transparent border-b border-white/5 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-6 py-4 font-medium whitespace-nowrap text-gray-500">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </td>
                    <td className="px-6 py-4 text-white">
                      {log.title}
                    </td>
                    <td className="px-6 py-4">
                      {log.quantity}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${log.type === 'veg' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                        {log.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {log.status === 'claimed' ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Claimed
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-indigo-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" /> Available
                        </span>
                      )}
                    </td>
                  </motion.tr>
                ))}
                {recentLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                      No network activity recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </motion.div>
  );
}
