-- Roles enum and table
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Survey responses
-- Geography is captured as (codigo_postal, colonia_nombre) selected from a curated
-- Navojoa list on the client, plus optional lat/lng captured from a map picker.
-- The CHECK constraint on codigo_postal enforces the Navojoa range at the DB level.
CREATE TABLE public.survey_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Navojoa (SEPOMEX): 85220-85239 rural/ejidos y 85800-85896 urbano.
  -- El cliente valida contra una lista cerrada; el DB sólo rechaza CPs
  -- claramente fuera del sur de Sonora.
  codigo_postal TEXT NOT NULL CHECK (
    codigo_postal ~ '^(852[2-3][0-9]|858[0-9]{2})$'
  ),
  colonia_nombre TEXT NOT NULL,
  referencia TEXT,
  tipo_residuos TEXT[] NOT NULL,
  tipo_residuos_otro TEXT,
  antiguedad TEXT NOT NULL CHECK (antiguedad IN ('menos_1_semana','1_4_semanas','1_6_meses','mas_6_meses')),
  frecuencia TEXT NOT NULL CHECK (frecuencia IN ('diario','semanal','quincenal','ocasional')),
  tamano TEXT NOT NULL CHECK (tamano IN ('pequeno','mediano','grande')),
  plagas BOOLEAN NOT NULL,
  plagas_detalle TEXT,
  cerca_puntos_criticos BOOLEAN NOT NULL,
  nivel_urgencia INTEGER NOT NULL CHECK (nivel_urgencia BETWEEN 1 AND 5),
  -- El municipio de Navojoa es amplio (~4,380 km²). Bounds relajados para
  -- cubrir también las comunidades rurales.
  latitud DOUBLE PRECISION CHECK (latitud IS NULL OR (latitud BETWEEN 26.85 AND 27.25)),
  longitud DOUBLE PRECISION CHECK (longitud IS NULL OR (longitud BETWEEN -109.70 AND -109.25)),
  foto_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit a survey"
  ON public.survey_responses FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can view all responses"
  ON public.survey_responses FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete responses"
  ON public.survey_responses FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_survey_created_at ON public.survey_responses(created_at DESC);
CREATE INDEX idx_survey_codigo_postal ON public.survey_responses(codigo_postal);
CREATE INDEX idx_survey_colonia ON public.survey_responses(colonia_nombre);
CREATE INDEX idx_survey_urgencia ON public.survey_responses(nivel_urgencia);

-- Storage bucket for photos
INSERT INTO storage.buckets (id, name, public) VALUES ('survey-photos', 'survey-photos', true);

CREATE POLICY "Public can view survey photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'survey-photos');

CREATE POLICY "Anyone can upload survey photos"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'survey-photos');

CREATE POLICY "Admins can delete survey photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'survey-photos' AND public.has_role(auth.uid(), 'admin'));
