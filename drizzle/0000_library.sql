CREATE TABLE folders (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(owner, name)
);
--> statement-breakpoint
CREATE TABLE items (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  link_key TEXT NOT NULL,
  url TEXT NOT NULL,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  folder TEXT REFERENCES folders(id),
  tags TEXT NOT NULL,
  note TEXT NOT NULL,
  starred INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL,
  UNIQUE(owner, link_key)
);
--> statement-breakpoint
CREATE INDEX items_owner_created ON items(owner, created);
