CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE photo_documentation (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    kls_entry_id UUID REFERENCES kls_entries(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id),
    storage_url TEXT NOT NULL,
    image_hash TEXT NOT NULL, -- SHA-256 hash for juridisk bevis
    
    -- Juridisk uafviselig metadata
    captured_at TIMESTAMPTZ NOT NULL,
    gps_latitude DOUBLE PRECISION,
    gps_longitude DOUBLE PRECISION,
    
    -- AI Analyse Data
    ai_tags TEXT[], -- Array format for hurtig søgning, fx {"dampspærre", "indvendig"}
    defect_flagged BOOLEAN DEFAULT FALSE,
    defect_description TEXT, -- AI'ens beskrivelse af en mulig fejl
    ai_confidence_score FLOAT, -- Hvor sikker er AI'en i sin vurdering (0.0 - 1.0)
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policy
ALTER TABLE photo_documentation ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Virksomhedsadgang til fotos" 
ON photo_documentation 
FOR ALL -- Tillad CRUD for virksomhedens brugere
USING (
    company_id IN (
        SELECT company_id 
        FROM company_users 
        WHERE user_id = auth.uid()
    )
);
