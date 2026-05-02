"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Clock, Tag, X, User } from "lucide-react";

export function AvailableFeed() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const [currentUser, setCurrentUser] = useState<string | null>(null);

  // Chain of Custody Modal states
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [collectorName, setCollectorName] = useState("");
  const [collectorPhone, setCollectorPhone] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [estimatedArrivalTime, setEstimatedArrivalTime] = useState("");
  const [claiming, setClaiming] = useState(false);
  
  // Geospatial states
  const [ngoGeoData, setNgoGeoData] = useState({ latitude: null, longitude: null });
  const [sortByDistance, setSortByDistance] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uId = data.session?.user?.id;
      setCurrentUser(uId || null);
      if (uId) {
        supabase.from("users").select("latitude, longitude").eq("id", uId).single().then(({ data: geo }) => {
          if (geo) setNgoGeoData(geo as any);
        });
      }
    });

    // Initial fetch of available posts
    supabase
      .from("food_posts")
      .select("*, provider:users!provider_id(full_name)")
      .eq("status", "available")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setPosts(data);
        setLoading(false);
      });

    // Subscribing to Supabase Realtime WebSocket
    const channel = supabase
      .channel("realtime_feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "food_posts", filter: "status=eq.available" },
        (payload) => {
          // Immediately populate into feed with provider name fetched manually
          supabase.from("users").select("full_name").eq("id", payload.new.provider_id).single().then(({ data }) => {
            const enrichedPost = { ...payload.new, provider: data };
            setPosts((prev) => [enrichedPost, ...prev]);
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "food_posts" },
        (payload) => {
          // If status changes to claimed, hide from active users
          if (payload.new.status === "claimed") {
            setPosts((prev) => prev.filter((p) => p.id !== payload.new.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const initiateClaim = (id: string) => {
    setSelectedPostId(id);
    setClaimModalOpen(true);
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedPostId) return;
    setClaiming(true);

    // Triggering the ACID compliant RPC with Chain of Custody variables
    // @ts-ignore
    const { data: claimSuccess, error } = await supabase.rpc("claim_food_post", {
      post_id: selectedPostId,
      claimant_id: currentUser,
      p_collector_name: collectorName,
      p_collector_phone: collectorPhone,
      p_vehicle_number: vehicleNumber,
      p_estimated_arrival_time: estimatedArrivalTime
    });

    setClaiming(false);

    if (error || !claimSuccess) {
      alert("Update Failed: " + (error?.message || "Item was likely already claimed by someone else."));
      setPosts(posts.filter((p) => p.id !== selectedPostId));
      setClaimModalOpen(false);
      return;
    }

    // On Successful Connection: Trigger animation & hide immediately
    alert("Food Successfully Locked & Claimed! Chain of Custody verification recorded.");
    setPosts(posts.filter((p) => p.id !== selectedPostId));
    setClaimModalOpen(false);
    
    // reset form fields
    setCollectorName("");
    setCollectorPhone("");
    setVehicleNumber("");
    setEstimatedArrivalTime("");
  };

  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371; 
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-10">
        <div className="animate-spin w-8 h-8 rounded-full border-t-2 border-r-2 border-indigo-500" />
      </div>
    );
  }

  const displayPosts = [...posts];
  if (sortByDistance && ngoGeoData.latitude) {
    displayPosts.sort((a, b) => {
      const distA = getDistance(ngoGeoData.latitude as any, ngoGeoData.longitude as any, a.latitude, a.longitude) || Infinity;
      const distB = getDistance(ngoGeoData.latitude as any, ngoGeoData.longitude as any, b.latitude, b.longitude) || Infinity;
      return distA - distB;
    });
  }

  return (
    <div className="space-y-4 relative">
      <div className="flex gap-2 justify-end mb-2 border-b border-white/5 pb-4">
        <button
          onClick={() => setSortByDistance(false)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm ${!sortByDistance ? 'bg-indigo-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white border border-white/10'}`}
        >
          Time Posted
        </button>
        <button
          onClick={() => setSortByDistance(true)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm ${sortByDistance ? 'bg-emerald-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white border border-white/10'}`}
        >
          Closest Proximity
        </button>
      </div>

      <AnimatePresence>
        {displayPosts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-gray-500 text-center py-8 border border-dashed border-white/10 rounded-2xl bg-white/[0.02]"
          >
            No surplus food currently available.
          </motion.div>
        ) : (
          displayPosts.map((post) => (
            <motion.div
              layout
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              key={post.id}
              className="bg-black/30 border border-white/5 p-5 rounded-2xl shadow-[0_0_15px_rgba(255,255,255,0.02)] hover:border-indigo-500/50 hover:shadow-[0_0_20px_rgba(79,70,229,0.2)] transition-all duration-300 relative overflow-hidden group"
            >
              {/* Dynamic Glow Element Overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/0 via-indigo-600/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />

              <div className="flex justify-between items-start mb-3">
                <h3 className="text-xl font-bold text-white relative z-10">{post.title}</h3>
                <span
                  className={`text-xs px-2.5 py-1 rounded-md font-bold tracking-wide border ${
                    post.type === "veg"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : "bg-red-500/10 text-red-400 border-red-500/20"
                  }`}
                >
                  {post.type.toUpperCase()}
                </span>
              </div>

              <div className="space-y-2 mb-5 z-10 relative">
                <div className="flex items-center text-sm text-gray-400">
                  <User className="w-4 h-4 mr-2.5 text-indigo-400" />
                  <span className="text-gray-300 mr-1 font-medium">Source Restaurant:</span> {post.provider?.full_name || "Unknown Source"}
                </div>
                <div className="flex items-center text-sm text-gray-400">
                  <Tag className="w-4 h-4 mr-2.5 text-indigo-400" />
                  <span className="text-gray-300 mr-1 font-medium">Qty:</span> {post.quantity}
                </div>
                <div className="flex items-center text-sm text-gray-400">
                  <Clock className="w-4 h-4 mr-2.5 text-indigo-400" />
                  <span className="text-gray-300 mr-1 font-medium">Exp:</span>{" "}
                  {new Date(post.expiry_deadline).toLocaleString()}
                </div>
                <div className="flex items-center text-sm text-gray-400">
                  <MapPin className="w-4 h-4 mr-2.5 text-indigo-400" />
                  <span className="text-gray-300 mr-1 font-medium">Pickup:</span> {post.address || post.pickup_instructions}
                </div>
                {post.latitude && ngoGeoData.latitude && (
                  <div className="flex items-center text-sm text-emerald-400 font-medium">
                     <MapPin className="w-4 h-4 mr-2.5 text-emerald-400" />
                     <span className="text-emerald-300 mr-1 font-bold">Proximity Match:</span> 
                     {getDistance(ngoGeoData.latitude as any, ngoGeoData.longitude as any, post.latitude, post.longitude)?.toFixed(1)} km away
                  </div>
                )}
              </div>

              <button
                onClick={() => initiateClaim(post.id)}
                className="w-full relative z-10 bg-white/5 hover:bg-indigo-600 border border-white/10 hover:border-indigo-400 text-white font-semibold tracking-wide py-3 rounded-xl transition-all duration-300 flex justify-center items-center gap-2 shadow-sm group-hover:shadow-[0_0_20px_rgba(79,70,229,0.4)]"
              >
                Claim Item Instantly
              </button>
            </motion.div>
          ))
        )}
      </AnimatePresence>

      <AnimatePresence>
        {claimModalOpen && (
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
              className="bg-[#0f1219] border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl relative"
              style={{ colorScheme: 'dark' }}
            >
              <button
                onClick={() => setClaimModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
                type="button"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-xl font-bold text-white mb-2">Chain of Custody</h2>
              <p className="text-sm text-gray-400 mb-6">Enter detailed collector info so the restaurant can verify pickup identities securely.</p>
              
              <form onSubmit={handleClaimSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">COLLECTOR FULL NAME</label>
                  <input
                    required
                    type="text"
                    value={collectorName}
                    onChange={(e) => setCollectorName(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all placeholder:text-gray-600"
                    placeholder="e.g. John Doe"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">CONTACT NUMBER</label>
                  <input
                    required
                    type="tel"
                    value={collectorPhone}
                    onChange={(e) => setCollectorPhone(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all placeholder:text-gray-600"
                    placeholder="e.g. +91 9876543210"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">VEHICLE REGISTRATION NUMBER</label>
                  <input
                    required
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all placeholder:text-gray-600"
                    placeholder="e.g. TN-45-XX-1234"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">ESTIMATED ARRIVAL TIME</label>
                  <input
                    required
                    type="text"
                    value={estimatedArrivalTime}
                    onChange={(e) => setEstimatedArrivalTime(e.target.value)}
                    className="w-full bg-[black/20] border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all placeholder:text-gray-600"
                    placeholder="e.g. In 30 mins / 2:00 PM"
                  />
                </div>
                
                <button
                  disabled={claiming}
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3.5 mt-2 rounded-xl transition-colors shadow-[0_0_20px_rgba(79,70,229,0.3)] disabled:opacity-50"
                >
                  {claiming ? "Securely Locking Claim..." : "Finalize Claim Transaction"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
