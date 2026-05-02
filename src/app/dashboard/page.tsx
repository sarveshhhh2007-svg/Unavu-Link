"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { AvailableFeed } from "@/components/AvailableFeed";
import { SurplusForm } from "@/components/SurplusForm";
import { Heart, Activity, Bell, ArrowRight, X, FileText } from "lucide-react";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function Dashboard() {
  const [role, setRole] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [networkImpactBars, setNetworkImpactBars] = useState<number[]>(Array(11).fill(0));
  const [totalSaved, setTotalSaved] = useState<number>(0);

  // Chain of Custody Table States
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<any | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        window.location.href = "/auth";
      } else {
        setCurrentUser(session.user.id);
        supabase
          .from("users")
          .select("role, full_name")
          .eq("id", session.user.id)
          .single()
          .then(({ data }) => {
            setRole((data as any)?.role || "volunteer");
            setFullName((data as any)?.full_name || "User");
          });
      }
    });

    // Fetch 24h notifications
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from("food_posts")
      .select("*")
      .gte("created_at", twentyFourHoursAgo)
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) setNotifications(data);
      });

    // Fetch network data
    supabase
      .from("food_posts")
      .select("status, created_at")
      .then(({ data }) => {
        if (data) {
          const claimedCount = (data as any[]).filter(d => d.status === 'claimed').length;
          setTotalSaved(claimedCount);
          
          // Generate active bars dynamically scaled on fetched stats
          if (data.length > 0) {
            const bars = Array(11).fill(15); 
            (data as any[]).forEach((d, i) => {
              if (i < 50) {
                const idx = (new Date(d.created_at).getHours()) % 11;
                bars[idx] = Math.min(100, bars[idx] + 20);
              }
            });
            setNetworkImpactBars(bars);
          } else {
            setNetworkImpactBars(Array(11).fill(5));
          }
        }
      });

    // Fetch transaction history
    supabase
      .from("food_posts")
      .select("*, provider:users!food_posts_provider_id_fkey(full_name, role), receiver:users!food_posts_receiver_id_fkey(full_name, role)")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setTransactions(data);
      });

    // Subscribe to realtime notifications
    const channel = supabase
      .channel("dashboard_notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "food_posts" },
        (payload) => {
           setNotifications((prev) => {
             // Only keep items within 24h (which inserts inherently are)
             const newFeed = [payload.new, ...prev];
             return newFeed.slice(0, 10);
           });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "food_posts" },
        () => {
           // Refresh transaction history on chain of custody updates
           supabase
            .from("food_posts")
            .select("*, provider:users!food_posts_provider_id_fkey(full_name, role), receiver:users!food_posts_receiver_id_fkey(full_name, role)")
            .order("created_at", { ascending: false })
            .then(({ data }) => {
              if (data) setTransactions(data);
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const generatePDF = (t: any) => {
    const doc = new jsPDF();
    doc.setFont("helvetica");

    // Header
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); 
    doc.text("Chain of Custody Acknowledgement", 14, 22);

    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
    
    // Parties Info
    doc.setFontSize(14);
    doc.setTextColor(40);
    doc.text("Transaction Details", 14, 45);

    autoTable(doc, {
      startY: 50,
      head: [['Role', 'Name']],
      body: [
        ['Supply Source (Restaurant)', t.provider?.full_name || 'N/A'],
        ['Receiving Entity (NGO)', t.receiver?.full_name || 'N/A'],
      ],
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
    });

    // Food Info
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Food Item', 'Quantity', 'Type']],
      body: [
        [t.title, t.quantity, t.type.toUpperCase()],
      ],
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] },
    });

    // Collector Details
    doc.setFontSize(14);
    doc.setTextColor(40);
    doc.text("Collector Identity & Verification", 14, (doc as any).lastAutoTable.finalY + 15);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      body: [
        ['Collector Name', t.collector_name || 'Pending'],
        ['Collector Contact', t.collector_phone || 'Pending'],
        ['Vehicle Registration', t.vehicle_number || 'Pending'],
        ['Estimated Arrival', t.estimated_arrival_time || 'Pending'],
        ['Claimed At Timestamp', t.status === 'claimed' ? new Date(t.created_at).toLocaleString() : 'N/A'],
      ],
      theme: 'plain',
    });

    doc.save(`Acknowledgement_${t.id.substring(0,6)}.pdf`);
  };

  if (!role) {
    return (
      <div className="min-h-screen bg-[#0B0E14] text-white flex justify-center items-center">
        <div className="animate-pulse w-12 h-12 rounded-full border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className="min-h-screen bg-[#0B0E14] text-[#ededed] p-4 md:p-8 relative overflow-hidden"
    >
      {/* Background glow effects */}
      <div className="absolute top-0 right-[20%] w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none" />

      <header className="mb-8 flex justify-between items-center glass p-6 z-10 relative shadow-sm">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Hello, <span className="text-indigo-400 capitalize">{fullName}</span>
          </h1>
          <p className="text-sm text-gray-400 font-medium">SurplusConnect Dashboard</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-semibold uppercase tracking-wider text-indigo-300">
            {role} View
          </span>
          <button
            onClick={() =>
              supabase.auth.signOut().then(() => (window.location.href = "/auth"))
            }
            className="text-sm font-medium text-gray-400 hover:text-white transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 md:grid-rows-3 gap-6 auto-rows-[250px] relative z-10">
        {/* Main large widget */}
        <div className="glass-card col-span-1 md:col-span-3 md:row-span-2 p-6 flex flex-col relative overflow-hidden group">
          <div className="absolute top-[-50%] right-[-10%] w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px] group-hover:bg-indigo-400/30 transition-colors duration-500" />
          <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2">
            <Activity className="w-6 h-6 text-indigo-400" />
            {role === "restaurant" ? "Post New Surplus" : "Available Real-Time Feed"}
          </h2>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar relative z-10">
            {role === "restaurant" ? <SurplusForm /> : <AvailableFeed />}
          </div>
        </div>

        {/* Analytics / Mini metrics */}
        <div className="glass-card md:col-span-1 md:row-span-1 p-6 flex flex-col justify-center items-center relative overflow-hidden">
          <Heart className="absolute -right-4 -top-4 w-24 h-24 text-indigo-500/10" />
          <span className="text-5xl font-extrabold text-indigo-400 mb-2">{totalSaved}</span>
          <span className="text-xs text-gray-500 uppercase tracking-wider text-center font-semibold">
            Meals Saved<br />Network-Wide
          </span>
        </div>

        {/* Notifications */}
        <div className="glass-card md:col-span-1 md:row-span-2 p-6 flex flex-col overflow-hidden">
          <h3 className="text-lg font-medium text-gray-200 mb-6 flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-400" />
            Active Notifications
          </h3>
          <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <AnimatePresence>
              {notifications.length === 0 ? (
                <div className="text-sm text-gray-500 italic mt-4 text-center">No active notifications</div>
              ) : (
                notifications.map((notif) => (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    key={notif.id}
                    className={`text-sm text-gray-400 border-l-2 pl-4 py-1.5 ${notif.status === 'claimed' ? 'border-emerald-500' : 'border-indigo-500'}`}
                  >
                    <span className="text-white font-medium block">
                       {notif.status === 'claimed' ? "Claim Successful" : "Network Update"}
                    </span>
                    <span className="text-xs">{notif.title}</span> - {notif.quantity}
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Wider bottom widget */}
        <div className="glass-card md:col-span-3 md:row-span-1 p-6 relative overflow-hidden group flex md:flex-row flex-col justify-between items-center z-10 gap-4">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/5 to-transparent pointer-events-none" />
          <div className="w-full md:w-1/3 flex flex-col justify-center h-full z-10 relative">
            <h3 className="text-xl font-bold text-gray-200 mb-2">Network Impact</h3>
            <p className="text-xs text-gray-400 mb-4">View detailed real-time metrics.</p>
            <Link href="/tracking" className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/30 rounded-lg text-sm font-semibold text-indigo-300 transition-colors w-max shadow-sm">
               Detailed Dashboard
               <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="w-full md:w-2/3 h-full min-h-[100px] bg-white/[0.02] rounded-xl border border-white/5 flex flex-col p-4 z-10 relative overflow-hidden">
             {/* Dynamic bars scaled on live data counts */}
             <div className="flex items-end gap-2 h-full w-full justify-around pt-4">
               {networkImpactBars.map((h, i) => (
                 <motion.div
                   key={i}
                   initial={{ height: 0 }}
                   animate={{ height: `${h}%` }}
                   transition={{ duration: 1.5, delay: i * 0.1, type: "spring" }}
                   className="w-[6%] bg-indigo-500/30 rounded-t-sm group-hover:bg-indigo-400/50 transition-colors"
                 />
               ))}
             </div>
             <div className="text-[10px] text-gray-600 text-center uppercase tracking-widest mt-2 font-semibold">Live Traffic Volume</div>
          </div>
        </div>
      </div>

      {/* Unified Transaction History (Below Bento Grid) */}
      <div className="glass-card p-6 relative overflow-x-auto z-10 mt-6 min-h-[400px]">
        <h3 className="text-xl font-bold text-gray-200 mb-6 flex items-center gap-2">
          <FileText className="w-6 h-6 text-emerald-400" />
          Unified Chain of Custody & Transaction History
        </h3>
        <table className="w-full text-sm text-left text-gray-400">
          <thead className="text-xs text-gray-500 uppercase bg-white/[0.02] border-b border-white/5 relative z-10">
            <tr>
              <th className="px-6 py-4">Timestamp</th>
              <th className="px-6 py-4">Restaurant</th>
              <th className="px-6 py-4">NGO</th>
              <th className="px-6 py-4">Food Post</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id} className="bg-transparent border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                <td className="px-6 py-4 font-medium whitespace-nowrap text-gray-500">
                  {new Date(t.created_at).toLocaleString()}
                </td>
                <td className="px-6 py-4 text-white">{t.provider?.full_name || "N/A"}</td>
                <td className="px-6 py-4 text-emerald-400 font-medium">{t.receiver?.full_name || "--"}</td>
                <td className="px-6 py-4">{t.title} <span className="text-xs text-gray-600 block">Qty: {t.quantity}</span></td>
                <td className="px-6 py-4">
                  {t.status === 'claimed' ? (
                    <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 text-xs font-bold">CLAIMED</span>
                  ) : (
                    <span className="px-2 py-1 rounded bg-indigo-500/10 text-indigo-400 text-xs font-bold">AVAILABLE</span>
                  )}
                </td>
                <td className="px-6 py-4 flex gap-3 justify-end items-center h-full">
                  <button 
                    onClick={() => { setSelectedTransaction(t); setDetailsModalOpen(true); }}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-md text-xs font-semibold text-white transition whitespace-nowrap"
                  >
                    View Details
                  </button>
                  {role === 'restaurant' && t.status === 'claimed' && currentUser === t.provider_id && (
                     <button
                       onClick={() => generatePDF(t)}
                       className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-md text-xs font-semibold transition whitespace-nowrap"
                     >
                       Download PDF
                     </button>
                  )}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                 <td colSpan={6} className="px-6 py-8 text-center text-gray-500">No transactions recorded in the network yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {detailsModalOpen && selectedTransaction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-[#0f1219] border border-white/10 rounded-2xl p-8 w-full max-w-lg shadow-2xl relative"
            >
              <button
                onClick={() => setDetailsModalOpen(false)}
                className="absolute top-5 right-5 text-gray-400 hover:text-white transition-colors"
                type="button"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-2xl font-bold text-white mb-6 border-b border-white/10 pb-4">Transaction Details</h2>
              
              <div className="space-y-5">
                <div>
                   <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Parties Involved</h4>
                   <div className="flex flex-col gap-2 bg-white/5 p-4 rounded-xl border border-white/5">
                     <p className="text-sm"><span className="text-gray-400 w-24 inline-block">Restaurant:</span> <span className="text-white font-medium">{selectedTransaction.provider?.full_name || 'N/A'}</span></p>
                     <p className="text-sm"><span className="text-gray-400 w-24 inline-block">NGO:</span> <span className="text-emerald-400 font-medium">{selectedTransaction.receiver?.full_name || 'Pending Claim'}</span></p>
                   </div>
                </div>

                <div>
                   <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Collector Identity</h4>
                   <div className="flex flex-col gap-2 bg-white/5 p-4 rounded-xl border border-white/5">
                     <p className="text-sm"><span className="text-gray-400 w-32 inline-block">Collector Name:</span> <span className="text-white font-medium">{selectedTransaction.collector_name || 'N/A'}</span></p>
                     <p className="text-sm"><span className="text-gray-400 w-32 inline-block">Contact Info:</span> <span className="text-white font-medium">{selectedTransaction.collector_phone || 'N/A'}</span></p>
                     <p className="text-sm"><span className="text-gray-400 w-32 inline-block">Vehicle Reg No:</span> <span className="text-white font-medium">{selectedTransaction.vehicle_number || 'N/A'}</span></p>
                     <p className="text-sm"><span className="text-gray-400 w-32 inline-block">Arrival Estimate:</span> <span className="text-white font-medium">{selectedTransaction.estimated_arrival_time || 'N/A'}</span></p>
                   </div>
                </div>
              </div>
              
              <div className="mt-8 flex justify-end">
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl transition font-semibold"
                >
                  Close Summary
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
