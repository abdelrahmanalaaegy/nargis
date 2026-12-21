-- Disposable PostgreSQL fixture for the taxonomy review migration. No production data.
CREATE SCHEMA auth;
CREATE SCHEMA nargis_private;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.jwt() TO anon,authenticated;

CREATE TABLE public.categories(id text PRIMARY KEY,name text NOT NULL,business_enabled boolean NOT NULL DEFAULT true);
CREATE TABLE public.business_subcategories(id uuid PRIMARY KEY,category_id text NOT NULL,name text NOT NULL,enabled boolean NOT NULL DEFAULT true);
CREATE TABLE public.admin_members(user_id uuid PRIMARY KEY);
CREATE TABLE public.businesses(
  id uuid PRIMARY KEY,name text NOT NULL,description text NOT NULL,
  category_id text NOT NULL,subcategory_id uuid,
  status text NOT NULL,deleted_at timestamptz,
  review_revision bigint NOT NULL DEFAULT 1
);
CREATE OR REPLACE FUNCTION nargis_private.require_active_session() RETURNS void
LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
CREATE OR REPLACE FUNCTION nargis_private.is_account_access_allowed(p_user uuid,p_session uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT p_user IS NOT NULL $$;
CREATE OR REPLACE FUNCTION nargis_private.bump_review_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.review_revision := OLD.review_revision + 1;
  RETURN NEW;
END $$;
CREATE TRIGGER business_review_revision_test
BEFORE UPDATE ON public.businesses
FOR EACH ROW EXECUTE FUNCTION nargis_private.bump_review_revision();

INSERT INTO public.categories(id,name,business_enabled) VALUES
('beauty','Beauty',true),('delivery','Delivery',true),('education','Education',true),
('food','Food',true),('games','Games',true),('grocery','Grocery',true),
('health','Health',true),('homebiz','Home business',true),('services','Services',true),('shops','Shops',true);

INSERT INTO public.business_subcategories(id,category_id,name,enabled) VALUES
('34da7f2c-defb-437e-9b68-ba37d5a4fd53','food','Restaurants',true),
('603f4fe1-cf7e-4187-b434-d408ab254a8e','shops','Kids toys',true),
('1fdd08ea-c5db-4a54-956a-5a854026f137','homebiz','Printing and gifts',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110005','grocery','Nuts and snacks',true),
('b4de2d40-b651-4831-9f1c-6fec4742c9b4','grocery','Dairy and cheese',true),
('c43460a5-12ef-48d3-b105-075b1f955c39','shops','Clothing',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110043','shops','Medical supplies',true),
('8fc28786-dd8e-49a7-b611-0c1ede83ae12','health','Clinics',true),
('9597eca1-c586-44d6-b76e-b1a46e5ef72d','shops','Libraries',true),
('156c8442-1a8a-4c34-820b-09396023cc00','shops','Home goods',true),
('db5cf28c-0a4b-489a-a518-040e7e16ac4d','grocery','Butcher and meat',true),
('01efb463-08ea-4183-ba60-6f7df48d6126','grocery','Supermarket',true),
('d6989a0f-421b-4dc7-ac22-eaacb1d22630','beauty','Makeup',true),
('a117a8bf-25f3-4cb8-bf20-ca1a93d35e5a','delivery','Delivery orders',true),
('85dd2105-649c-4e11-88df-be6ffa44923e','education','Early learning',true),
('3676365e-c3a7-49f7-9358-16a775cd4680','education','Education centers',true),
('c26406f0-35f3-43a8-a9bd-8e0e52172000','homebiz','Homemade products',true);

INSERT INTO public.businesses(id,name,description,category_id,subcategory_id,status,review_revision) VALUES
('97aa690b-3014-43f1-82da-56b8b21240a5','Farida foods','Fast food','homebiz',NULL,'approved',2),
('e1eb9178-3834-4ad1-96bb-e4ec57d7ce99','games','Kids games','shops',NULL,'approved',2),
('034a1c01-584a-42a7-ac05-d137d2deb535','Koka&Fola','Printing and Fawry','homebiz',NULL,'approved',7),
('3d556896-c3fb-4377-b19e-ddcb63deb481','Sweet Crunch','Nuts and snacks','shops',NULL,'approved',2),
('d7191a85-effb-4d00-a5e8-34215f2e8e23','Abu Ziad decor','Gypsum board decor','services',NULL,'approved',5),
('43562d1d-7ad7-4863-95d6-ad4184e81996','Bint el balad','Mixed clothes and home goods','homebiz',NULL,'approved',2),
('c8c61a2c-caaf-4e1c-a0c8-605b4d1775ff','Hamza perfumes','Perfume installation','homebiz',NULL,'approved',2),
('349c53c1-b0ca-4e24-8346-5f11c2780ccc','Khairat','Dairy and cheese','homebiz',NULL,'approved',5),
('d300ab35-7036-40c1-bbfb-475835144194','Socks','Socks for all','homebiz',NULL,'approved',2),
('7c266f5f-e3c9-4895-a651-f8fae5099d8d','Marble kitchens','Marble and kitchens','services',NULL,'approved',3),
('d355433a-d863-4402-a742-731e1d74d93e','Water filters','Water filters and cartridges','homebiz',NULL,'approved',2),
('d435e9a6-64bf-47e8-90f4-bebbdf75ea04','Printing','Color and black white printing','homebiz',NULL,'approved',2),
('0bf9a432-6cc2-4bc0-9d31-771c6ac4a4cc','Talabat','Used and food products','shops',NULL,'approved',2),
('dd096196-2a83-4686-a37b-1d09aa39751b','October Life Clinics','Medical clinics','health',NULL,'approved',2),
('807e041b-024f-4399-b65a-6e1691f63c02','Laster','Cleaning products','shops',NULL,'approved',3),
('0f2ae7e2-92a8-495a-b423-579a94c764dc','Kids toys and skills','Kids toys','games',NULL,'approved',2),
('87fe420e-a58b-4101-b1da-fe753bd36347','Qalam and Kerasa','Stationery and accessories','shops',NULL,'approved',5),
('3e74edf2-24d9-4ede-9e49-80b47a6788cb','Nargis Library','Mixed products','shops',NULL,'approved',2),
('22d2a6f0-039c-42e4-99d9-ab2565a2c6c4','My Way products','Mixed products','shops',NULL,'approved',2),
('738d5b94-4eda-4f9b-9926-8c6f7d295dee','Phone printing','Phone printing and copying','homebiz',NULL,'approved',2),
('4e9eca17-175a-4de0-a1fe-a1e0576c9e85','Fawry machine','Fawry and printing','homebiz',NULL,'approved',2),
('25f4ead4-0193-4d2b-b128-b6612a640cc7','Flomina Style','Clothes','beauty','d6989a0f-421b-4dc7-ac22-eaacb1d22630','approved',4),
('ab96bca0-0b28-460f-8706-13e3a81ab76e','Furnishings Ameriya','Home furnishings','delivery','a117a8bf-25f3-4cb8-bf20-ca1a93d35e5a','approved',3),
('21968a77-1b9a-4ce2-958b-0ee4ff78aaf6','Al Hamd Library','Books','education','85dd2105-649c-4e11-88df-be6ffa44923e','approved',9),
('8cf7093a-9f8f-4524-be82-872567f1bb2d','School Library','Stationery and books','education','3676365e-c3a7-49f7-9358-16a775cd4680','approved',5),
('a702ee98-78e2-4af0-a61e-fb40530b12ad','Frozen Meat','Frozen meat','homebiz','c26406f0-35f3-43a8-a9bd-8e0e52172000','approved',2),
('8358d53b-7d8d-4dd2-bd17-aca6c8947e8a','Market and spices','Mini market and frozen','homebiz','c26406f0-35f3-43a8-a9bd-8e0e52172000','approved',2),
('944d8c5a-9f40-4e7e-a326-3a6a10004b18','Makeup','Makeup','homebiz','c26406f0-35f3-43a8-a9bd-8e0e52172000','approved',2);

INSERT INTO public.admin_members(user_id) VALUES ('00000000-0000-4000-8000-000000000001');
