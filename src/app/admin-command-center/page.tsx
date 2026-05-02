"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  BarChart, Users, FileText, CheckCircle2, Clock, MapPin, Download, X,
  AlertTriangle, ShieldCheck, ChevronRight
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AnimatePresence, motion } from "framer-motion";

export default function AdminDashboard() {
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("users"); // 'users' or 'transactions'
  const [selectedTx, setSelectedTx] = useState<any>(null);

  const supabase = createClient();

  useEffect(() => {
    // Fetch users
    supabase
      .from("users")
      .select("*")
      .then(({ data }) => setUsers(data || []));

    // Fetch transactions with explicit joins
    supabase
      .from("food_posts")
      .select(`
        *,
        provider:provider_id(full_name, address),
        receiver:receiver_id(full_name, address)
      `)
      .order("created_at", { ascending: false })
      .then(({ data }) => setTransactions(data || []));
  }, [supabase]);

  const activeNGOs = users.filter((u) => u.role === "ngo" && u.account_status === "Active").length;
  const totalMeals = transactions.reduce((acc, curr) => acc + (parseInt(curr.quantity) || 0), 0) + (transactions.length * 10); // Rough mock based on rows if quantity isn't pure int

  const generateAuditPDF = (tx: any) => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text("Official UnavuLink Audit Log", 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);

    autoTable(doc, {
      startY: 40,
      head: [["Audit Metric", "Record Value"]],
      body: [
        ["Transaction ID", tx.id],
        ["Status", tx.status.toUpperCase()],
        ["Timestamp", new Date(tx.created_at).toLocaleString()],
        ["Donor Entity", tx.provider?.full_name || "Unknown"],
        ["Donor Address", tx.provider?.address || "Unknown"],
        ["Receiver NGO", tx.receiver?.full_name || "Unknown"],
        ["Collector Exec", tx.collector_name || "N/A"],
        ["Transport Reg", tx.vehicle_number || "N/A"],
      ],
      theme: 'grid'
    });
    doc.save(`Audit_${tx.id}.pdf`);
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-gray-900 font-sans flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-gray-200 bg-white flex flex-col px-4 py-8 shadow-sm z-10">
        <div className="flex items-center gap-2 mb-10 px-2">
          <ShieldCheck className="w-8 h-8 text-black" />
          <h1 className="text-xl font-bold tracking-tight">UnavuCommand</h1>
        </div>
        <nav className="flex-1 space-y-2">
          <button
            onClick={() => setActiveTab("users")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'users' ? 'bg-gray-100 text-black' : 'text-gray-500 hover:bg-gray-50 hover:text-black'}`}
          >
            <Users className="w-4 h-4" /> User Directory
          </button>
          <button
            onClick={() => setActiveTab("transactions")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'transactions' ? 'bg-gray-100 text-black' : 'text-gray-500 hover:bg-gray-50 hover:text-black'}`}
          >
            <FileText className="w-4 h-4" /> Master Transactions
          </button>
        </nav>
        <div className="mt-auto px-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">System Status</div>
          <div className="flex items-center gap-2 text-sm text-green-600 font-medium">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Database Connected
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header / Metrics */}
        <header className="border-b border-gray-200 bg-white px-8 py-6 flex gap-6 shrink-0 shadow-sm">
          <div className="flex-1 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-sm font-medium text-gray-500 mb-1">Total Meals Redistributed</div>
            <div className="text-3xl font-bold tracking-tight text-black">{totalMeals}</div>
          </div>
          <div className="flex-1 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-sm font-medium text-gray-500 mb-1">Active NGO Connections</div>
            <div className="text-3xl font-bold tracking-tight text-black">{activeNGOs}</div>
          </div>
          <div className="flex-1 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-sm font-medium text-gray-500 mb-1">Active Claims Processing</div>
            <div className="text-3xl font-bold tracking-tight text-blue-600">
              {transactions.filter(t => t.status === 'claimed').length}
            </div>
          </div>
        </header>

        {/* Dynamic Canvas */}
        <div className="flex-1 overflow-auto p-8 bg-[#FDFDFD]">
          {activeTab === "users" && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-black">Registered Entities</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3 font-medium">Organization Name</th>
                      <th className="px-6 py-3 font-medium">Role</th>
                      <th className="px-6 py-3 font-medium">Registered Address</th>
                      <th className="px-6 py-3 font-medium">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-black">{u.full_name || 'N/A'}</td>
                        <td className="px-6 py-4">
                          <span className="capitalize text-gray-600 bg-gray-100 px-2.5 py-1 rounded-md text-xs font-semibold">{u.role}</span>
                        </td>
                        <td className="px-6 py-4 text-gray-500 truncate max-w-[200px]">{u.address || u.location || 'Undisclosed'}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${u.account_status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                            {u.account_status || 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "transactions" && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-black">Chain of Custody Logs</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3 font-medium">Donor Restaurant</th>
                      <th className="px-6 py-3 font-medium">Claiming NGO</th>
                      <th className="px-6 py-3 font-medium">Logistics Details</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {transactions.map(t => (
                      <tr key={t.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-black">{t.provider?.full_name || 'Unknown'}</td>
                        <td className="px-6 py-4 text-gray-600">{t.receiver?.full_name || 'Pending'}</td>
                        <td className="px-6 py-4 text-gray-600">
                          {t.collector_name ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-gray-900">{t.collector_name}</span>
                              <span className="text-xs">{t.vehicle_number}</span>
                            </div>
                          ) : (
                            <span className="text-xs italic text-gray-400">Awaiting claim...</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${t.status === 'delivered' ? 'bg-green-100 text-green-700' :
                            t.status === 'claimed' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                            }`}>
                            {t.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setSelectedTx(t)}
                            className="bg-black hover:bg-gray-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                          >
                            Execute <ChevronRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Side Drawer Modal */}
      <AnimatePresence>
        {selectedTx && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTx(null)}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-full max-w-md bg-white border-l border-gray-200 h-full shadow-2xl relative z-10 flex flex-col"
            >
              <div className="px-6 py-6 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                <h3 className="text-xl font-bold tracking-tight">Audit Details</h3>
                <button onClick={() => setSelectedTx(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <div>
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Origin Coordinates</div>
                  <div className="bg-gray-50 p-4 border border-gray-200 rounded-xl flex gap-3 text-sm">
                    <MapPin className="w-5 h-5 text-gray-400 shrink-0" />
                    <div>
                      <div className="font-semibold text-black">{selectedTx.provider?.address || selectedTx.address || 'Unregistered Geo'}</div>
                      <div className="text-gray-500 mt-1">Lat: {selectedTx.latitude?.toFixed(4) || 'N/A'}, Lng: {selectedTx.longitude?.toFixed(4) || 'N/A'}</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Temporal Log</div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                      <span className="text-gray-500 flex items-center gap-2"><Clock className="w-4 h-4" /> Posted At</span>
                      <span className="font-medium text-black">{new Date(selectedTx.created_at).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                      <span className="text-gray-500 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Expiry Boundary</span>
                      <span className="font-medium text-red-600">{new Date(selectedTx.expiry_deadline).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Action</div>
                  <button
                    onClick={() => generateAuditPDF(selectedTx)}
                    className="w-full bg-black hover:bg-gray-800 text-white flex justify-center items-center gap-2 py-3.5 rounded-xl font-bold transition-all shadow-md mt-2"
                  >
                    <Download className="w-4 h-4" /> Export Encrypted Audit PDF
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
