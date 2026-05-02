"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

export function SurplusForm() {
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState("");
  const [type, setType] = useState("veg");
  const [prepTime, setPrepTime] = useState("");
  const [expiryDeadline, setExpiryDeadline] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [geoData, setGeoData] = useState({ latitude: null, longitude: null, address: null });

  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        supabase.from("users").select("latitude, longitude, address").eq("id", session.user.id).single().then(({ data }) => {
          if (data) setGeoData(data as any);
        });
      }
    });
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return;

    // @ts-ignore
    const { error } = await supabase.from("food_posts").insert([
      {
        provider_id: session.user.id,
        title,
        quantity,
        type,
        prep_time: prepTime ? new Date(prepTime).toISOString() : null,
        expiry_deadline: new Date(expiryDeadline).toISOString(),
        pickup_instructions: pickupInstructions,
        status: "available",
        latitude: geoData.latitude,
        longitude: geoData.longitude,
        address: geoData.address
      },
    ]);

    setLoading(false);
    if (error) {
      alert("Error: " + error.message);
    } else {
      // Clear form
      setTitle("");
      setQuantity("");
      setPrepTime("");
      setExpiryDeadline("");
      setPickupInstructions("");
      alert("Surplus Posted Successfully! It is now live in the NGO feed.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" style={{ colorScheme: "dark" }}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">FOOD TITLE</label>
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-gray-600"
            placeholder="e.g. 50 Loaves of Bread"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">QUANTITY</label>
          <input
            required
            type="text"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full bg-black/20 border border-white/10 rounded-xl py-2.5 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-gray-600"
            placeholder="e.g. 10 kg / 20 servings"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">DIETARY TYPE</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full bg-[#0a0d14] border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
          >
            <option value="veg">Vegetarian</option>
            <option value="non-veg">Non-Vegetarian</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">EXPIRY DEADLINE</label>
          <input
            required
            type="datetime-local"
            value={expiryDeadline}
            onChange={(e) => setExpiryDeadline(e.target.value)}
            className="w-full bg-[#0a0d14] border border-white/10 rounded-xl py-[11px] px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">PREPARATION TIME (OPTIONAL)</label>
        <input
          type="datetime-local"
          value={prepTime}
          onChange={(e) => setPrepTime(e.target.value)}
          className="w-full bg-[#0a0d14] border border-white/10 rounded-xl py-[11px] px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-400 mb-1.5 tracking-wide">PICKUP INSTRUCTIONS</label>
        <textarea
          required
          value={pickupInstructions}
          onChange={(e) => setPickupInstructions(e.target.value)}
          className="w-full bg-black/20 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all min-h-[100px] placeholder:text-gray-600 resize-none custom-scrollbar"
          placeholder="e.g. Enter through the back alley door. Ask for John."
        />
      </div>

      <button
        disabled={loading}
        type="submit"
        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3.5 rounded-xl transition-colors shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_30px_rgba(79,70,229,0.5)] disabled:opacity-50 mt-4"
      >
        {loading ? "Posting..." : "Transmit to NGO Network"}
      </button>
    </form>
  );
}
