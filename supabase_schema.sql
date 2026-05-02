CREATE TABLE public.users (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('restaurant', 'ngo', 'volunteer', 'admin')),
  location TEXT,
  contact_details TEXT,
  full_name TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  account_status TEXT DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended', 'Unverified'))
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone." 
  ON public.users FOR SELECT USING (true);
  
CREATE POLICY "Users can insert their own profile." 
  ON public.users FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile." 
  ON public.users FOR UPDATE USING (auth.uid() = id);

CREATE TABLE public.food_posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID REFERENCES public.users(id) NOT NULL,
  title TEXT NOT NULL,
  quantity TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('veg', 'non-veg')),
  prep_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expiry_deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  pickup_instructions TEXT,
  status TEXT DEFAULT 'available' CHECK (status IN ('available', 'claimed', 'picked_up')),
  receiver_id UUID REFERENCES public.users(id),
  collector_name TEXT,
  collector_phone TEXT,
  vehicle_number TEXT,
  estimated_arrival_time TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.food_posts ENABLE ROW LEVEL SECURITY;

ALTER PUBLICATION supabase_realtime ADD TABLE public.food_posts;

CREATE POLICY "Available posts viewable by everyone." 
  ON public.food_posts FOR SELECT 
  USING (status = 'available' OR provider_id = auth.uid() OR receiver_id = auth.uid());

CREATE POLICY "Restaurants can insert posts." 
  ON public.food_posts FOR INSERT 
  WITH CHECK (auth.uid() = provider_id AND EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'restaurant'));

CREATE OR REPLACE FUNCTION claim_food_post(
  post_id UUID, 
  claimant_id UUID,
  p_collector_name TEXT,
  p_collector_phone TEXT,
  p_vehicle_number TEXT,
  p_estimated_arrival_time TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_status TEXT;
  claimant_role TEXT;
BEGIN
  SELECT role INTO claimant_role FROM public.users WHERE id = claimant_id;
  IF claimant_role != 'ngo' AND claimant_role != 'volunteer' THEN
    RETURN FALSE;
  END IF;

  SELECT status INTO current_status
  FROM public.food_posts
  WHERE id = post_id
  FOR UPDATE;

  IF current_status = 'available' THEN
    UPDATE public.food_posts
    SET status = 'claimed',
        receiver_id = claimant_id,
        collector_name = p_collector_name,
        collector_phone = p_collector_phone,
        vehicle_number = p_vehicle_number,
        estimated_arrival_time = p_estimated_arrival_time
    WHERE id = post_id;
    RETURN TRUE;
  ELSE
    RETURN FALSE;
  END IF;
END;
$$;
