CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tabel til at styre byggeprojektets regulatoriske stamdata
CREATE TABLE project_compliance (
    project_id UUID PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
    reference_area_m2 NUMERIC NOT NULL,
    konstruktionsklasse VARCHAR(3) CHECK (konstruktionsklasse IN ('KK1', 'KK2', 'KK3', 'KK4')),
    udfoerelsesklasse VARCHAR(4) CHECK (udfoerelsesklasse IN ('EXC1', 'EXC2', 'EXC3')),
    ds1140_sample_rate NUMERIC DEFAULT 0.10, -- 10% stikprøve for uafhængig kontrol
    br18_limit_a4_a5 NUMERIC DEFAULT 1.5 -- Grænseværdi pr. 1. juli 2025
);

-- Tabel til at logge processens ressourceforbrug (A4/A5)
CREATE TABLE co2_process_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    category VARCHAR(50), -- f.eks. 'transport_a4', 'energy_a5', 'waste_a5'
    amount NUMERIC NOT NULL,
    unit VARCHAR(10), -- 'kg', 'liter', 'kWh', 'km'
    co2e_factor NUMERIC NOT NULL, -- Fra BR18 Bilag 2
    calculated_co2e NUMERIC GENERATED ALWAYS AS (amount * co2e_factor) STORED,
    data_origin VARCHAR(20) DEFAULT 'manual', -- 'manual', 'ocr_receipt', 'api'
    receipt_image_url TEXT, -- Link til billede hvis aflæst af AI
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabel til at håndhæve DS 1140 arbejdsgange og stikprøver
CREATE TABLE ds1140_controls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    element_id VARCHAR(100) NOT NULL, -- F.eks. "Tagspær B4"
    
    -- Egenkontrol
    executed_by UUID REFERENCES auth.users(id),
    executed_at TIMESTAMPTZ,
    
    -- Stikprøve & Uafhængig kontrol logik
    requires_independent_control BOOLEAN DEFAULT FALSE,
    independent_status VARCHAR(20) DEFAULT 'not_required' CHECK (independent_status IN ('not_required', 'pending', 'approved', 'rejected')),
    inspected_by UUID REFERENCES auth.users(id),
    inspected_at TIMESTAMPTZ,
    
    CONSTRAINT prevent_self_inspection CHECK (
        inspected_by IS NULL OR executed_by != inspected_by
    )
);

-- Trigger function for randomized sample rate
CREATE OR REPLACE FUNCTION set_independent_control_flag()
RETURNS TRIGGER AS $$
DECLARE
    v_sample_rate NUMERIC;
BEGIN
    -- Hent sample rate for projektet
    SELECT ds1140_sample_rate INTO v_sample_rate 
    FROM project_compliance 
    WHERE project_id = NEW.project_id;
    
    -- Hvis der ikke er en rate, antag 0
    IF v_sample_rate IS NULL THEN
        v_sample_rate := 0;
    END IF;

    -- Tilfældig udvælgelse baseret på sample rate
    IF random() < v_sample_rate THEN
        NEW.requires_independent_control := TRUE;
        NEW.independent_status := 'pending';
    ELSE
        NEW.requires_independent_control := FALSE;
        NEW.independent_status := 'not_required';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_independent_control
BEFORE INSERT ON ds1140_controls
FOR EACH ROW
EXECUTE FUNCTION set_independent_control_flag();
