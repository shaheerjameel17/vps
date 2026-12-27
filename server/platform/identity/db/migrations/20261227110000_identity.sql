-- Logins (ADR-008 r3). The auth_* tables belong to Better Auth: their columns are the ones its
-- pinned version asks for. "user" is ours, and is all that other modules know of a login.
create schema identity;
grant usage on schema identity to vps_app;

create table identity.auth_user (
  id uuid primary key,
  name text not null,
  email text not null unique check (email = lower(email)),
  email_verified boolean not null default false,
  image text,
  two_factor_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table identity.auth_session (
  id uuid primary key,
  user_id uuid not null references identity.auth_user (id),
  token text not null unique,
  expires_at timestamptz not null,
  ip_address text,
  user_agent text,
  -- The organization the person works in now. It gives no access by itself: the membership is
  -- read again on every request (DOM-002 I-ID-4).
  active_organization_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index auth_session_user on identity.auth_session (user_id);

create table identity.auth_account (
  id uuid primary key,
  user_id uuid not null references identity.auth_user (id),
  account_id text not null,
  provider_id text not null,
  password text,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, account_id)
);
create index auth_account_user on identity.auth_account (user_id);

create table identity.auth_verification (
  id uuid primary key,
  -- A hash: the token itself is only in the link that was sent.
  identifier text not null,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index auth_verification_identifier on identity.auth_verification (identifier);

create table identity.auth_two_factor (
  id uuid primary key,
  user_id uuid not null unique references identity.auth_user (id),
  secret text not null,
  backup_codes text not null,
  verified boolean not null default true,
  failed_verification_count int not null default 0,
  locked_until timestamptz
);

create table identity.auth_passkey (
  id uuid primary key,
  user_id uuid not null references identity.auth_user (id),
  name text,
  public_key text not null,
  credential_id text not null unique,
  -- An unsigned 32-bit number, read back as a number and not as text.
  counter double precision not null,
  device_type text not null,
  backed_up boolean not null,
  transports text,
  aaguid text,
  created_at timestamptz not null default now()
);
create index auth_passkey_user on identity.auth_passkey (user_id);

create table identity.auth_rate_limit (
  id uuid primary key,
  key text not null unique,
  count int not null,
  last_request bigint not null
);

-- DOM-002 §2: created at the first sign-in.
create table identity."user" (
  id uuid primary key,
  auth_subject uuid not null unique references identity.auth_user (id),
  email text not null unique check (email = lower(email)),
  display_name text not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  -- A new session starts in the organization the person worked in last.
  last_organization_id uuid,
  created_at timestamptz not null default now()
);

grant select, insert, update on
  identity.auth_user, identity.auth_account, identity."user" to vps_app;
grant select, insert, update, delete on
  identity.auth_session, identity.auth_verification, identity.auth_two_factor,
  identity.auth_passkey, identity.auth_rate_limit to vps_app;
