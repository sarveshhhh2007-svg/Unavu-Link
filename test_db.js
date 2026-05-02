const fs = require('fs');
const SUPABASE_URL = 'https://yltzlafjyfixhkosumci.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsdHpsYWZqeWZpeGhrb3N1bWNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5Mjc2MTksImV4cCI6MjA5MTUwMzYxOX0.W4ZPtbiltaO0RtXzRTJM-yLNop0ORY09zkc5-njvd3k';

async function check() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?select=id,full_name,role`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    const users = await res.json();
    fs.writeFileSync('c:/Users/sarve/OneDrive/Desktop/DBMS WEBSITE/users_output.json', JSON.stringify(users, null, 2));
    console.log('Done!');
  } catch (e) { console.error(e); }
}
check();
