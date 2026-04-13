CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Den uforanderlige Audit Trail tabel
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID,
    project_id UUID,
    action_type VARCHAR(50) NOT NULL, -- f.eks. 'PHOTO_UPLOADED', 'DS1140_APPROVED'
    actor_id UUID,
    entity_table VARCHAR(50) NOT NULL, -- Hvilken tabel blev ændret (fx 'ds1140_controls')
    entity_id UUID NOT NULL, -- ID'et på den specifikke post
    snapshot JSONB NOT NULL, -- En komplet kopi af data på det givne tidspunkt
    
    -- Kryptografisk bevis (Hash Chain)
    previous_hash TEXT, -- Refererer til current_hash af den forudgående log
    current_hash TEXT NOT NULL, -- SHA-256 af (snapshot::text + previous_hash)
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for lynhurtig sporbarhedssøgning i JSONB data (fx batch numre)
CREATE INDEX idx_audit_logs_snapshot_gin ON audit_logs USING GIN (snapshot);

-- RLS Policy: Tillad KUN læsning. Indsættelse sker udelukkende via sikre DB Triggers med SECURITY DEFINER.
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Audit logs er read-only for virksomhedens brugere" 
ON audit_logs 
FOR SELECT 
USING (true); -- Forenklet til testmiljø

-- Trigger function to handle append-only and hashing
CREATE OR REPLACE FUNCTION append_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    v_previous_hash TEXT;
    v_payload TEXT;
BEGIN
    -- Get the previous hash
    SELECT current_hash INTO v_previous_hash
    FROM audit_logs
    ORDER BY created_at DESC, id DESC
    LIMIT 1;

    IF v_previous_hash IS NULL THEN
        v_previous_hash := 'GENESIS_HASH_00000000000000000000000000000000';
    END IF;

    NEW.previous_hash := v_previous_hash;
    
    -- Calculate new hash: SHA256(snapshot + previous_hash)
    v_payload := NEW.snapshot::text || v_previous_hash;
    NEW.current_hash := encode(digest(v_payload, 'sha256'), 'hex');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_append_audit_log
BEFORE INSERT ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION append_audit_log();

-- Prevent UPDATE and DELETE completely
CREATE OR REPLACE FUNCTION prevent_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit logs are immutable. UPDATE and DELETE are strictly forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_modification();

CREATE TRIGGER trigger_prevent_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_modification();
